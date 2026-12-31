import { db } from "@/lib/firebase/firestore";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  Timestamp,
  updateDoc,
  where,
  deleteField,
} from "firebase/firestore";
import { NonTeachingStaff } from "@/types/schema";

export const NON_TEACHING_DESIGNATIONS = [
  "Clerk",
  "Accountant",
  "Peon / Attender",
  "Driver",
  "Cleaner",
  "Security / Watchman",
  "Cook",
  "Librarian",
  "Helper",
  "Other",
] as const;

export interface CreateNonTeachingStaffInput {
  displayName: string;
  designation: string;
  contactNumber: string;
  email?: string | undefined;
  joiningDate?: Date | undefined;
  address?: string | undefined;
  bloodGroup?: string | undefined;
  identityMarks?: string | undefined;
}

export interface UpdateNonTeachingStaffInput {
  displayName?: string | undefined;
  designation?: string | undefined;
  contactNumber?: string | undefined;
  email?: string | undefined;
  joiningDate?: Date | null | undefined;
  address?: string | undefined;
  bloodGroup?: string | undefined;
  identityMarks?: string | undefined;
  status?: "ACTIVE" | "INACTIVE" | undefined;
  isActive?: boolean | undefined;
}

const COLLECTION_NAME = "nonTeachingStaff";

export const nonTeachingStaffService = {
  async create(
    input: CreateNonTeachingStaffInput,
    madrassaId: string,
    actorUid: string
  ): Promise<string> {
    const now = Timestamp.now();
    const payload: Record<string, unknown> = {
      madrassaId,
      displayName: input.displayName.trim(),
      designation: input.designation.trim(),
      contactNumber: input.contactNumber.trim(),
      isActive: true,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
      createdBy: actorUid,
      updatedBy: actorUid,
    };

    const email = input.email?.trim();
    if (email) payload.email = email;
    if (input.joiningDate) payload.joiningDate = Timestamp.fromDate(input.joiningDate);
    const address = input.address?.trim();
    if (address) payload.address = address;
    const bloodGroup = input.bloodGroup?.trim();
    if (bloodGroup) payload.bloodGroup = bloodGroup;
    const identityMarks = input.identityMarks?.trim();
    if (identityMarks) payload.identityMarks = identityMarks;

    const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
    return docRef.id;
  },

  async list(madrassaId: string): Promise<NonTeachingStaff[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where("madrassaId", "==", madrassaId)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as NonTeachingStaff))
      .filter((s) => s.status !== "DELETED")
      .sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""));
  },

  async update(
    id: string,
    updates: UpdateNonTeachingStaffInput,
    actorUid: string
  ): Promise<void> {
    const payload: Record<string, unknown> = {
      updatedAt: Timestamp.now(),
      updatedBy: actorUid,
    };

    if (updates.displayName !== undefined) payload.displayName = updates.displayName.trim();
    if (updates.designation !== undefined) payload.designation = updates.designation.trim();
    if (updates.contactNumber !== undefined) payload.contactNumber = updates.contactNumber.trim();
    if (updates.email !== undefined) {
      const trimmed = updates.email.trim();
      payload.email = trimmed ? trimmed : deleteField();
    }
    if (updates.joiningDate !== undefined) {
      payload.joiningDate = updates.joiningDate
        ? Timestamp.fromDate(updates.joiningDate)
        : deleteField();
    }
    if (updates.address !== undefined) {
      const trimmed = updates.address.trim();
      payload.address = trimmed ? trimmed : deleteField();
    }
    if (updates.bloodGroup !== undefined) {
      const trimmed = updates.bloodGroup.trim();
      payload.bloodGroup = trimmed ? trimmed : deleteField();
    }
    if (updates.identityMarks !== undefined) {
      const trimmed = updates.identityMarks.trim();
      payload.identityMarks = trimmed ? trimmed : deleteField();
    }
    if (updates.status !== undefined) {
      payload.status = updates.status;
      payload.isActive = updates.status === "ACTIVE";
    } else if (updates.isActive !== undefined) {
      payload.isActive = updates.isActive;
      payload.status = updates.isActive ? "ACTIVE" : "INACTIVE";
    }

    await updateDoc(doc(db, COLLECTION_NAME, id), payload);
  },

  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    await deleteDoc(doc(db, "salaryStructures", id)).catch(() => {});
  },
};
