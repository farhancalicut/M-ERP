import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { counterService } from "@/services/counterService";
import { hashPassword, generateTemporaryPassword } from "@/features/auth/utils/crypto";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { Gender } from "@/types/enums";
import { PendingUser } from "@/types/schema";
import { Parent, Student } from "../types";
import { verifyAdmissionWriteAccess } from "../utils/admissionPreflight";
import { studentService } from "./studentService";
import { getNextRollNumber, isValidRollNumber } from "../utils/rollNumberUtils";

export interface MinimalStudentRowInput {
  name: string;
  classId: string;
  className?: string | undefined;
  rollNumber?: number | null | undefined;
  parentMobile: string;
  fatherName?: string | undefined;
  gender?: Gender | undefined;
}

export interface CreatedParentCredential {
  parentId: string;
  dummyUserId: string;
  tempPassword: string;
  mobile: string;
  fatherName: string;
  childrenNames: string;
  classNames: string;
}

export interface LinkedPendingParentInfo {
  parentId: string;
  dummyUserId: string;
  mobile: string;
  fatherName: string;
  childrenNames: string;
}

export interface BulkAdmissionResult {
  addedStudents: number;
  createdParents: number;
  linkedToExistingParents: number;
  credentials: CreatedParentCredential[];
  linkedPendingParents?: LinkedPendingParentInfo[] | undefined;
}

export function normalizeMobile(raw: string): string {
  return raw.replace(/[^0-9+]/g, "").trim();
}

