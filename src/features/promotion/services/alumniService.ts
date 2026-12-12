import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  QueryDocumentSnapshot,
  Timestamp,
  QueryConstraint,
  Transaction,
  updateDoc,
  deleteDoc
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Alumni, PendingUser } from "@/types/schema";
import { Status } from "@/types/enums";
import { generateTemporaryPassword, hashPassword } from "@/features/auth/utils/crypto";

const COLLECTION = "alumni";

export const alumniService = {

  /**
   * Get paginated list of alumni
   */
  getAlumniList: async (
    madrassaId: string,
    filters?: {
      completionYear?: number;
      status?: Status;
      name?: string;
    },
    pageSize: number = 20,
    lastDoc?: QueryDocumentSnapshot
  ): Promise<{ alumni: Alumni[], lastDoc: QueryDocumentSnapshot | null }> => {
    const constraints: QueryConstraint[] = [
      where("madrassaId", "==", madrassaId)
    ];

    if (filters?.status) constraints.push(where("status", "==", filters.status));
    if (filters?.completionYear) constraints.push(where("completionYear", "==", filters.completionYear));
    if (filters?.name) {
      // Simple prefix search if name is provided. Assuming uppercase/lowercase match handled in UI or exactly.
      constraints.push(
        where("name", ">=", filters.name),
        where("name", "<=", filters.name + '\uf8ff')
      );
    } else {
      constraints.push(orderBy("createdAt", "desc"));
    }

    if (lastDoc) {
      constraints.push(startAfter(lastDoc));
    }
    constraints.push(limit(pageSize));

    const q = query(collection(db, COLLECTION), ...constraints);
    const snap = await getDocs(q);

    const alumni: Alumni[] = [];
    snap.forEach(doc => {
      alumni.push({ id: doc.id, ...doc.data() } as Alumni);
    });

    return {
      alumni,
      lastDoc: snap.docs.length > 0 ? (snap.docs[snap.docs.length - 1] || null) : null
    };
  },

  getAlumniProfile: async (id: string): Promise<Alumni | null> => {
    const docRef = doc(db, COLLECTION, id);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Alumni;
  },

  /**
   * Resolves an alumni donor's name and contact across `alumni` (by userId or doc ID)
   * and `users` (by Firebase Auth UID), avoiding failures when pledges store UIDs.
   */
  resolveAlumniByIdentifier: async (
    madrassaId: string,
    identifier: string
  ): Promise<{ name: string; mobile?: string | undefined } | null> => {
    if (!identifier) return null;

    try {
      const byUserIdQ = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", madrassaId),
        where("userId", "==", identifier),
        limit(1)
      );
      const byUserIdSnap = await getDocs(byUserIdQ);
      if (!byUserIdSnap.empty && byUserIdSnap.docs[0]) {
        const data = byUserIdSnap.docs[0].data() as Alumni;
        return { name: data.name || "Alumni Donor", mobile: data.mobile };
      }
    } catch {
      // fall through
    }

    try {
      const byDoc = await alumniService.getAlumniProfile(identifier);
      if (byDoc) {
        return { name: byDoc.name || "Alumni Donor", mobile: byDoc.mobile };
      }
    } catch {
      // fall through
    }

    try {
      const userSnap = await getDoc(doc(db, "users", identifier));
      if (userSnap.exists()) {
        const uData = userSnap.data() as {
          displayName?: string;
          contactNumber?: string;
          domainId?: string;
        };
        if (uData.domainId) {
          try {
            const domainAlumni = await alumniService.getAlumniProfile(uData.domainId);
            if (domainAlumni) {
              return { name: domainAlumni.name || "Alumni Donor", mobile: domainAlumni.mobile };
            }
          } catch {
            // fall back to user profile fields
          }
        }
        return {
          name: uData.displayName || "Alumni Donor",
          mobile: uData.contactNumber || "",
        };
      }
    } catch {
      // fall through
    }

    return null;
  },

  updateAlumniStatus: async (id: string, status: Status, updatedBy: string): Promise<void> => {
    const docRef = doc(db, COLLECTION, id);
    await updateDoc(docRef, {
      status,
      updatedAt: serverTimestamp(),
      updatedBy
    });
  },

  deleteAlumniAccount: async (
    alumni: Alumni,
    deletedBy: string,
    actorRole: string
  ): Promise<void> => {
    if (!alumni.id) return;
    await deleteDoc(doc(db, COLLECTION, alumni.id));

    const pendingKey = (alumni.userId || alumni.alumniId || "").trim().toLowerCase();
    if (pendingKey) {
      await deleteDoc(doc(db, "pendingUsers", pendingKey)).catch(() => {});
    }

    if (alumni.userId && !alumni.userId.startsWith("ALM")) {
      if (actorRole === "MANAGEMENT") {
        await deleteDoc(doc(db, "users", alumni.userId)).catch(() => {});
      } else {
        await updateDoc(doc(db, "users", alumni.userId), {
          status: "DELETED",
          isActive: false,
          updatedAt: serverTimestamp(),
          updatedBy: deletedBy,
        }).catch(() => {});
      }
    }
  },

  /**
   * Creates an alumni account and pending user. 
   * This is designed to be called inside a transaction by promotionService.
   */
  /**
   * Builds a globally unique, tenant-scoped Alumni Login ID.
   * Ensures different madrassas with the same admission number (e.g. STU20260001)
   * never collide on pendingUsers/{loginId}.
   */
  buildAlumniLoginId: (
    madrassaId: string,
    alumniId: string,
    studentCode?: string
  ): string => {
    const tenantPrefix = madrassaId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    let rawCode = (studentCode || alumniId).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (rawCode.startsWith(`${tenantPrefix}_`)) {
      rawCode = rawCode.slice(tenantPrefix.length + 1);
    }
    return `${tenantPrefix}_ALM_${rawCode}`;
  },

  /**
   * Create alumni record & pending user login inside a Firestore transaction.
   * NOTE: To avoid reads-after-writes in transactions, any pre-checks must be passed in!
   */
  createAlumniInTransaction: async (
    transaction: Transaction,
    madrassaId: string,
    student: { id: string; parentId?: string; studentId?: string; admissionNo?: string; name: string; mobile?: string; email?: string; classId: string },
    completionYear: number,
    createdByUid: string,
    alumniCounterOrCode: number | string,
    pendingUserExists: boolean
  ): Promise<{ alumni: Omit<Alumni, "id">, credentials: { userId: string, password?: string } }> => {

    // 1. Resolve Alumni ID (supports pre-reserved counter code or fallback sequence)
    const alumniId = typeof alumniCounterOrCode === "string"
      ? alumniCounterOrCode
      : `ALM${completionYear}${String(alumniCounterOrCode).padStart(4, "0")}`;

    const loginId = alumniService.buildAlumniLoginId(
      madrassaId,
      alumniId,
      student.admissionNo || student.studentId
    );

    // Tenant-scoped loginId as document ID for pendingUsers prevents cross-madrassa collisions
    const pendingUserRef = doc(db, "pendingUsers", loginId.toLowerCase());

    // If pending user exists, we don't recreate credentials. 
    let password = undefined;

    const alumniDocRef = doc(collection(db, COLLECTION));

    if (!pendingUserExists) {
      // Create credentials
      password = generateTemporaryPassword();
      const { salt, hash, iterations } = await hashPassword(password);

      const pendingUser: PendingUser = {
        id: alumniDocRef.id,
        userId: loginId,
        role: "ALUMNI",
        name: student.name,
        mobile: student.mobile || "", // From parent or student doc
        generatedEmail: `${loginId.toLowerCase()}@${madrassaId.toLowerCase()}.m-erp.local`,
        email: `${loginId.toLowerCase()}@${madrassaId.toLowerCase()}.m-erp.local`,
        passwordHash: hash,
        salt,
        iterations,
        createdBy: createdByUid,
        madrassaId,
        status: "PENDING",
        createdAt: serverTimestamp() as unknown as Timestamp,
        updatedAt: serverTimestamp() as unknown as Timestamp,
        updatedBy: createdByUid
      };
      transaction.set(pendingUserRef, pendingUser);
    }

    const alumniData: Omit<Alumni, "id"> = {
      alumniId,
      studentId: student.id as string,
      userId: loginId, // this is the ID they use to log in
      admissionNo: student.admissionNo || "",
      name: student.name,
      mobile: student.mobile || "", // if you have it
      email: student.email || "",
      completionYear: completionYear.toString(),
      graduatedYearId: completionYear.toString(),
      madrassaId,
      status: "ACTIVE",
      createdAt: serverTimestamp() as unknown as Timestamp,
      createdBy: createdByUid,
      updatedAt: serverTimestamp() as unknown as Timestamp,
      updatedBy: createdByUid
    };

    transaction.set(alumniDocRef, alumniData);

    const credentials: { userId: string, password?: string } = { userId: loginId };
    if (password) {
      credentials.password = password;
    }

    return {
      alumni: alumniData,
      credentials
    };
  }
};
