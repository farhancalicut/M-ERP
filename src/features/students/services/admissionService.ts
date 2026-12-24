import { doc, runTransaction, serverTimestamp, Timestamp, collection, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Student, Parent } from "../types";
import { counterService } from "@/services/counterService";
import { hashPassword, generateTemporaryPassword } from "@/features/auth/utils/crypto";
import { PendingUser } from "@/types/schema";
import { parentService } from "./parentService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { Gender, Relationship } from "@/types/enums";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { verifyAdmissionWriteAccess } from "../utils/admissionPreflight";
import { studentService } from "./studentService";
import { isValidRollNumber } from "../utils/rollNumberUtils";

export interface AdmissionData {
  madrassaId: string;
  classId: string;
  rollNumber?: number | null | undefined;
  name: string;
  gender: Gender;
  dob: Date;
  admissionDate: Date;
  photoUrl?: string;
  bloodGroup?: string;
  medicalNotes?: string;
  identityMark?: string;
  majorAchievements?: string;
  address: string;
  guardianRelation: Relationship;
  fatherName: string;
  motherName: string;
  parentMobile: string;
  parentEmail: string;
  admissionFeeAmount?: number;
  admissionFeeCategoryId?: string;
  admissionFeePaymentMethod?: "CASH" | "BANK" | "UPI" | "OTHER" | "PENDING";
}

function rethrowWithStage(stage: string, err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err || "");
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  if (
    !msg.startsWith("[") &&
    (code === "permission-denied" ||
      msg.toLowerCase().includes("missing or insufficient permissions"))
  ) {
    const tagged = new Error(`[${stage}] ${msg}`) as Error & { code?: string };
    tagged.code = code || "permission-denied";
    throw tagged;
  }
  throw err;
}

