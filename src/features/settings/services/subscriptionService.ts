import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Madrassa } from "@/types/schema";

const BATCH_LIMIT = 450;

async function cascadeSubscriptionStatus(
  madrassaId: string,
  userId: string,
  subscriptionStatus: "ACTIVE" | "LOCKED"
): Promise<void> {
  const madrassaRef = doc(db, "madrassas", madrassaId);
  await updateDoc(madrassaRef, {
    subscriptionStatus,
    updatedAt: serverTimestamp(),
  });

  const usersSnap = await getDocs(
    query(collection(db, "users"), where("madrassaId", "==", madrassaId))
  );

  const refs = usersSnap.docs.map((d) => d.ref);
  if (userId && !usersSnap.docs.some((d) => d.id === userId)) {
    refs.push(doc(db, "users", userId));
  }

  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_LIMIT).forEach((ref) => {
      batch.update(ref, {
        subscriptionStatus,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }
}

export const subscriptionService = {
  async getSubscription(madrassaId: string): Promise<Pick<Madrassa, "subscriptionPlan"> | null> {
    const docRef = doc(db, "madrassas", madrassaId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return { subscriptionPlan: snap.data().subscriptionPlan };
    }
    return null;
  },

  async updateSubscription(madrassaId: string, plan: string): Promise<void> {
    const docRef = doc(db, "madrassas", madrassaId);
    await updateDoc(docRef, {
      subscriptionPlan: plan,
      updatedAt: serverTimestamp()
    });
  },

  async lockMadrassa(madrassaId: string, userId: string): Promise<void> {
    await cascadeSubscriptionStatus(madrassaId, userId, "LOCKED");
  },

  async unlockMadrassa(madrassaId: string, userId: string): Promise<void> {
    await cascadeSubscriptionStatus(madrassaId, userId, "ACTIVE");
  }
};
