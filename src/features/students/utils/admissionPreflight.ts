import { doc, getDoc, getDocFromServer } from "firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { db } from "@/lib/firebase/firestore";
import { Madrassa, User } from "@/types/schema";

function isOfflineOrUnavailable(err: unknown): boolean {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return (
    code === "unavailable" ||
    code === "failed-precondition" ||
    msg.includes("offline") ||
    msg.includes("network")
  );
}

/**
 * Ensures Firebase Auth has finished hydrating from IndexedDB (critical on
 * iOS PWA resume), refreshes the ID token, verifies active staff permissions,
 * and confirms the institution's subscription is active on the server.
 */
export async function verifyAdmissionWriteAccess(
  madrassaId: string
): Promise<Madrassa> {
  // Wait for Firebase Auth persistence (IndexedDB) before reading currentUser
  await auth.authStateReady();

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error(
      "Your login session has expired on this device. Please log out and sign in again."
    );
  }

  try {
    await currentUser.getIdToken(true);
  } catch {
    throw new Error(
      "Unable to verify your login session. Please log out and sign in again."
    );
  }

  const readLiveOrOffline = async (path: [string, string], stage: string) => {
    const ref = doc(db, path[0], path[1]);
    try {
      return await getDocFromServer(ref);
    } catch (err) {
      if (isOfflineOrUnavailable(err)) {
        return await getDoc(ref);
      }
      const msg = err instanceof Error ? err.message : String(err || "");
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      const tagged = new Error(`[${stage}] ${msg}`) as Error & { code?: string };
      if (code) tagged.code = code;
      throw tagged;
    }
  };

  const [userSnap, madrassaSnap] = await Promise.all([
    readLiveOrOffline(["users", currentUser.uid], "verify_user_doc"),
    readLiveOrOffline(["madrassas", madrassaId], "verify_madrassa_doc"),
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
