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
import { hashPassword } from "@/features/auth/utils/crypto";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { Gender } from "@/types/enums";
import { PendingUser } from "@/types/schema";
import { Parent, Student } from "../types";

export interface MinimalStudentRowInput {
  name: string;
  classId: string;
  className?: string | undefined;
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

export interface BulkAdmissionResult {
  addedStudents: number;
  createdParents: number;
  linkedToExistingParents: number;
  credentials: CreatedParentCredential[];
}

function generateTempPassword(): string {
  const charSet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let password = "";
  for (let i = 0; i < 8; i++) {
    password += charSet.charAt(Math.floor(Math.random() * charSet.length));
  }
  return password;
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

    // 1. Check subscription student limit + active academic year
    const [madrassa, yearsRes, existingParentsSnap] = await Promise.all([
      madrassaService.getMadrassaById(madrassaId),
      academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1),
      getDocs(query(collection(db, "parents"), where("madrassaId", "==", madrassaId))),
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

    // 2. Map existing parents by mobileKey
    const existingParentsByMobileKey = new Map<string, Parent>();
    existingParentsSnap.docs.forEach((d) => {
      const p = d.data() as Parent;
      if (p.mobileKey) existingParentsByMobileKey.set(p.mobileKey, p);
    });

    // 3. Group incoming students by parent mobileKey to deduplicate siblings
    const newParentGroups = new Map<
      string,
      {
        mobile: string;
        fatherName: string;
        students: (MinimalStudentRowInput & { studentId: string })[];
      }
    >();
    const existingParentUpdates = new Map<
      string,
      {
        parent: Parent;
        addedStudentIds: string[];
      }
    >();

    // Reserve all STU IDs in one transaction
    const studentIds = await counterService.reserveNextIds(madrassaId, "STU", rows.length);

    let linkedToExistingParents = 0;

    rows.forEach((row, index) => {
      const studentId = studentIds[index]!;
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
          group.students.push({ ...row, studentId });
          if (!group.fatherName && row.fatherName?.trim()) {
            group.fatherName = row.fatherName.trim();
          }
        } else {
          newParentGroups.set(mobileKey, {
            mobile: cleanMobile,
            fatherName: row.fatherName?.trim() || "",
            students: [{ ...row, studentId }],
          });
        }
      }
    });

    // 4. Reserve PAR IDs and generate hashed temporary credentials for new parents
    const newParentEntries = Array.from(newParentGroups.entries());
    const parentIds = await counterService.reserveNextIds(
      madrassaId,
      "PAR",
      newParentEntries.length
    );

    const madrassaSlug = (madrassa?.code || madrassaId.slice(0, 6))
      .replace(/[^a-zA-Z0-9]/g, "")
      .toLowerCase();

    const credentials: CreatedParentCredential[] = [];
    const newParentsPrepared: {
      mobileKey: string;
      parentId: string;
      dummyUserId: string;
      parentDoc: Parent;
      pendingDoc: PendingUser;
      students: (MinimalStudentRowInput & { studentId: string })[];
    }[] = [];

    for (let i = 0; i < newParentEntries.length; i++) {
      const [mobileKey, group] = newParentEntries[i]!;
      const parentId = parentIds[i]!;
      const dummyUserId = `${madrassaSlug}-${parentId.toLowerCase()}`;
      const tempPassword = generateTempPassword();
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

    // Build unified list of students to write
    const studentsToWrite: {
      row: MinimalStudentRowInput;
      studentId: string;
      parentId: string;
    }[] = [];

    newParentsPrepared.forEach((np) => {
      np.students.forEach((s) => {
        studentsToWrite.push({
          row: s,
          studentId: s.studentId,
          parentId: np.parentId,
        });
      });
    });

    existingParentUpdates.forEach(({ parent, addedStudentIds }) => {
      addedStudentIds.forEach((sid) => {
        const idx = studentIds.indexOf(sid);
        const row = rows[idx]!;
        studentsToWrite.push({
          row,
          studentId: sid,
          parentId: parent.parentId,
        });
      });
    });

    // 5. Commit student + studentFee docs in chunks of 80 (160 ops per batch, well under 500)
    const nowTs = Timestamp.now();
    const classIncrementMap = new Map<string, number>();

    for (let i = 0; i < studentsToWrite.length; i += 80) {
      const chunk = studentsToWrite.slice(i, i + 80);
      const batch = writeBatch(db);

      chunk.forEach(({ row, studentId, parentId }) => {
        const studentRef = doc(db, "students", studentId);
        const studentDoc: Student = {
          studentId,
          admissionNo: studentId,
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
        batch.set(studentRef, studentDoc);

        const feeRef = doc(db, "studentFees", `${studentId}_${academicYearId}`);
        batch.set(feeRef, {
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
      });

      await batch.commit();
    }

    // 6. Commit new parents & pendingUsers in chunks of 100 (200 ops per batch)
    for (let i = 0; i < newParentsPrepared.length; i += 100) {
      const chunk = newParentsPrepared.slice(i, i + 100);
      const batch = writeBatch(db);

      chunk.forEach((np) => {
        batch.set(doc(db, "parents", np.parentId), np.parentDoc);
        batch.set(doc(db, "pendingUsers", np.dummyUserId), np.pendingDoc);
      });

      await batch.commit();
    }

    // 7. Update existing parents + class strengths in chunks
    const existingUpdatesList = Array.from(existingParentUpdates.values());
    for (let i = 0; i < existingUpdatesList.length; i += 200) {
      const chunk = existingUpdatesList.slice(i, i + 200);
      const batch = writeBatch(db);
      chunk.forEach(({ parent, addedStudentIds }) => {
        const mergedIds = [...(parent.studentIds || []), ...addedStudentIds];
        batch.update(doc(db, "parents", parent.parentId), {
          studentIds: mergedIds,
          studentCount: mergedIds.length,
          lastActiveStudentId: addedStudentIds[addedStudentIds.length - 1],
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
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
              const r = rows[studentIds.indexOf(sid)]!;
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
      const classBatch = writeBatch(db);
      classEntries.forEach(([cId, count]) => {
        classBatch.update(doc(db, "classes", cId), {
          currentStrength: increment(count),
        });
      });
      await classBatch.commit();
    }

    // 8. Update dashboard counters once at the end (instead of N times)
    try {
      const counterRef = doc(db, "counters", `${madrassaId}_dashboard_stats`);
      const counterSnap = await getDoc(counterRef);
      if (counterSnap.exists()) {
        await updateDoc(counterRef, {
          totalStudents: increment(studentsToWrite.length),
          totalParents: increment(newParentsPrepared.length),
          updatedAt: new Date().toISOString(),
        });
      } else {
        await dashboardService.runAggregationFallback(madrassaId);
      }

      await updateDoc(doc(db, "madrassas", madrassaId), {
        studentCount: increment(studentsToWrite.length),
        parentCount: increment(newParentsPrepared.length),
      }).catch(() => {});
    } catch {
      // Non-critical counter sync fallback
    }

    return {
      addedStudents: studentsToWrite.length,
      createdParents: newParentsPrepared.length,
      linkedToExistingParents,
      credentials,
    };
  },
};
