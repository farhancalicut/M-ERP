import { db } from "@/lib/firebase/firestore";
import {
  collection,
  doc,
  setDoc,
  getDocs,
  query,
  where,
  updateDoc,
  Timestamp,
  serverTimestamp,
} from "firebase/firestore";
import { PaymentMethod, PlatformInvoice, PlatformInvoiceStatus } from "@/types/schema";

const COLLECTION = "platformInvoices";

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const cleaned = { ...obj };
  Object.keys(cleaned).forEach((key) => {
    if (cleaned[key] === undefined) {
      delete cleaned[key];
    }
  });
  return cleaned;
}

export const billingService = {
  async getAllInvoices(): Promise<PlatformInvoice[]> {
    try {
      const q = query(collection(db, COLLECTION));
      const snapshot = await getDocs(q);

      const invoices = snapshot.docs.map(
        (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as PlatformInvoice)
      );

      invoices.sort((a, b) => {
        const timeA = (a.createdAt as any)?.toMillis?.() || 0;
        const timeB = (b.createdAt as any)?.toMillis?.() || 0;
        return timeB - timeA;
      });

      return invoices;
    } catch (error) {
      console.error("Error fetching platform invoices:", error);
      throw error;
    }
  },

  async getInvoicesByMadrassa(madrassaId: string): Promise<PlatformInvoice[]> {
    try {
      const q = query(collection(db, COLLECTION), where("madrassaId", "==", madrassaId));
      const snapshot = await getDocs(q);

      const invoices = snapshot.docs.map(
        (docSnap) => ({ id: docSnap.id, ...docSnap.data() } as PlatformInvoice)
      );

      invoices.sort((a, b) => {
        const timeA = (a.createdAt as any)?.toMillis?.() || 0;
        const timeB = (b.createdAt as any)?.toMillis?.() || 0;
        return timeB - timeA;
      });

      return invoices;
    } catch (error) {
      console.error("Error fetching madrassa invoices:", error);
      throw error;
    }
  },

  async createInvoice(
    data: Omit<PlatformInvoice, "id" | "status" | "createdAt" | "createdBy">,
    createdByUid: string,
    initialStatus: PlatformInvoiceStatus = "PENDING"
  ): Promise<PlatformInvoice> {
    try {
      const docRef = doc(collection(db, COLLECTION));
      const nowTs = Timestamp.now();
      const invoicePayload: Record<string, any> = stripUndefined({
        ...data,
        id: docRef.id,
        status: initialStatus,
        createdAt: serverTimestamp(),
        createdBy: createdByUid,
      });

      if (initialStatus === "PAID") {
        invoicePayload.paidAt = data.paidAt || serverTimestamp();
      }

      await setDoc(docRef, invoicePayload);

      // Return client-friendly object with Timestamp so UI can render dates immediately
      return {
        ...data,
        id: docRef.id,
        status: initialStatus,
        createdAt: nowTs,
        createdBy: createdByUid,
        ...(initialStatus === "PAID" ? { paidAt: data.paidAt || nowTs } : {}),
      } as PlatformInvoice;
    } catch (error) {
      console.error("Error creating platform invoice:", error);
      throw error;
    }
  },

  async recordPayment(
    id: string,
    paymentDetails: {
      paymentMethod: PaymentMethod;
      referenceNo?: string;
      notes?: string;
      paidAt?: Timestamp;
    },
    updatedBy: string
  ): Promise<{ paidAt: Timestamp; paymentMethod: PaymentMethod; referenceNo?: string; notes?: string }> {
    try {
      const docRef = doc(db, COLLECTION, id);
      const paidAtTs = paymentDetails.paidAt || Timestamp.now();
      const updateData = stripUndefined({
        status: "PAID" as PlatformInvoiceStatus,
        paymentMethod: paymentDetails.paymentMethod,
        referenceNo: paymentDetails.referenceNo?.trim() || undefined,
        notes: paymentDetails.notes?.trim() || undefined,
        paidAt: paidAtTs,
        updatedAt: serverTimestamp(),
        updatedBy,
      });

      await updateDoc(docRef, updateData);
      return {
        paidAt: paidAtTs,
        paymentMethod: paymentDetails.paymentMethod,
        ...(paymentDetails.referenceNo?.trim() ? { referenceNo: paymentDetails.referenceNo.trim() } : {}),
        ...(paymentDetails.notes?.trim() ? { notes: paymentDetails.notes.trim() } : {}),
      };
    } catch (error) {
      console.error("Error recording platform payment:", error);
      throw error;
    }
  },

  async updateInvoiceStatus(id: string, status: PlatformInvoiceStatus, updatedBy: string) {
    try {
      const docRef = doc(db, COLLECTION, id);
      const updateData: any = {
        status,
        updatedAt: serverTimestamp(),
        updatedBy,
      };

      if (status === "PAID") {
        updateData.paidAt = serverTimestamp();
      }

      await updateDoc(docRef, updateData);
    } catch (error) {
      console.error("Error updating platform invoice status:", error);
      throw error;
    }
  },

  async deleteInvoice(id: string) {
    try {
      const docRef = doc(db, COLLECTION, id);
      await updateDoc(docRef, {
        status: "CANCELLED",
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error("Error cancelling platform invoice:", error);
      throw error;
    }
  },
};
