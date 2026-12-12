import { doc, getDoc, getDocFromServer } from "firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { db } from "@/lib/firebase/firestore";
import { Madrassa, User } from "@/types/schema";

/**
 * Ensures the live Firebase Auth token is valid, the current staff user is
 * active with MANAGEMENT or PRINCIPAL role for this madrassa, and the
 * institution's subscription is active (not expired, locked, or suspended).
 *
 * Returns the verified Madrassa document to avoid extra duplicate reads.
 */
export async function verifyAdmissionWriteAccess(
  madrassaId: string
): Promise<Madrassa> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(
      "Your login session has expired. Please log out and sign in again."
    );
  }

  try {
    await currentUser.getIdToken();
  } catch {
    throw new Error(
      "Unable to verify your login session. Please log out and sign in again."
    );
  }

  const [userSnap, madrassaSnap] = await Promise.all([
    getDocFromServer(doc(db, "users", currentUser.uid)).catch(() =>
      getDoc(doc(db, "users", currentUser.uid))
    ),
    getDocFromServer(doc(db, "madrassas", madrassaId)).catch(() =>
      getDoc(doc(db, "madrassas", madrassaId))
    ),
  ]);

  if (!userSnap.exists()) {
    throw new Error(
      "Your staff account profile was not found. Please contact your institution administrator."
    );
  }

  const userProfile = userSnap.data() as User;
  const userIsActive =
    userProfile.status === "ACTIVE" || userProfile.isActive === true;
  if (!userIsActive) {
    throw new Error(
      "Your staff account is currently inactive. Please contact your institution administrator."
    );
  }

  if (
    userProfile.role !== "MANAGEMENT" &&
    userProfile.role !== "PRINCIPAL"
  ) {
    throw new Error(
      `Your account role (${userProfile.role}) does not have permission to admit students. Only Management and Principal can add students.`
    );
  }

  if (userProfile.madrassaId !== madrassaId) {
    throw new Error(
      "Institution session mismatch. Please log out and sign in again."
    );
  }

  if (
    userProfile.subscriptionStatus === "LOCKED" ||
    userProfile.subscriptionStatus === "EXPIRED"
  ) {
    throw new Error(
      "Your institution subscription is locked or expired. Please contact Super Admin to restore write access."
    );
  }

  if (!madrassaSnap.exists()) {
    throw new Error("Institution record not found.");
  }

  const madrassa = { id: madrassaSnap.id, ...madrassaSnap.data() } as Madrassa;

  if (
    madrassa.status === "SUSPENDED" ||
    madrassa.subscriptionStatus === "LOCKED"
  ) {
    throw new Error(
      "Your institution account is currently locked or suspended. Please contact Super Admin to restore access."
    );
  }

  if (madrassa.subscriptionExpiry?.toDate) {
    const expiryDate = madrassa.subscriptionExpiry.toDate();
    if (expiryDate.getTime() < Date.now()) {
      const formatted = expiryDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      throw new Error(
        `Your institution's subscription expired on ${formatted} (read-only grace period). Please contact Super Admin to renew before adding students.`
      );
    }
  }

  return madrassa;
}
