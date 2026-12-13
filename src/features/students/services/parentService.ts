import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit,
  startAfter,
  updateDoc,
  serverTimestamp,
  Timestamp,
  QueryConstraint,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import { db } from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { Parent } from "../types";
import { PendingUser, User } from "@/types/schema";
import { hashPassword, generateTemporaryPassword } from "@/features/auth/utils/crypto";

export interface ParentCredentialSummary {
  loginId: string;
  email: string;
  isPending: boolean;
  docId: string;
}

const COLLECTION = "parents";

export const parentService = {
  getParent: async (parentId: string): Promise<Parent | null> => {
    const docRef = doc(db, COLLECTION, parentId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return docSnap.data() as Parent;
    }
    return null;
  },

  getParentByMobile: async (madrassaId: string, mobile: string): Promise<Parent | null> => {
    const clean = mobile.trim();
    const digitsOnly = mobile.replace(/[^0-9+]/g, "").trim();
    const candidateKeys = Array.from(
      new Set([`${madrassaId}_${clean}`, `${madrassaId}_${digitsOnly}`])
    );

    let matchedDocData: Parent | null = null;
    for (const mobileKey of candidateKeys) {
      const q = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", madrassaId),
        where("mobileKey", "==", mobileKey)
      );
      const snapshot = await getDocs(q);
      const activeDoc = snapshot.docs.find((d) => d.data().status !== "DELETED");
      if (activeDoc) {
        matchedDocData = activeDoc.data() as Parent;
        break;
      }
    }

    if (matchedDocData) {
      const parentData = matchedDocData;
      
      // Attempt to fetch email from users or pendingUsers if not present
      if (!parentData.email) {
        let parentEmail = "";
        try {
          const userDoc = await getDoc(doc(db, "users", parentData.userId));
          if (userDoc.exists() && userDoc.data().email) {
            parentEmail = userDoc.data().email;
          } else {
            // Check pendingUsers where doc ID might be email or they might have an entry
            const pendingQ = query(
              collection(db, "pendingUsers"),
              where("madrassaId", "==", madrassaId),
              where("userId", "==", parentData.userId),
              limit(1)
            );
            const pendingSnap = await getDocs(pendingQ);
            if (!pendingSnap.empty) {
               parentEmail = pendingSnap.docs[0]!.data().email;
            }
          }
        } catch (e) {
          console.error("Error fetching parent email", e);
        }
        
        parentData.email = parentEmail;
      }
      return parentData;
    }
    return null;
  },

  getParentByEmail: async (madrassaId: string, email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    // 1. Check active parents collection directly if email is stored
    const pQ = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("email", "==", cleanEmail)
    );
    const pSnap = await getDocs(pQ);
    if (pSnap.docs.some((d) => d.data().status !== "DELETED")) return true;

    // 2. Check pendingUsers
    const pendingQ = query(
      collection(db, "pendingUsers"),
      where("madrassaId", "==", madrassaId),
      where("email", "==", email.toLowerCase()),
      limit(1)
    );
    const pendingSnap = await getDocs(pendingQ);
    if (!pendingSnap.empty) return true;

    // 3. Check users collection
    const uQ = query(
      collection(db, "users"),
      where("madrassaId", "==", madrassaId),
      where("email", "==", email.toLowerCase()),
      limit(1)
    );
    const uSnap = await getDocs(uQ);
    if (!uSnap.empty) return true;

    return false;
  },

  searchParents: async (
    madrassaId: string,
    filters: { search?: string } = {},
    pageSize: number = 200,
    lastDoc?: QueryDocumentSnapshot | null
  ): Promise<{ parents: Parent[]; lastDoc: QueryDocumentSnapshot | null; hasMore: boolean }> => {
    const trimmedSearch = filters.search?.trim().toLowerCase() || "";
    const effectiveLimit = trimmedSearch ? Math.max(pageSize, 1000) : pageSize;

    const constraints: QueryConstraint[] = [
      where("madrassaId", "==", madrassaId),
    ];

    if (!trimmedSearch && lastDoc) {
      constraints.push(startAfter(lastDoc));
    }

    constraints.push(limit(effectiveLimit));

    const q = query(collection(db, COLLECTION), ...constraints);
    const snapshot = await getDocs(q);
    
    let parents = snapshot.docs
      .map(doc => doc.data() as Parent)
      .filter(p => p.status !== "DELETED");
    
    if (trimmedSearch) {
      parents = parents.filter(p => 
        (p.fatherName && p.fatherName.toLowerCase().includes(trimmedSearch)) ||
        (p.motherName && p.motherName.toLowerCase().includes(trimmedSearch)) ||
        (p.mobile && p.mobile.includes(trimmedSearch))
      );
    }

    const newLastDoc = snapshot.docs.length > 0 ? (snapshot.docs[snapshot.docs.length - 1] || null) : null;
    const hasMore = !trimmedSearch && snapshot.docs.length === effectiveLimit;
    
    return { parents, lastDoc: newLastDoc, hasMore };
  },

  updateParent: async (parentId: string, data: Partial<Parent>): Promise<void> => {
    const docRef = doc(db, COLLECTION, parentId);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp()
    });
  },

  softDeleteParent: async (parentId: string, deletedBy: string): Promise<void> => {
    const docRef = doc(db, COLLECTION, parentId);
    await updateDoc(docRef, {
      status: 'DELETED',
      deletedAt: serverTimestamp(),
      deletedBy,
      updatedAt: serverTimestamp()
    });
  },

  deleteParentAccount: async (
    parent: Parent,
    deletedBy: string,
    actorRole: string,
    cred?: ParentCredentialSummary
  ): Promise<void> => {
    const wasActive = parent.status === "ACTIVE";
    const docRef = doc(db, COLLECTION, parent.parentId);

    await updateDoc(docRef, {
      status: "DELETED",
      deletedAt: serverTimestamp(),
      deletedBy,
      updatedAt: serverTimestamp(),
    });

    if (cred?.isPending && cred.docId) {
      await deleteDoc(doc(db, "pendingUsers", cred.docId)).catch(() => {});
    } else if (!cred?.isPending) {
      const authUid =
        cred?.docId ||
        (parent.userId && parent.userId !== parent.parentId && !parent.userId.includes("-")
          ? parent.userId
          : "");
      if (authUid) {
        if (actorRole === "MANAGEMENT") {
          await deleteDoc(doc(db, "users", authUid)).catch(() => {});
        } else {
          await updateDoc(doc(db, "users", authUid), {
            status: "DELETED",
            isActive: false,
            updatedAt: serverTimestamp(),
            updatedBy: deletedBy,
          }).catch(() => {});
        }
      }
    }

    if (parent.madrassaId && wasActive) {
      import("@/features/reports/services/dashboardService").then(({ dashboardService }) => {
        dashboardService.updateStatCounter(parent.madrassaId, "totalParents", -1).catch(console.error);
      });
    }
  },

  getParentCredentialsMap: async (
    madrassaId: string,
    parents: Parent[]
  ): Promise<Record<string, ParentCredentialSummary>> => {
    const [usersSnap, pendingSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, "users"),
          where("madrassaId", "==", madrassaId),
          where("role", "==", "PARENT")
        )
      ),
      getDocs(
        query(
          collection(db, "pendingUsers"),
          where("madrassaId", "==", madrassaId),
          where("role", "==", "PARENT")
        )
      ),
    ]);

    const userByDomainId = new Map<string, User>();
    const userByUid = new Map<string, User>();
    const userByEmail = new Map<string, User>();

    usersSnap.docs.forEach((d) => {
      const u = { id: d.id, uid: d.id, ...d.data() } as User;
      if (u.domainId) userByDomainId.set(u.domainId, u);
      if (u.uid) userByUid.set(u.uid, u);
      if (u.email) userByEmail.set(u.email.trim().toLowerCase(), u);
    });

    const pendingByDocId = new Map<string, { id: string; data: PendingUser }>();
    const pendingByUserId = new Map<string, { id: string; data: PendingUser }>();
    const pendingByMobile = new Map<string, { id: string; data: PendingUser }>();
    const pendingByEmail = new Map<string, { id: string; data: PendingUser }>();

    pendingSnap.docs.forEach((d) => {
      const p = d.data() as PendingUser;
      const entry = { id: d.id, data: p };
      pendingByDocId.set(d.id, entry);
      if (p.id) pendingByDocId.set(p.id, entry);
      if (p.userId) pendingByUserId.set(p.userId, entry);
      if (p.mobile) pendingByMobile.set(p.mobile.trim(), entry);
      if (p.email) pendingByEmail.set(p.email.trim().toLowerCase(), entry);
    });

    const result: Record<string, ParentCredentialSummary> = {};

    parents.forEach((parent) => {
      const activeUser =
        userByDomainId.get(parent.parentId) ||
        (parent.userId ? userByUid.get(parent.userId) : undefined) ||
        (parent.email ? userByEmail.get(parent.email.trim().toLowerCase()) : undefined);

      if (activeUser) {
        result[parent.parentId] = {
          loginId: activeUser.email || parent.email || activeUser.userId || "",
          email: activeUser.email || parent.email || "",
          isPending: false,
          docId: activeUser.uid || activeUser.id || "",
        };
        return;
      }

      const pendingEntry =
        (parent.userId ? pendingByDocId.get(parent.userId) : undefined) ||
        pendingByDocId.get(parent.parentId) ||
        (parent.userId ? pendingByUserId.get(parent.userId) : undefined) ||
        pendingByUserId.get(parent.parentId) ||
        (parent.mobile ? pendingByMobile.get(parent.mobile.trim()) : undefined) ||
        (parent.email ? pendingByEmail.get(parent.email.trim().toLowerCase()) : undefined);

      if (pendingEntry) {
        result[parent.parentId] = {
          loginId: pendingEntry.id,
          email: pendingEntry.data.email || pendingEntry.id,
          isPending: true,
          docId: pendingEntry.id,
        };
      }
    });

    return result;
  },

  regeneratePendingParentPassword: async (
    pendingDocId: string,
    updatedByUid: string
  ): Promise<string> => {
    const newTempPassword = generateTemporaryPassword(8);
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

  sendParentPasswordReset: async (email: string): Promise<void> => {
    if (!email || !email.includes("@")) {
      throw new Error("A valid parent email address is required to send a reset link.");
    }
    await sendPasswordResetEmail(auth, email.trim());
  },
};
