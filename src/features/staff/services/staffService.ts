import { db } from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import {
  collection,
  doc,
  setDoc,
  query,
  where,
  getDocs,
  getDoc,
  updateDoc,
  Timestamp,
  runTransaction,
  deleteField,
} from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import { PendingUser, User } from "@/types/schema";
import { Role } from "@/types/enums";
import { hashPassword } from "@/features/auth/utils/crypto";

export interface OnboardStaffData {
  firstName: string;
  lastName: string;
  email: string;
  contactNumber: string;
  role: Role;
  assignedClassIds?: string[] | undefined;
  qualification?: string | undefined;
  specialization?: string | undefined;
  joiningDate?: Date | undefined;
  address?: string | undefined;
  bloodGroup?: string | undefined;
  identityMarks?: string | undefined;
}

export interface StaffAccountRecord {
  id: string;
  uid?: string | undefined;
  displayName: string;
  email: string;
  contactNumber: string;
  role: Role;
  assignedClassIds?: string[] | undefined;
  status: string;
  isActive: boolean;
  isPending: boolean;
}

function generateTempPassword(length = 8): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (cryptoObj && cryptoObj.getRandomValues) {
    const arr = new Uint32Array(length);
    cryptoObj.getRandomValues(arr);
    for (let i = 0; i < length; i++) {
      result += chars[arr[i]! % chars.length]!;
    }
  } else {
    for (let i = 0; i < length; i++) {
      result += chars[Math.floor(Math.random() * chars.length)]!;
    }
  }
  return result;
}

