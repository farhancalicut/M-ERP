import { db } from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { collection, doc, setDoc, getDocs, getDoc, updateDoc, Timestamp, query, orderBy, where, runTransaction, writeBatch, getCountFromServer, limit } from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import { Madrassa, SubscriptionStatus, AuditLog, PaymentMethod, PlatformInvoice, PendingUser, User } from "@/types/schema";
import { hashPassword, generateTemporaryPassword } from "@/features/auth/utils/crypto";
import { uploadToCloudinary } from "@/lib/cloudinary";

import { PlatformSubscriptionPlan } from "@/types/schema";

export interface ManagerCredentialSummary {
  madrassaId: string;
  loginEmail: string;
  managerName: string;
  isPending: boolean;
  docId: string;
}

interface OnboardMadrassaData {
  name: string;
  board: string;
  addressLine1: string;
  city: string;
  state: string;
  pincode: string;
  contactNumber: string;
  email: string;
  subscriptionPlan: string;
  subscriptionExpiry: Date;
  managerName: string;
  managerEmail: string;
  managerMobile: string;
  paymentAmount?: number;
  paymentStatus?: "PAID" | "PENDING";
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paymentNotes?: string;
}

export const madrassaService = {
  async onboardMadrassa(data: OnboardMadrassaData, createdByUid: string) {
    try {
      const cleanManagerEmail = data.managerEmail.trim().toLowerCase();
      const pendingUserCheck = await getDoc(doc(db, "pendingUsers", cleanManagerEmail));
      if (pendingUserCheck.exists()) {
        throw new Error(`A pending account already exists for ${cleanManagerEmail}. Please use a different manager email address.`);
      }

      const result = await runTransaction(db, async (transaction) => {
        // 1. Generate new Madrassa ID
        const counterRef = doc(db, "counters", "madrassa-ids");
        const counterDoc = await transaction.get(counterRef);
        
        let newCount = 1;
        if (counterDoc.exists()) {
          newCount = (counterDoc.data().current || 0) + 1;
          transaction.update(counterRef, { current: newCount, updatedAt: Timestamp.now() });
        } else {
          transaction.set(counterRef, { current: newCount, createdAt: Timestamp.now() });
        }
        
        const madrassaCode = `MDR${newCount.toString().padStart(4, '0')}`;
        const nowTs = Timestamp.now();
        
        // 2. Create Madrassa Document
        const madrassaRef = doc(db, "madrassas", madrassaCode);
        const madrassaData: Madrassa = {
          name: data.name,
          code: madrassaCode,
          board: data.board,
          addressLine1: data.addressLine1,
          city: data.city,
          state: data.state,
          pincode: data.pincode,
          contactNumber: data.contactNumber,
          email: data.email,
          subscriptionPlan: data.subscriptionPlan,
          subscriptionStatus: "ACTIVE",
          subscriptionExpiry: Timestamp.fromDate(data.subscriptionExpiry),
          status: "ACTIVE",
          isSetupComplete: false,
          createdAt: nowTs,
          createdBy: createdByUid,
        };
        transaction.set(madrassaRef, madrassaData);
        
        // 3. Generate Temporary Credentials for Manager
        const tempPassword = generateTemporaryPassword(8);
        const { hash, salt, iterations } = await hashPassword(tempPassword);
        const pendingUserRef = doc(db, "pendingUsers", cleanManagerEmail);
        transaction.set(pendingUserRef, {
          email: cleanManagerEmail,
          passwordHash: hash,
          salt,
          iterations,
          role: "MANAGEMENT",
          madrassaId: madrassaCode,
          name: data.managerName.trim(),
          firstName: data.managerName.trim().split(" ")[0] || data.managerName.trim(),
          lastName: data.managerName.trim().split(" ").slice(1).join(" ") || "",
          contactNumber: data.managerMobile || data.contactNumber || "",
          mobile: data.managerMobile || data.contactNumber || "",
          createdAt: nowTs,
          createdBy: createdByUid,
          isUsed: false
        });

        // 4. Record Onboarding Payment in Finance (platformInvoices) if amount > 0
        const paymentAmount = Number(data.paymentAmount || 0);
        if (paymentAmount > 0) {
          const invoiceRef = doc(collection(db, "platformInvoices"));
          const paymentStatus = data.paymentStatus === "PENDING" ? "PENDING" : "PAID";
          const monthLabel = new Date().toLocaleString("en-US", { month: "short", year: "numeric" });
          const dueDate = paymentStatus === "PENDING"
            ? Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
            : nowTs;

          const invoiceDoc: Record<string, any> = {
            id: invoiceRef.id,
            invoiceNumber: `INV-${madrassaCode}-${Date.now().toString().slice(-4)}`,
            madrassaId: madrassaCode,
            madrassaName: data.name,
            madrassaCode,
            planName: data.subscriptionPlan,
            type: "ONBOARDING",
            amount: paymentAmount,
            billingPeriod: `Onboarding • ${monthLabel}`,
            dueDate,
            status: paymentStatus,
            createdAt: nowTs,
            createdBy: createdByUid,
          };

          if (paymentStatus === "PAID") {
            invoiceDoc.paidAt = nowTs;
            invoiceDoc.paymentMethod = data.paymentMethod || "CASH";
          }
          if (data.paymentReference?.trim()) {
            invoiceDoc.referenceNo = data.paymentReference.trim();
          }
          if (data.paymentNotes?.trim()) {
            invoiceDoc.notes = data.paymentNotes.trim();
          } else {
            invoiceDoc.notes = `Initial ${data.subscriptionPlan} plan onboarding payment`;
          }

          transaction.set(invoiceRef, invoiceDoc as PlatformInvoice);
        }

        return {
          madrassaCode,
          managerEmail: data.managerEmail,
          tempPassword
        };
      });
      
      return result;
    } catch (error) {
      console.error("Error onboarding madrassa:", error);
      throw error;
    }
  },

  async getAllMadrassas() {
    try {
      const q = query(collection(db, "madrassas"), orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Madrassa));
    } catch (error) {
      console.error("Error fetching madrassas:", error);
      throw error;
    }
  },

  async getMadrassaById(id: string) {
    try {
      const docRef = doc(db, "madrassas", id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() } as Madrassa;
      }
      return null;
    } catch (error) {
      console.error("Error fetching madrassa:", error);
      throw error;
    }
  },

  async updateMadrassa(id: string, data: Partial<Madrassa>) {
    try {
      const docRef = doc(db, "madrassas", id);
      await updateDoc(docRef, {
        ...data,
        updatedAt: Timestamp.now()
      });
    } catch (error) {
      console.error("Error updating madrassa:", error);
      throw error;
    }
  },

  async updateMadrassaStatus(id: string, status: import("@/types/schema").Status) {
    if (status === "SUSPENDED") {
      return this.suspendMadrassa(id);
    } else if (status === "ACTIVE") {
      return this.reactivateMadrassa(id);
    }
    try {
      const docRef = doc(db, "madrassas", id);
      await updateDoc(docRef, {
        status,
        updatedAt: Timestamp.now()
      });
    } catch (error) {
      console.error("Error updating madrassa status:", error);
      throw error;
    }
  },

  async suspendMadrassa(id: string) {
    try {
      const batch = writeBatch(db);
      
      // 1. Update Madrassa Document
      const madrassaRef = doc(db, "madrassas", id);
      batch.update(madrassaRef, {
        status: "SUSPENDED",
        subscriptionStatus: "LOCKED",
        updatedAt: Timestamp.now()
      });

      // 2. Cascade to all Users
      const usersRef = collection(db, "users");
      const usersQuery = query(usersRef, where("madrassaId", "==", id));
      const usersSnapshot = await getDocs(usersQuery);

      usersSnapshot.docs.forEach(userDoc => {
        batch.update(userDoc.ref, {
          subscriptionStatus: "LOCKED",
          updatedAt: Timestamp.now()
        });
      });

      await batch.commit();
    } catch (error) {
      console.error("Error suspending madrassa:", error);
      throw error;
    }
  },

  async reactivateMadrassa(id: string) {
    try {
      const batch = writeBatch(db);
      
      // 1. Update Madrassa Document
      const madrassaRef = doc(db, "madrassas", id);
      batch.update(madrassaRef, {
        status: "ACTIVE",
        subscriptionStatus: "ACTIVE",
        updatedAt: Timestamp.now()
      });

      // 2. Cascade to all Users
      const usersRef = collection(db, "users");
      const usersQuery = query(usersRef, where("madrassaId", "==", id));
      const usersSnapshot = await getDocs(usersQuery);

      usersSnapshot.docs.forEach(userDoc => {
        batch.update(userDoc.ref, {
          subscriptionStatus: "ACTIVE",
          updatedAt: Timestamp.now()
        });
      });

      await batch.commit();
    } catch (error) {
      console.error("Error reactivating madrassa:", error);
      throw error;
    }
  },

  async completeSetup(madrassaId: string, updatedBy: string) {
    try {
      const docRef = doc(db, "madrassas", madrassaId);
      await updateDoc(docRef, {
        isSetupComplete: true,
        updatedAt: Timestamp.now(),
        updatedBy
      });
    } catch (error) {
      console.error("Error completing setup:", error);
      throw error;
    }
  },

  async uploadLogo(madrassaId: string, file: File) {
    try {
      const url = await uploadToCloudinary(file);

      const docRef = doc(db, "madrassas", madrassaId);
      await updateDoc(docRef, {
        logoUrl: url,
        updatedAt: Timestamp.now()
      });

      return url;
    } catch (error) {
      console.error("Error uploading logo:", error);
      throw error;
    }
  },

  async getPlatformStats() {
    try {
      const madrassasRef = collection(db, "madrassas");
      
      const totalPromise = getCountFromServer(madrassasRef);
      const activePromise = getCountFromServer(query(madrassasRef, where("status", "==", "ACTIVE")));
      const suspendedPromise = getCountFromServer(query(madrassasRef, where("status", "==", "SUSPENDED")));
      
      // Grace period: subscriptionExpiry is in the past, but within last 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const now = new Date();
      
      const gracePeriodPromise = getCountFromServer(
        query(
          madrassasRef, 
          where("subscriptionExpiry", "<", Timestamp.fromDate(now)),
          where("subscriptionExpiry", ">=", Timestamp.fromDate(sevenDaysAgo))
        )
      );

      const [totalSnap, activeSnap, suspendedSnap, gracePeriodSnap] = await Promise.all([
        totalPromise, activePromise, suspendedPromise, gracePeriodPromise
      ]);

      return {
        totalMadrassas: totalSnap.data().count,
        active: activeSnap.data().count,
        gracePeriod: gracePeriodSnap.data().count,
        suspended: suspendedSnap.data().count,
      };
    } catch (error) {
      console.error("Error fetching platform stats:", error);
      throw error;
    }
  },

  async getExpiringMadrassas() {
    try {
      const madrassasRef = collection(db, "madrassas");
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      const now = new Date();

      const q = query(
        madrassasRef,
        where("subscriptionExpiry", ">", Timestamp.fromDate(now)),
        where("subscriptionExpiry", "<=", Timestamp.fromDate(nextWeek)),
        orderBy("subscriptionExpiry", "asc")
      );

      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Madrassa));
    } catch (error) {
      console.error("Error fetching expiring madrassas:", error);
      throw error;
    }
  },

  async getRecentActivity() {
    try {
      const auditLogsRef = collection(db, "auditLogs");
      const q = query(auditLogsRef, orderBy("createdAt", "desc"), limit(10));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditLog));
    } catch (error) {
      console.error("Error fetching recent activity:", error);
      throw error;
    }
  },

  async getSubscriptionPlans() {
    try {
      const plansRef = collection(db, "subscriptionPlans");
      const snapshot = await getDocs(plansRef);
      
      const plans = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PlatformSubscriptionPlan));
      
      // If no plans exist yet, return some defaults so the UI works until the Settings page is built
      if (plans.length === 0) {
        return [
          { id: "trial", name: "Trial", amount: 0, studentLimit: 50, isTrial: true, trialDays: 30 },
          { id: "basic", name: "Basic", amount: 1000, studentLimit: 150, isTrial: false },
          { id: "pro", name: "Pro", amount: 2500, studentLimit: 500, isTrial: false },
          { id: "enterprise", name: "Enterprise", amount: 5000, studentLimit: 'Unlimited', isTrial: false },
        ] as PlatformSubscriptionPlan[];
      }
      
      return plans;
    } catch (error) {
      console.error("Error fetching subscription plans:", error);
      throw error;
    }
  },

  async getManagementCredentialsMap(): Promise<Record<string, ManagerCredentialSummary>> {
    const [usersSnap, pendingSnap] = await Promise.all([
      getDocs(query(collection(db, "users"), where("role", "==", "MANAGEMENT"))),
      getDocs(query(collection(db, "pendingUsers"), where("role", "==", "MANAGEMENT"))),
    ]);

    const result: Record<string, ManagerCredentialSummary> = {};

    // First map pending accounts
    pendingSnap.docs.forEach((d) => {
      const p = d.data() as PendingUser;
      if (!p.madrassaId) return;
      result[p.madrassaId] = {
        madrassaId: p.madrassaId,
        loginEmail: p.email || p.userId || d.id,
        managerName:
          p.name ||
          `${(p as unknown as { firstName?: string }).firstName || ""} ${
            (p as unknown as { lastName?: string }).lastName || ""
          }`.trim() ||
          "Manager",
        isPending: true,
        docId: d.id,
      };
    });

    // Activated users take precedence if present
    usersSnap.docs.forEach((d) => {
      const u = { id: d.id, uid: d.id, ...d.data() } as User;
      if (!u.madrassaId) return;
      result[u.madrassaId] = {
        madrassaId: u.madrassaId,
        loginEmail: u.email || u.userId || "",
        managerName: u.displayName || "Manager",
        isPending: false,
        docId: d.id,
      };
    });

    return result;
  },

  async regeneratePendingManagerPassword(
    pendingDocId: string,
    updatedByUid: string
  ): Promise<string> {
    const tempPassword = generateTemporaryPassword(8);

    const { hash, salt, iterations } = await hashPassword(tempPassword);
    const docRef = doc(db, "pendingUsers", pendingDocId);
    await updateDoc(docRef, {
      passwordHash: hash,
      salt,
      iterations,
      updatedAt: Timestamp.now(),
      updatedBy: updatedByUid,
    });

    return tempPassword;
  },

  async sendManagerPasswordReset(email: string): Promise<void> {
    if (!email || !email.includes("@")) {
      throw new Error("A valid email address is required to send a reset email.");
    }
    await sendPasswordResetEmail(auth, email.trim());
  },

  async deleteMadrassaAccount(madrassaId: string): Promise<void> {
    const [pendingSnap, usersSnap] = await Promise.all([
      getDocs(query(collection(db, "pendingUsers"), where("madrassaId", "==", madrassaId))),
      getDocs(query(collection(db, "users"), where("madrassaId", "==", madrassaId))),
    ]);

    const refsToDelete = [
      ...pendingSnap.docs.map((d) => d.ref),
      ...usersSnap.docs.map((d) => d.ref),
      doc(db, "madrassas", madrassaId),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      refsToDelete.slice(i, i + 400).forEach((ref) => batch.delete(ref));
      await batch.commit();
    }
  }
};
