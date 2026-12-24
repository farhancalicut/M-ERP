import {
  collection,
  doc,
  getDocs,
  getDoc,
  query,
  where,
  addDoc,
  updateDoc,
  serverTimestamp,
  QueryDocumentSnapshot,
  QueryConstraint
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Notice } from "@/types/schema";
import { ReceiverType } from "@/types/enums";
import { notificationService } from "@/features/notifications/services/notificationService";

const COLLECTION = "notices";

export const noticeService = {
  getNotices: async (
    madrassaId: string,
    filters?: {
      status?: Notice['status'];
      targetRoles?: string[];
      classIds?: string[];
      pinned?: boolean;
      includeExpired?: boolean;
    },
    pageSize: number = 20,
    lastDoc?: QueryDocumentSnapshot
  ) => {
    // Keep Firestore query index-free; filter expiry/roles/pinned in memory
    const constraints: QueryConstraint[] = [where("madrassaId", "==", madrassaId)];
    if (filters?.status) constraints.push(where("status", "==", filters.status));

    const q = query(collection(db, COLLECTION), ...constraints);
    const snapshot = await getDocs(q);
    const now = Date.now();
    const requestedRoles = filters?.targetRoles ?? [];
    const hasOverseerRole = requestedRoles.some(
      (r) => r === "MANAGEMENT" || r === "PRINCIPAL" || r === "SUPER_ADMIN"
    );

    const filtered = snapshot.docs
      .map((d) => ({ id: d.id, ...d.data() } as Notice))
      .filter((n) => {
        if (!filters?.includeExpired && filters?.status === "PUBLISHED") {
          const expMs = n.expiryDate?.toDate?.()?.getTime?.();
          if (expMs !== undefined && expMs < now) return false;
        }
        if (filters?.pinned !== undefined && Boolean(n.pinned) !== filters.pinned) {
          return false;
        }
        if (requestedRoles.length > 0 && !hasOverseerRole) {
          const noticeRoles = n.targetRoles ?? [];
          if (
            noticeRoles.length > 0 &&
            !noticeRoles.includes("ALL" as Notice["targetRoles"][number]) &&
            !requestedRoles.some((r) => noticeRoles.includes(r as Notice["targetRoles"][number]))
          ) {
            return false;
          }
        }
        if (filters?.classIds !== undefined && !hasOverseerRole) {
          const noticeClasses = n.targetClasses ?? [];
          if (
            noticeClasses.length > 0 &&
            !noticeClasses.some((cid) => filters.classIds!.includes(cid))
          ) {
            return false;
          }
        }
        return true;
      });

    filtered.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      const tA = a.publishedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const tB = b.publishedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return tB - tA;
    });

    const sliced = filtered.slice(0, pageSize);
    void lastDoc;

    return {
      notices: sliced,
      lastDoc: undefined,
    };
  },

  getNotice: async (id: string): Promise<Notice | null> => {
    const docRef = doc(db, COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Notice;
  },

  createNotice: async (data: Omit<Notice, 'id' | 'createdAt' | 'updatedAt'>) => {
    const docRef = await addDoc(collection(db, COLLECTION), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  },

  updateNotice: async (id: string, data: Partial<Notice>) => {
    const docRef = doc(db, COLLECTION, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  },

  publishNotice: async (id: string, publishedBy: string, notice?: Notice) => {
    const docRef = doc(db, COLLECTION, id);
    await updateDoc(docRef, {
      status: "PUBLISHED",
      publishedBy,
      publishedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Fire a notification to targeted class(es) when specified, otherwise each targeted role group (best-effort)
    if (notice) {
      if (notice.targetClasses && notice.targetClasses.length > 0) {
        notificationService.createNotificationSafe({
          madrassaId: notice.madrassaId,
          type: "NOTICE",
          title: notice.title,
          message: notice.description.slice(0, 160),
          receiverType: "CLASS",
          receiverIds: notice.targetClasses,
          priority: notice.pinned ? "HIGH" : "MEDIUM",
          status: "ACTIVE",
          readBy: [],
        });
      } else {
        const roles = notice.targetRoles ?? [];
        for (const role of roles) {
          notificationService.createNotificationSafe({
            madrassaId: notice.madrassaId,
            type: "NOTICE",
            title: notice.title,
            message: notice.description.slice(0, 160),
            receiverType: role as ReceiverType,
            priority: notice.pinned ? "HIGH" : "MEDIUM",
            status: "ACTIVE",
            readBy: [],
          });
        }
      }
    }
  },

  archiveNotice: async (id: string, updatedBy: string) => {
    const docRef = doc(db, COLLECTION, id);
    await updateDoc(docRef, {
      status: "ARCHIVED",
      updatedBy,
      updatedAt: serverTimestamp(),
    });
  },

  /**
   * Index-free fetch of currently active (PUBLISHED & non-expired) notices for startup popup.
   */
  getActiveNotices: async (
    madrassaId: string,
    role?: string,
    classIds?: string[]
  ): Promise<Notice[]> => {
    const q = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("status", "==", "PUBLISHED")
    );
    const snapshot = await getDocs(q);
    const now = Date.now();
    const isStaffOverseer = role === "MANAGEMENT" || role === "PRINCIPAL" || role === "SUPER_ADMIN";

    const active = snapshot.docs
      .map((d) => ({ id: d.id, ...d.data() } as Notice))
      .filter((n) => {
        const expMs = n.expiryDate?.toDate?.()?.getTime?.();
        if (expMs !== undefined && expMs < now) return false;
        if (isStaffOverseer || !role) return true;
        const roleMatch =
          !n.targetRoles ||
          n.targetRoles.length === 0 ||
          n.targetRoles.includes("ALL" as Notice["targetRoles"][number]) ||
          n.targetRoles.includes(role as Notice["targetRoles"][number]);
        if (!roleMatch) return false;
        if (classIds !== undefined && n.targetClasses && n.targetClasses.length > 0) {
          return n.targetClasses.some((cid) => classIds.includes(cid));
        }
        return true;
      });

    active.sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      const tA = a.publishedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const tB = b.publishedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return tB - tA;
    });

    return active;
  }
};