export const bulkAdmissionService = {
  async admitMinimalStudents(
    madrassaId: string,
    rows: MinimalStudentRowInput[],
    createdByUid: string
  ): Promise<BulkAdmissionResult> {
    if (!madrassaId) throw new Error("Madrassa ID is required.");
    if (!rows || rows.length === 0) throw new Error("No student rows to import.");
    if (rows.length > 500) {
      throw new Error("Please import at most 500 students per batch.");
    }

    // 0. Pre-flight session, role, and active subscription verification
    const madrassa = await verifyAdmissionWriteAccess(madrassaId);

    // 1. Check subscription student limit + active academic year + existing active parents & pending logins
    const [yearsRes, existingParentsSnap, existingPendingSnap] = await Promise.all([
      academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1),
      getDocs(query(collection(db, "parents"), where("madrassaId", "==", madrassaId))),
      getDocs(query(collection(db, "pendingUsers"), where("madrassaId", "==", madrassaId))),
    ]);

    if (madrassa?.subscriptionPlan) {
      const planSnap = await getDoc(doc(db, "subscriptionPlans", madrassa.subscriptionPlan));
      if (planSnap.exists()) {
        const plan = planSnap.data();
        if (plan.studentLimit !== "Unlimited") {
          const limit = Number(plan.studentLimit);
          const currentCount = Number(madrassa.studentCount || 0);
          if (currentCount + rows.length > limit) {
            const remaining = Math.max(0, limit - currentCount);
            throw new Error(
              `Student limit reached (${limit} max). You can only add ${remaining} more student(s) on your current plan.`
            );
          }
        }
      }
    }

    const activeAcademicYear = yearsRes.years[0];
    const academicYearId = activeAcademicYear?.id || "unknown";

    // 2. Map active existing parents by mobileKey (skip deleted parents!)
    const existingParentsByMobileKey = new Map<string, Parent>();
    existingParentsSnap.docs.forEach((d) => {
      const raw = d.data() as Parent;
      if (raw.status === "DELETED") return;
      const p: Parent = { ...raw, parentId: raw.parentId || d.id };
      if (p.mobileKey) existingParentsByMobileKey.set(p.mobileKey, p);
      if (p.mobile) {
        const normalizedKey = `${madrassaId}_${normalizeMobile(p.mobile)}`;
        if (!existingParentsByMobileKey.has(normalizedKey)) {
          existingParentsByMobileKey.set(normalizedKey, p);
        }
      }
    });

    const existingPendingDocIds = new Set<string>(existingPendingSnap.docs.map((d) => d.id));

    // 3. Group incoming students by parent mobileKey to deduplicate siblings
    const newParentGroups = new Map<
      string,
      {
        mobile: string;
        fatherName: string;
        students: (MinimalStudentRowInput & { studentId: string; admissionNo: string })[];
      }
    >();
    const existingParentUpdates = new Map<
      string,
      {
        parent: Parent;
        addedStudentIds: string[];
      }
    >();

    // Reserve all STU IDs in one transaction (tenant-scoped doc IDs + clean admissionNos)
    const reservedStudents = await counterService.reserveTenantIds(
      madrassaId,
      "STU",
      rows.length
    );

    // Pre-compute unique roll numbers per class (honors valid unused rollNumber, auto-assigns next free)
    const uniqueClassIds = Array.from(new Set(rows.map((r) => r.classId).filter(Boolean)));
    const classRollTracker = new Map<string, { used: Set<number>; nextCursor: number }>();
    await Promise.all(
      uniqueClassIds.map(async (cid) => {
        try {
          const existingStudents = await studentService.getClassActiveStudents(madrassaId, cid);
          const used = new Set<number>();
          existingStudents.forEach((s) => {
            if (isValidRollNumber(s.rollNumber)) used.add(s.rollNumber);
          });
          classRollTracker.set(cid, {
            used,
            nextCursor: getNextRollNumber(existingStudents),
          });
        } catch {
          classRollTracker.set(cid, { used: new Set<number>(), nextCursor: 1 });
        }
      })
    );

    const assignedRollByIndex: number[] = rows.map((row) => {
      let tracker = classRollTracker.get(row.classId);
      if (!tracker) {
        tracker = { used: new Set<number>(), nextCursor: 1 };
        classRollTracker.set(row.classId, tracker);
      }
      if (isValidRollNumber(row.rollNumber) && !tracker.used.has(row.rollNumber)) {
        tracker.used.add(row.rollNumber);
        return row.rollNumber;
      }
      while (tracker.used.has(tracker.nextCursor)) {
        tracker.nextCursor += 1;
      }
      const assigned = tracker.nextCursor;
      tracker.used.add(assigned);
      tracker.nextCursor += 1;
      return assigned;
    });

    let linkedToExistingParents = 0;

    rows.forEach((row, index) => {
      const { docId: studentId, displayCode: admissionNo } = reservedStudents[index]!;
      const rollNumber = assignedRollByIndex[index] ?? 1;
      const rowWithRoll: MinimalStudentRowInput = { ...row, rollNumber };
      const cleanMobile = normalizeMobile(row.parentMobile);
      const mobileKey = `${madrassaId}_${cleanMobile}`;
      const existing = existingParentsByMobileKey.get(mobileKey);

      if (existing) {
        linkedToExistingParents += 1;
        const entry = existingParentUpdates.get(existing.parentId);
        if (entry) {
          entry.addedStudentIds.push(studentId);
        } else {
          existingParentUpdates.set(existing.parentId, {
            parent: existing,
            addedStudentIds: [studentId],
          });
        }
      } else {
        const group = newParentGroups.get(mobileKey);
        if (group) {
          group.students.push({ ...rowWithRoll, studentId, admissionNo });
          if (!group.fatherName && row.fatherName?.trim()) {
            group.fatherName = row.fatherName.trim();
          }
        } else {
          newParentGroups.set(mobileKey, {
            mobile: cleanMobile,
            fatherName: row.fatherName?.trim() || "",
            students: [{ ...rowWithRoll, studentId, admissionNo }],
          });
        }
      }
    });

    // 4. Reserve PAR IDs and generate hashed temporary credentials for new parents
    const newParentEntries = Array.from(newParentGroups.entries());
    const reservedParents = await counterService.reserveTenantIds(
      madrassaId,
      "PAR",
      newParentEntries.length
    );

    const madrassaSlug = (madrassa?.code || madrassaId)
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase();

    const credentials: CreatedParentCredential[] = [];
    const newParentsPrepared: {
      mobileKey: string;
      parentId: string;
      dummyUserId: string;
      parentDoc: Parent;
      pendingDoc: PendingUser;
      students: (MinimalStudentRowInput & { studentId: string; admissionNo: string })[];
    }[] = [];

    for (let i = 0; i < newParentEntries.length; i++) {
      const [mobileKey, group] = newParentEntries[i]!;
      const { docId: parentId, displayCode: displayParentCode } = reservedParents[i]!;
      let dummyUserId = `${madrassaSlug}-${displayParentCode.toLowerCase()}`;
      if (existingPendingDocIds.has(dummyUserId)) {
        dummyUserId = `${dummyUserId}-${Math.random().toString(36).slice(2, 6)}`;
      }
      existingPendingDocIds.add(dummyUserId);
      const tempPassword = generateTemporaryPassword(8);
      const { hash, salt } = await hashPassword(tempPassword);
      const nowTs = Timestamp.now();

      const childIds = group.students.map((s) => s.studentId);
      const childrenPreview = group.students.map((s) => ({
        studentId: s.studentId,
        name: s.name.trim(),
        ...(s.className ? { className: s.className } : {}),
      }));

      const parentDoc: Parent = {
        parentId,
        userId: dummyUserId,
        madrassaId,
        fatherName: group.fatherName,
        motherName: "",
        mobile: group.mobile,
        mobileKey,
        address: "",
        studentIds: childIds,
        studentCount: childIds.length,
        status: "ACTIVE",
        profileCompleted: false,
        lastActiveStudentId: childIds[childIds.length - 1]!,
        createdAt: nowTs,
        updatedAt: nowTs,
      };

      const pendingDoc: PendingUser = {
        id: parentId,
        userId: dummyUserId,
        madrassaId,
        role: "PARENT",
        name: group.fatherName || `Parent (${group.mobile})`,
        mobile: group.mobile,
        email: "",
        passwordHash: hash,
        salt,
        iterations: 100000,
        status: "PENDING",
        profileCompleted: false,
        contactNumber: group.mobile,
        address: "",
        childrenPreview,
        createdAt: nowTs,
        createdBy: createdByUid,
        updatedAt: nowTs,
        updatedBy: createdByUid,
      };

      newParentsPrepared.push({
        mobileKey,
        parentId,
        dummyUserId,
        parentDoc,
        pendingDoc,
        students: group.students,
      });

      credentials.push({
        parentId,
        dummyUserId,
        tempPassword,
        mobile: group.mobile,
        fatherName: group.fatherName || "-",
        childrenNames: group.students.map((s) => s.name.trim()).join(", "),
        classNames: Array.from(
          new Set(group.students.map((s) => s.className || s.classId))
        ).join(", "),
      });
    }

    // 5. Commit parents, pendingUsers, students, and studentFees atomically in safe batches (<= 400 ops each)
    const nowTs = Timestamp.now();
    const classIncrementMap = new Map<string, number>();

    let currentBatch = writeBatch(db);
    let opsInBatch = 0;

    const flushBatchIfNeeded = async (neededOps: number) => {
      if (opsInBatch > 0 && opsInBatch + neededOps > 400) {
        await currentBatch.commit();
        currentBatch = writeBatch(db);
        opsInBatch = 0;
      }
    };

    const writeStudentAndFee = (
      row: MinimalStudentRowInput,
      studentId: string,
      admissionNo: string,
      parentId: string
    ) => {
      const studentRef = doc(db, "students", studentId);
      const studentDoc: Student = {
        studentId,
        admissionNo,
        ...(isValidRollNumber(row.rollNumber) ? { rollNumber: row.rollNumber } : {}),
        madrassaId,
        parentId,
        classId: row.classId,
        name: row.name.trim(),
        nameSearch: row.name.trim().toLowerCase(),
        ...(row.gender ? { gender: row.gender } : {}),
        admissionDate: nowTs,
        address: "",
        guardianRelation: "FATHER",
        status: "ACTIVE",
        profileCompleted: false,
        isAlumniEligible: false,
        createdAt: nowTs,
        updatedAt: nowTs,
      };
      currentBatch.set(studentRef, studentDoc);

      const feeRef = doc(db, "studentFees", `${studentId}_${academicYearId}`);
      currentBatch.set(feeRef, {
        studentId,
        madrassaId,
        parentId,
        academicYearId,
        monthlyFee: 0,
        assignedFees: [],
        totalAmount: 0,
        paidAmount: 0,
        dueAmount: 0,
        status: "PAID",
        classId: row.classId,
      });

      classIncrementMap.set(row.classId, (classIncrementMap.get(row.classId) || 0) + 1);
      opsInBatch += 2;
    };

    // 5a. New parent groups: write parent + pendingUser + all linked children in the same batch
    for (const np of newParentsPrepared) {
      const opsNeeded = 2 + np.students.length * 2;
      await flushBatchIfNeeded(opsNeeded);

      currentBatch.set(doc(db, "parents", np.parentId), np.parentDoc);
      currentBatch.set(doc(db, "pendingUsers", np.dummyUserId), np.pendingDoc);
      opsInBatch += 2;

      np.students.forEach((s) => {
        writeStudentAndFee(s, s.studentId, s.admissionNo, np.parentId);
      });
    }

    // 5b. Existing parent updates + their newly added children in the same batch
    const existingUpdatesList = Array.from(existingParentUpdates.values());
    const linkedPendingParents: LinkedPendingParentInfo[] = [];

    for (const { parent, addedStudentIds } of existingUpdatesList) {
      const opsNeeded = 1 + addedStudentIds.length * 2;
      await flushBatchIfNeeded(opsNeeded);

      const mergedIds = [...(parent.studentIds || []), ...addedStudentIds];
      currentBatch.update(doc(db, "parents", parent.parentId), {
        studentIds: mergedIds,
        studentCount: mergedIds.length,
        lastActiveStudentId: addedStudentIds[addedStudentIds.length - 1],
        updatedAt: serverTimestamp(),
      });
      opsInBatch += 1;

      const addedNames: string[] = [];
      addedStudentIds.forEach((sid) => {
        const idx = reservedStudents.findIndex((rs) => rs.docId === sid);
        const row = rows[idx]!;
        const rollNumber = assignedRollByIndex[idx] ?? 1;
        const admissionNo = reservedStudents[idx]!.displayCode;
        addedNames.push(row.name.trim());
        writeStudentAndFee({ ...row, rollNumber }, sid, admissionNo, parent.parentId);
      });

      if (parent.profileCompleted === false && parent.userId) {
        linkedPendingParents.push({
          parentId: parent.parentId,
          dummyUserId: parent.userId,
          mobile: parent.mobile || "",
          fatherName: parent.fatherName || "-",
          childrenNames: addedNames.join(", "),
        });
      }
    }

    if (opsInBatch > 0) {
      try {
        await currentBatch.commit();
      } catch (commitErr) {
        console.error("Bulk admission commit failed:", {
          madrassaId,
          academicYearId,
          newParentsCount: newParentsPrepared.length,
          existingParentsCount: existingUpdatesList.length,
          commitErr,
        });
        throw commitErr;
      }
    }

    // Best-effort sync of childrenPreview for existing unactivated pendingUsers
    for (const { parent, addedStudentIds } of existingUpdatesList) {
      if (parent.profileCompleted === false && parent.userId) {
        try {
          const pendingRef = doc(db, "pendingUsers", parent.userId);
          const pendingSnap = await getDoc(pendingRef);
          if (pendingSnap.exists()) {
            const prevPreview = (pendingSnap.data().childrenPreview || []) as {
              studentId: string;
              name: string;
              className?: string;
            }[];
            const addedPreviews = addedStudentIds.map((sid) => {
              const r = rows[reservedStudents.findIndex((rs) => rs.docId === sid)]!;
              return {
                studentId: sid,
                name: r.name.trim(),
                ...(r.className ? { className: r.className } : {}),
              };
            });
            await updateDoc(pendingRef, {
              childrenPreview: [...prevPreview, ...addedPreviews],
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-critical
        }
      }
    }

    const classEntries = Array.from(classIncrementMap.entries());
    if (classEntries.length > 0) {
      try {
        const classBatch = writeBatch(db);
        classEntries.forEach(([cId, count]) => {
          classBatch.update(doc(db, "classes", cId), {
            currentStrength: increment(count),
          });
        });
        await classBatch.commit();
      } catch (classErr) {
        console.error("Bulk admission class strength update failed (non-fatal):", {
          madrassaId,
          classEntries,
          classErr,
        });
      }
    }

    // 8. Update dashboard counters once at the end (instead of N times)
    const totalStudentsCount = rows.length;
    try {
      const counterRef = doc(db, "counters", `${madrassaId}_dashboard_stats`);
      const counterSnap = await getDoc(counterRef);
      if (counterSnap.exists()) {
        await updateDoc(counterRef, {
          totalStudents: increment(totalStudentsCount),
          totalParents: increment(newParentsPrepared.length),
          updatedAt: new Date().toISOString(),
        });
      } else {
        await dashboardService.runAggregationFallback(madrassaId);
      }

      await updateDoc(doc(db, "madrassas", madrassaId), {
        studentCount: increment(totalStudentsCount),
        parentCount: increment(newParentsPrepared.length),
      }).catch(() => {});
    } catch {
      // Non-critical counter sync fallback
    }

    return {
      addedStudents: totalStudentsCount,
      createdParents: newParentsPrepared.length,
      linkedToExistingParents,
      credentials,
      ...(linkedPendingParents.length > 0 ? { linkedPendingParents } : {}),
    };
  },
};
