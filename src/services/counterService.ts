import { doc, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";

export const counterService = {
  /**
   * Generates a sequential ID using a Firestore transaction.
   * Format: {PREFIX}{YEAR}{4-digit-sequence}
   * Example: STU20260001
   */
  generateNextId: async (madrassaId: string, prefix: string): Promise<string> => {
    const ids = await counterService.reserveNextIds(madrassaId, prefix, 1);
    return ids[0]!;
  },

  /**
   * Reserves `count` sequential IDs in a single Firestore transaction.
   * Used by bulk student admission to avoid N individual transactions.
   */
  reserveNextIds: async (
    madrassaId: string,
    prefix: string,
    count: number
  ): Promise<string[]> => {
    if (count <= 0) return [];
    const year = new Date().getFullYear();
    const counterId = `${madrassaId}_${prefix}_${year}`;
    const counterRef = doc(db, "counters", counterId);

    const startSeq = await runTransaction(db, async (transaction) => {
      const counterDoc = await transaction.get(counterRef);
      const currentSeq = counterDoc.exists() ? Number(counterDoc.data().seq || 0) : 0;
      const newSeq = currentSeq + count;

      if (counterDoc.exists()) {
        transaction.update(counterRef, { seq: newSeq, madrassaId });
      } else {
        transaction.set(counterRef, { seq: newSeq, madrassaId });
      }

      return currentSeq + 1;
    });

    return Array.from({ length: count }, (_, idx) => {
      const paddedSeq = (startSeq + idx).toString().padStart(4, "0");
      return `${prefix}${year}${paddedSeq}`;
    });
  },
};