export const admissionService = {
  admitStudent: async (data: AdmissionData) => {
    const { madrassaId } = data;
    const parentMobile = data.parentMobile.trim();
    const cleanEmail = data.parentEmail.trim().toLowerCase();
    const mobileKey = `${madrassaId}_${parentMobile}`;

    // 0. Pre-flight session, role, and active subscription verification
    const madrassa = await verifyAdmissionWriteAccess(madrassaId);
    
    // 1. Check Student Limit Enforcement
    if (madrassa && madrassa.subscriptionPlan) {
      let planSnap;
      try {
        const planRef = doc(db, "subscriptionPlans", madrassa.subscriptionPlan);
        planSnap = await getDoc(planRef);
      } catch (err) {
        rethrowWithStage("check_subscription_plan", err);
      }
      if (planSnap.exists()) {
        const plan = planSnap.data();
        if (plan.studentLimit !== 'Unlimited') {
          const currentCount = madrassa.studentCount || 0;
          if (currentCount >= plan.studentLimit) {
            throw new Error(`Student limit reached for your current subscription plan (${plan.studentLimit} students). Please contact Super Admin to upgrade your plan.`);
          }
        }
      }
    }

    // Check if parent exists outside transaction (since queries inside transactions are restricted/costly if they fail)
    let existingParent: Parent | null;
    try {
      existingParent = await parentService.getParentByMobile(madrassaId, parentMobile);
    } catch (err) {
      rethrowWithStage("lookup_existing_parent", err);
    }

    // Pre-check pendingUsers doc collision BEFORE incrementing any counters
    if (!existingParent) {
      let existingPendingSnap;
      try {
        existingPendingSnap = await getDoc(doc(db, "pendingUsers", cleanEmail));
      } catch (err) {
        rethrowWithStage("check_pending_login", err);
      }
      if (existingPendingSnap.exists()) {
        const existingPendingData = existingPendingSnap.data() as PendingUser;
        if (existingPendingData.madrassaId === madrassaId) {
          throw new Error(
            `A pending login for ${cleanEmail} already exists in your madrassa. Look up this parent by mobile number to link siblings, or use a different email address.`
          );
        }
        throw new Error(
          `The email ${cleanEmail} already has an unactivated login in another institution. Please enter a different parent email address.`
        );
      }
    }

    // Resolve class-scoped Roll Number (check conflict if supplied, else auto-assign max + 1)
    let resolvedRollNumber: number;
    if (isValidRollNumber(data.rollNumber)) {
      const conflict = await studentService.findRollNumberConflict(
        madrassaId,
        data.classId,
        data.rollNumber
      );
      if (conflict) {
        throw new Error(
          `Roll Number #${data.rollNumber} is already assigned to ${conflict.name} in this class.`
        );
      }
      resolvedRollNumber = data.rollNumber;
    } else {
      try {
        resolvedRollNumber = await studentService.getNextRollNumberForClass(
          madrassaId,
          data.classId
        );
      } catch {
        resolvedRollNumber = 1;
      }
    }

    let reservedStu: { docId: string; displayCode: string }[];
    try {
      reservedStu = await counterService.reserveTenantIds(madrassaId, "STU", 1);
    } catch (err) {
      rethrowWithStage("reserve_student_id", err);
    }
    const newStudentId = reservedStu[0]!.docId;
    const admissionNo = reservedStu[0]!.displayCode;
    let parentId = existingParent?.parentId;
    let newParentCreds = null;
    let newParentId = null;

    if (!parentId) {
      let reservedPar: { docId: string; displayCode: string }[];
      try {
        reservedPar = await counterService.reserveTenantIds(madrassaId, "PAR", 1);
      } catch (err) {
        rethrowWithStage("reserve_parent_id", err);
      }
      newParentId = reservedPar[0]!.docId;
      parentId = newParentId;
      
      const password = generateTemporaryPassword(8);

      newParentCreds = {
        email: cleanEmail,
        password
      };
    }

    let passwordHash = "";
    let passwordSalt = "";
    if (newParentCreds) {
       const { hash, salt } = await hashPassword(newParentCreds.password);
       passwordHash = hash;
       passwordSalt = salt;
    }

    // Fetch the active academic year
    const { academicYearService } = await import("@/features/academic/services/academicYearService");
    const { years } = await academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1);
    const activeAcademicYear = years[0];
    const academicYearId = activeAcademicYear?.id || "unknown";

    let result: { student: Student; parent: Parent; isNewParent: boolean };
    try {
      result = await runTransaction(db, async (transaction) => {
      const studentRef = doc(db, 'students', newStudentId);
      let parentSnap = null;
      
      if (existingParent) {
        const parentRef = doc(db, 'parents', existingParent.parentId);
        parentSnap = await transaction.get(parentRef);
        if (!parentSnap.exists()) {
          throw new Error("Parent document disappeared");
        }
      }

      let counterSnap = null;
      const counterRef = doc(db, "counters", `${madrassaId}_payments`);
      const isPaid = data.admissionFeeAmount && data.admissionFeeAmount > 0 && data.admissionFeePaymentMethod !== "PENDING";
      
      if (isPaid) {
        counterSnap = await transaction.get(counterRef);
      }
      
      let classSnap = null;
      if (data.classId) {
        const classRef = doc(db, 'classes', data.classId);
        classSnap = await transaction.get(classRef);
      }

      const studentData: Student = {
        studentId: newStudentId,
        admissionNo,
        rollNumber: resolvedRollNumber,
        madrassaId,
        parentId: parentId!,
        classId: data.classId,
        name: data.name,
        nameSearch: data.name.toLowerCase(),
        gender: data.gender,
        dob: Timestamp.fromDate(data.dob),
        admissionDate: Timestamp.fromDate(data.admissionDate),
        photoUrl: data.photoUrl || "",
        bloodGroup: data.bloodGroup || "",
        medicalNotes: data.medicalNotes || "",
        identityMark: data.identityMark || "",
        majorAchievements: data.majorAchievements || "",
        address: data.address,
        guardianRelation: data.guardianRelation,
        status: 'ACTIVE',
        profileCompleted: true,
        isAlumniEligible: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };

      transaction.set(studentRef, studentData);

      let finalParent: Parent;

      if (existingParent && parentSnap) {
        const parentRef = doc(db, 'parents', existingParent.parentId);
        const currentData = parentSnap.data() as Parent;
        const currentStudentIds = currentData.studentIds || [];
        const newStudentCount = (currentData.studentCount || currentStudentIds.length) + 1;
        
        finalParent = {
          ...currentData,
          studentIds: [...currentStudentIds, newStudentId],
          studentCount: newStudentCount,
          lastActiveStudentId: newStudentId,
          updatedAt: Timestamp.now(), // Local reference for returned object
        };
        
        transaction.update(parentRef, {
          studentIds: finalParent.studentIds,
          studentCount: finalParent.studentCount,
          lastActiveStudentId: finalParent.lastActiveStudentId,
          updatedAt: serverTimestamp()
        });
      } else {
        const parentRef = doc(db, 'parents', parentId!);
        
        finalParent = {
          parentId: parentId!,
          userId: parentId!,
          madrassaId,
          fatherName: data.fatherName,
          motherName: data.motherName,
          mobile: parentMobile,
          mobileKey,
          email: cleanEmail,
          address: data.address,
          studentIds: [newStudentId],
          studentCount: 1,
          status: 'ACTIVE',
          profileCompleted: true,
          lastActiveStudentId: newStudentId,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        };

        transaction.set(parentRef, finalParent);

        if (newParentCreds) {
          const pendingUserRef = doc(db, 'pendingUsers', cleanEmail);
          const pendingData: PendingUser = {
            id: parentId!,
            userId: parentId!,
            madrassaId,
            role: 'PARENT',
            name: `${data.fatherName} & ${data.motherName}`,
            mobile: parentMobile,
            email: cleanEmail,
            passwordHash,
            salt: passwordSalt,
            iterations: 100000,
            status: 'PENDING',
            profileCompleted: true,
            contactNumber: parentMobile,
            address: data.address || "",
            bloodGroup: data.bloodGroup || "",
            createdAt: Timestamp.now(),
            createdBy: "SYSTEM",
            updatedAt: Timestamp.now(),
            updatedBy: "SYSTEM",
          };
          transaction.set(pendingUserRef, pendingData);
        }
      }
      
      if (classSnap && classSnap.exists()) {
        const classRef = doc(db, 'classes', data.classId);
        const currentStrength = classSnap.data().currentStrength || 0;
        transaction.update(classRef, { currentStrength: currentStrength + 1 });
      }

      const initialFees = [];
      if (data.admissionFeeAmount && data.admissionFeeAmount > 0) {
        const assignedFeeId = `FEE_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const isPaid = data.admissionFeePaymentMethod !== "PENDING";
        initialFees.push({
          id: assignedFeeId,
          feeCategoryId: data.admissionFeeCategoryId || "ADMISSION_FEE_GEN",
          feeName: "Admission Fee",
          amount: data.admissionFeeAmount,
          paidAmount: isPaid ? data.admissionFeeAmount : 0,
          dueAmount: isPaid ? 0 : data.admissionFeeAmount,
          status: (isPaid ? "PAID" : "PENDING") as any,
          assignedAt: Timestamp.now(),
        });

        if (isPaid) {
          // Generate payment number
          let currentCounter = 0;
          if (counterSnap && counterSnap.exists()) {
            currentCounter = counterSnap.data().count || 0;
          }
          const newCounter = currentCounter + 1;
          const paymentNo = `RCT-${String(newCounter).padStart(6, '0')}`;
          transaction.set(counterRef, { count: newCounter, madrassaId });

          // Record payment directly if they paid immediately
          const paymentRef = doc(collection(db, 'feePayments'));
          transaction.set(paymentRef, {
            id: paymentRef.id,
            paymentNo,
            receiptNo: paymentNo,
            madrassaId,
            studentId: studentRef.id,
            parentId: parentId!,
            academicYearId,
            feeCategoryId: data.admissionFeeCategoryId || "ADMISSION_FEE_GEN",
            assignedFeeId,
            amount: data.admissionFeeAmount,
            paymentMethod: data.admissionFeePaymentMethod,
            paymentDate: Timestamp.now(),
            status: "ACTIVE",
            collectedBy: "SYSTEM",
            createdAt: Timestamp.now()
          });
        }
      }

      await studentFeeService.initializeStudentFee(
        madrassaId,
        studentRef.id,
        parentId!,
        academicYearId,
        0, // default monthly fee
        initialFees,
        transaction
      );

      return { student: studentData, parent: finalParent, isNewParent: !existingParent };
    });
    } catch (err) {
      rethrowWithStage("save_admission_record", err);
    }

    // Update counters without blocking the main transaction
    dashboardService.updateStatCounter(madrassaId, "totalStudents", 1).catch(console.error);
    if (result.isNewParent) {
      dashboardService.updateStatCounter(madrassaId, "totalParents", 1).catch(console.error);
    }

    return {
      student: result.student,
      parent: result.parent,
      credentials: newParentCreds
    };
  }
};