export const staffService = {
  async onboardStaff(data: OnboardStaffData, madrassaId: string, createdByUid: string) {
    const tempPassword = generateTempPassword(8);
    const { hash, salt, iterations } = await hashPassword(tempPassword);

    // Create Pending User Record using Email as ID
    const pendingUserRef = doc(db, "pendingUsers", data.email.toLowerCase());

    const pendingData: Record<string, unknown> = {
      email: data.email,
      passwordHash: hash,
      salt,
      iterations,
      role: data.role,
      madrassaId: madrassaId,
      firstName: data.firstName,
      lastName: data.lastName,
      name: `${data.firstName} ${data.lastName}`.trim(),
      contactNumber: data.contactNumber,
      qualification: data.qualification || "",
      specialization: data.specialization || "",
      joiningDate: data.joiningDate ? Timestamp.fromDate(data.joiningDate) : Timestamp.now(),
      address: data.address || "",
      bloodGroup: data.bloodGroup || "",
      identityMarks: data.identityMarks || "",
      createdAt: Timestamp.now(),
      createdBy: createdByUid,
      isUsed: false,
    };

    if (data.assignedClassIds && data.assignedClassIds.length > 0) {
      pendingData.assignedClassIds = data.assignedClassIds;
    }

    await setDoc(pendingUserRef, pendingData);

    return {
      email: data.email,
      tempPassword,
    };
  },

  async getStaffMembers(madrassaId: string) {
    const q = query(
      collection(db, "users"),
      where("madrassaId", "==", madrassaId),
      where("role", "in", ["PRINCIPAL", "TEACHER"])
    );

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, uid: d.id, ...d.data() } as User));
  },

  async getAllStaffAccounts(madrassaId: string): Promise<StaffAccountRecord[]> {
    const [usersSnap, pendingSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "users"),
          where("madrassaId", "==", madrassaId),
          where("role", "in", ["PRINCIPAL", "TEACHER"])
        )
      ),
      getDocs(
        query(
          collection(db, "pendingUsers"),
          where("madrassaId", "==", madrassaId),
          where("role", "in", ["PRINCIPAL", "TEACHER"])
        )
      ),
    ]);

    const activatedRecords: StaffAccountRecord[] = usersSnap.docs.map((d) => {
      const u = { id: d.id, uid: d.id, ...d.data() } as User;
      const isCurrentlyActive = u.isActive !== false && u.status === "ACTIVE";
      return {
        id: u.uid || d.id,
        uid: u.uid || d.id,
        displayName: u.displayName || "Unnamed Staff",
        email: u.email || u.userId || "",
        contactNumber: u.contactNumber || "-",
        role: u.role,
        assignedClassIds: u.assignedClassIds || [],
        status: u.status || (isCurrentlyActive ? "ACTIVE" : "INACTIVE"),
        isActive: isCurrentlyActive,
        isPending: false,
      };
    });

    const activatedEmailSet = new Set(
      activatedRecords.map((r) => r.email.trim().toLowerCase()).filter(Boolean)
    );

    const pendingRecords: StaffAccountRecord[] = [];
    pendingSnap.docs.forEach((d) => {
      const p = d.data() as PendingUser;
      const emailLower = (p.email || d.id).trim().toLowerCase();
      if (activatedEmailSet.has(emailLower)) return;

      pendingRecords.push({
        id: d.id,
        displayName:
          p.name ||
          `${(p as unknown as { firstName?: string }).firstName || ""} ${(p as unknown as { lastName?: string }).lastName || ""
            }`.trim() ||
          emailLower,
        email: p.email || d.id,
        contactNumber: p.contactNumber || p.mobile || "-",
        role: p.role,
        assignedClassIds:
          (p as unknown as { assignedClassIds?: string[] }).assignedClassIds || [],
        status: "PENDING",
        isActive: false,
        isPending: true,
      });
    });

    return [...pendingRecords, ...activatedRecords].sort((a, b) => {
      if (a.isPending !== b.isPending) return a.isPending ? -1 : 1;
      if (a.role !== b.role) return a.role === "PRINCIPAL" ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  },

  async regeneratePendingStaffPassword(
    pendingDocId: string,
    updatedByUid: string
  ): Promise<string> {
    const newTempPassword = generateTempPassword(8);
    const { hash, salt, iterations } = await hashPassword(newTempPassword);
    await updateDoc(doc(db, "pendingUsers", pendingDocId), {
      passwordHash: hash,
      salt,
      iterations,
      updatedAt: Timestamp.now(),
      updatedBy: updatedByUid,
    });
    return newTempPassword;
  },

  async sendStaffPasswordReset(email: string): Promise<void> {
    if (!email || !email.includes("@")) {
      throw new Error("A valid email address is required to send a reset link.");
    }
    await sendPasswordResetEmail(auth, email.trim());
  },

  async getStaffById(uid: string): Promise<User | null> {
    const docRef = doc(db, "users", uid);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as User;
  },

  async updateStaff(uid: string, updates: Partial<User>) {
    const docRef = doc(db, "users", uid);

    let madrassaId = "";
    let statChange = 0;

    await runTransaction(db, async (transaction) => {
      const staffDoc = await transaction.get(docRef);
      if (!staffDoc.exists()) return;

      const staffData = staffDoc.data() as User;
      madrassaId = staffData.madrassaId;

      const wasActive = staffData.isActive;
      const isNowActive = updates.isActive !== undefined ? updates.isActive : wasActive;

      const classDocsToUpdate = [];
      if (
        wasActive &&
        !isNowActive &&
        staffData.assignedClassIds &&
        staffData.assignedClassIds.length > 0
      ) {
        for (const cid of staffData.assignedClassIds) {
          classDocsToUpdate.push(await transaction.get(doc(db, "classes", cid)));
        }
      }

      transaction.update(docRef, {
        ...updates,
        updatedAt: Timestamp.now(),
      });

      if (wasActive && !isNowActive) {
        statChange = -1;
        for (const cDoc of classDocsToUpdate) {
          if (cDoc.exists() && cDoc.data().classTeacherId === uid) {
            transaction.update(cDoc.ref, { classTeacherId: deleteField() });
          }
        }
        transaction.update(docRef, { assignedClassIds: [] });
      } else if (!wasActive && isNowActive) {
        statChange = 1;
      }
    });

    if (madrassaId && statChange !== 0) {
      import("@/features/reports/services/dashboardService").then(({ dashboardService }) => {
        dashboardService.updateStatCounter(madrassaId, "totalTeachers", statChange).catch(console.error);
      });
    }
  },
};
