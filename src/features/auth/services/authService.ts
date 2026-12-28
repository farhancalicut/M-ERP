import {
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  deleteUser as deleteFirebaseUser
} from "firebase/auth";
import { doc, getDoc, setDoc, deleteDoc, updateDoc, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { db } from "@/lib/firebase/firestore";
import { PendingUser, User } from "@/types/schema";
import { verifyPassword } from "../utils/crypto";
import { LoginPayload, FirstLoginPayload } from "../types/auth";
import { getDefaultPermissions } from "../utils/permissions";
import { AppError } from "@/lib/errors/AppError";

function clearStartupPopupFlags() {
  if (typeof window === "undefined") return;
  try {
    Object.keys(sessionStorage).forEach((key) => {
      if (key.startsWith("hikma_startup_")) {
        sessionStorage.removeItem(key);
      }
    });
  } catch {
    // ignore storage errors
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new AppError(timeoutMessage));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function createLoginError(code?: string, fallbackMessage?: string): AppError {
  const errCode = (code || "").trim();
  let message = fallbackMessage || "Unable to sign in right now. Please try again.";

  switch (errCode) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/wrong-password":
    case "auth/user-not-found":
      message =
        "Incorrect email, User ID, or password. If your phone autofilled the boxes, clear them and type manually.";
      break;
    case "auth/invalid-email":
      message = "Please enter a valid email address or User ID.";
      break;
    case "auth/user-disabled":
      message = "This account has been disabled. Please contact your madrassa administrator.";
      break;
    case "auth/too-many-requests":
      message =
        "Too many failed attempts. Please wait 15–30 minutes and try again, or use Forgot password.";
      break;
    case "auth/network-request-failed":
      message =
        "Network error while signing in. Please check your internet connection, Data Saver, VPN, or Private DNS and try again.";
      break;
    case "auth/web-storage-unsupported":
      message =
        "App storage is blocked on this device. Please allow cookies/storage or open Hikma ERP in Chrome.";
      break;
    case "auth/operation-not-allowed":
      message = "Email/password sign-in is currently unavailable. Please contact support.";
      break;
    case "unavailable":
      message =
        "Cannot reach the server right now. Check your internet connection or tap 'Reset App Cache' below.";
      break;
    case "permission-denied":
      message =
        "Could not verify your account status right now. Please try again or contact your administrator.";
      break;
    default:
      break;
  }

  const appErr = new AppError(message);
  if (errCode) {
    (appErr as AppError & { refCode?: string }).refCode = errCode;
  }
  return appErr;
}

export const authService = {
  async login({ email, password }: { email?: string; password?: string }) {
    const cleanEmail = email?.trim() || "";
    if (!cleanEmail || !password) throw new AppError("Email and password are required");

    try {
      const userCred = await withTimeout(
        signInWithEmailAndPassword(auth, cleanEmail, password),
        20000,
        "Sign-in is taking too long. Please check your internet connection and try again."
      );
      clearStartupPopupFlags();

      // Self-heal missing userId in background so slow Firestore cache never blocks login
      const userDocRef = doc(db, "users", userCred.user.uid);
      void getDoc(userDocRef)
        .then((userSnap) => {
          if (userSnap.exists()) {
            const data = userSnap.data();
            if (!data.userId && (data.role === 'ALUMNI' || data.role === 'TEACHER' || data.role === 'PARENT')) {
              return updateDoc(userDocRef, { userId: data.pendingUserId || cleanEmail.toLowerCase() });
            }
          }
          return undefined;
        })
        .catch((e) => {
          console.error("Failed to self-heal userId:", e);
        });

      return userCred;
    } catch (error: any) {
      if (error instanceof AppError) {
        throw error;
      }

      const authCode = typeof error?.code === "string" ? error.code : "";
      const isCredentialMiss =
        authCode === 'auth/user-not-found' ||
        authCode === 'auth/invalid-credential' ||
        authCode === 'auth/invalid-login-credentials' ||
        authCode === 'auth/invalid-email';

      if (isCredentialMiss) {
        // Check if they are a pending user awaiting first-time activation
        let pendingSnap;
        try {
          const pendingRef = doc(db, "pendingUsers", cleanEmail.toLowerCase());
          pendingSnap = await withTimeout(
            getDoc(pendingRef),
            15000,
            "Unable to verify account right now. Please check your internet connection or tap 'Reset App Cache' below."
          );
        } catch (pendingErr: any) {
          if (pendingErr instanceof AppError) {
            throw pendingErr;
          }
          const pendingCode = typeof pendingErr?.code === "string" ? pendingErr.code : "";
          throw createLoginError(pendingCode || authCode);
        }

        if (pendingSnap.exists()) {
          const pendingData = pendingSnap.data() as PendingUser;
          let isValid = false;

          // Verify their temporary password
          if (pendingData.passwordHash && pendingData.salt) {
            isValid = await verifyPassword(
              password,
              pendingData.passwordHash,
              pendingData.salt,
              pendingData.iterations!
            );
          } else if ((pendingData as any).tempPassword) {
            isValid = (pendingData as any).tempPassword === password;
          }

          if (isValid) {
            // They need to activate their account by setting a new password (or completing parent onboarding wizard)
            const activationError: any = new Error("Activation Required");
            activationError.code = 'auth/requires-new-password';
            activationError.email = cleanEmail.toLowerCase();
            activationError.temporaryPassword = password;
            activationError.pendingUser = pendingData;
            throw activationError;
          }
        }
      }

      throw createLoginError(authCode);
    }
  },

  async logout() {
    clearStartupPopupFlags();
    return await signOut(auth);
  },

  async firstLogin({ email, personalEmail, temporaryPassword, newPassword }: { email: string; personalEmail?: string; temporaryPassword?: string; newPassword?: string }) {
    if (!email || !temporaryPassword || !newPassword) {
      throw new AppError("All fields are required");
    }

    // 1. Verify pending user
    const pendingRef = doc(db, "pendingUsers", email.toLowerCase());
    const pendingSnap = await getDoc(pendingRef);

    if (!pendingSnap.exists()) {
      throw new AppError("Pending user not found or already activated");
    }

    const pendingData = pendingSnap.data() as PendingUser;

    let isValid = false;

    // Support both hashed and legacy plaintext temporary passwords
    if (pendingData.passwordHash && pendingData.salt) {
      isValid = await verifyPassword(
        temporaryPassword,
        pendingData.passwordHash,
        pendingData.salt,
        pendingData.iterations!
      );
    } else if ((pendingData as any).tempPassword) {
      isValid = (pendingData as any).tempPassword === temporaryPassword;
    }

    if (!isValid) {
      throw new AppError("Invalid temporary password");
    }

    // 2. Create Firebase Auth account
    const firebaseEmail = personalEmail || pendingData.email || email;
    const userCredential = await createUserWithEmailAndPassword(auth, firebaseEmail, newPassword);
    const firebaseUser = userCredential.user;

    try {
      // 3. Create users/{uid}
      const pendingRecord = pendingData as PendingUser & { firstName?: string; lastName?: string };
      const resolvedDisplayName =
        pendingRecord.name?.trim() ||
        `${pendingRecord.firstName || ""} ${pendingRecord.lastName || ""}`.trim() ||
        firebaseEmail.split("@")[0] ||
        "User";

      const newUser: User = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        displayName: resolvedDisplayName,
        madrassaId: pendingData.madrassaId,
        email: firebaseEmail,
        role: pendingData.role,
        subscriptionStatus: 'ACTIVE',
        permissions: getDefaultPermissions(pendingData.role),
        status: 'ACTIVE',
        isActive: true,
        createdBy: pendingData.createdBy || 'SYSTEM',
        updatedBy: firebaseUser.uid,
        createdAt: serverTimestamp() as unknown as Timestamp,
        updatedAt: serverTimestamp() as unknown as Timestamp,
        contactNumber: pendingData.contactNumber || pendingData.mobile || "",
        qualification: pendingData.qualification || "",
        specialization: pendingData.specialization || "",
        joiningDate: pendingData.joiningDate || undefined,
        address: pendingData.address || "",
        bloodGroup: pendingData.bloodGroup || "",
        identityMarks: pendingData.identityMarks || "",
        ...(pendingData.role === "MANAGEMENT" ? { needsWelcomeCongrats: true } : {}),
      };

      // Remove any keys that are still undefined just in case
      Object.keys(newUser).forEach(key => {
        if ((newUser as any)[key] === undefined) {
          delete (newUser as any)[key];
        }
      });

      try {
        await setDoc(doc(db, "users", firebaseUser.uid), {
          ...newUser,
          userId: pendingData.userId || pendingData.email || email.toLowerCase(),
          pendingUserId: email.toLowerCase(),
          domainId: pendingData.id || ""
        });

        // Link the newly created auth uid and confirmed email back to the domain document
        if (pendingData.id) {
          if (pendingData.role === "PARENT") {
            try {
              await updateDoc(doc(db, "parents", pendingData.id), {
                userId: firebaseUser.uid,
                email: firebaseEmail.trim().toLowerCase(),
                profileCompleted: true,
                updatedAt: serverTimestamp(),
                updatedBy: firebaseUser.uid,
              });
            } catch (e) { console.error("Failed to link parent domain doc", e); }
          } else if (pendingData.role === "ALUMNI") {
            try {
              await updateDoc(doc(db, "alumni", pendingData.id), { userId: firebaseUser.uid, email: firebaseEmail });
            } catch (e) { console.error("Failed to link alumni domain doc", e); }
          }
        }
      } catch (err) {
        console.error("Failed at setDoc(users):", err);
        throw err;
      }

      // 4. Delete pendingUsers document
      try {
        await deleteDoc(pendingRef);
      } catch (err) {
        console.error("Failed at deleteDoc(pendingUsers):", err);
        throw err;
      }

      // 4.2 Update tenant dashboard staff/alumni counter upon activation
      if (pendingData.madrassaId) {
        const activatedRole = pendingData.role;
        if (activatedRole === "PRINCIPAL" || activatedRole === "TEACHER") {
          import("@/features/reports/services/dashboardService")
            .then(({ dashboardService }) =>
              dashboardService.updateStatCounter(pendingData.madrassaId, "totalTeachers", 1)
            )
            .catch(() => {});
        } else if (activatedRole === "ALUMNI") {
          import("@/features/reports/services/dashboardService")
            .then(({ dashboardService }) =>
              dashboardService.updateStatCounter(pendingData.madrassaId, "totalAlumni", 1)
            )
            .catch(() => {});
        }
      }

      // 4.5 If a baseSalary was provided during staff creation, configure the salary structure now
      if (pendingData.baseSalary !== undefined) {
        try {
          const { salaryService } = await import("@/features/finance/services/salaryService");
          await salaryService.updateSalaryStructure(pendingData.madrassaId, firebaseUser.uid, {
            baseSalary: pendingData.baseSalary,
            defaultAllowances: [],
            defaultDeductions: [],
            netSalary: pendingData.baseSalary
          });
        } catch (err) {
          console.error("Failed to setup initial salary structure:", err);
          // Non-fatal, so we don't throw
        }
      }

      // 5. Fetch madrassa + current academic year and update authStore immediately
      const { useAuthStore } = await import("@/stores/authStore");
      let fetchedMadrassa = null;
      let currentYearSettings: { id: string; name: string } | null = null;
      if (newUser.role !== "SUPER_ADMIN" && pendingData.madrassaId) {
        try {
          const [{ madrassaService }, { academicYearService }] = await Promise.all([
            import("@/features/super-admin/services/madrassaService"),
            import("@/features/academic/services/academicYearService"),
          ]);
          const [mRes, yRes] = await Promise.all([
            madrassaService.getMadrassaById(pendingData.madrassaId).catch(() => null),
            academicYearService.getCurrentAcademicYearSettings(pendingData.madrassaId).catch(() => null),
          ]);
          fetchedMadrassa = mRes;
          if (yRes && (yRes as { id?: string; name?: string }).id) {
            currentYearSettings = {
              id: (yRes as { id: string }).id,
              name: (yRes as { name?: string }).name || "",
            };
          }
        } catch {
          // Non-fatal
        }
      }
      useAuthStore.getState().setUser(firebaseUser, newUser, currentYearSettings, fetchedMadrassa);

      return firebaseUser;
    } catch (error: any) {
      console.error("Activation Error:", error);
      // Rollback: Delete the created Auth user if Firestore fails
      if (auth.currentUser?.uid === firebaseUser.uid) {
        await deleteFirebaseUser(auth.currentUser).catch(console.error);
      }

      // Attempt to clean up the users document in case the failure was on pending user deletion
      await deleteDoc(doc(db, "users", firebaseUser.uid)).catch(console.error);

      throw new AppError("Failed to complete activation. Please try again.");
    }
  },

  async completeParentOnboardingAndActivate(payload: {
    pendingDocId: string;
    temporaryPassword: string;
    personalEmail: string;
    newPassword: string;
    fatherName: string;
    motherName: string;
    address: string;
    childrenDetails: {
      studentId: string;
      gender: "MALE" | "FEMALE";
      dob: Date;
      bloodGroup?: string | undefined;
      medicalNotes?: string | undefined;
    }[];
  }) {
    const {
      pendingDocId,
      temporaryPassword,
      personalEmail,
      newPassword,
      fatherName,
      motherName,
      address,
      childrenDetails,
    } = payload;

    const pendingRef = doc(db, "pendingUsers", pendingDocId.trim().toLowerCase());
    const pendingSnap = await getDoc(pendingRef);
    if (!pendingSnap.exists()) {
      throw new AppError("Pending parent account not found or already activated.");
    }

    const pendingData = pendingSnap.data() as PendingUser;
    let isValid = false;
    if (pendingData.passwordHash && pendingData.salt) {
      isValid = await verifyPassword(
        temporaryPassword,
        pendingData.passwordHash,
        pendingData.salt,
        pendingData.iterations || 100000
      );
    } else if ((pendingData as unknown as { tempPassword?: string }).tempPassword) {
      isValid = (pendingData as unknown as { tempPassword?: string }).tempPassword === temporaryPassword;
    }

    if (!isValid) {
      throw new AppError("Temporary credentials expired or invalid. Please log in again.");
    }

    const cleanEmail = personalEmail.trim().toLowerCase();
    let userCredential;
    try {
      userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, newPassword);
    } catch (authErr: unknown) {
      const code = (authErr as { code?: string })?.code;
      if (code === "auth/email-already-in-use") {
        throw new AppError("This email address is already registered. Please use another email.");
      }
      if (code === "auth/invalid-email") {
        throw new AppError("Please enter a valid email address.");
      }
      if (code === "auth/weak-password") {
        throw new AppError("Password is too weak. Please use at least 6 characters.");
      }
      throw new AppError("Could not create permanent login account. Please check your email and password.");
    }

    const firebaseUser = userCredential.user;
    const parentId = pendingData.id || "";
    const displayName = `${fatherName.trim()} & ${motherName.trim()}`;

    try {
      const newUser: User = {
        id: firebaseUser.uid,
        uid: firebaseUser.uid,
        displayName,
        madrassaId: pendingData.madrassaId,
        email: cleanEmail,
        role: "PARENT",
        subscriptionStatus: "ACTIVE",
        permissions: getDefaultPermissions("PARENT"),
        status: "ACTIVE",
        isActive: true,
        userId: pendingData.userId || pendingDocId,
        contactNumber: pendingData.mobile || "",
        address: address.trim(),
        domainId: parentId,
        createdBy: pendingData.createdBy || "SYSTEM",
        updatedBy: firebaseUser.uid,
        createdAt: serverTimestamp() as unknown as Timestamp,
        updatedAt: serverTimestamp() as unknown as Timestamp,
      };

      // 1. Create users/{uid} so userDoc() resolves with role PARENT and domainId
      await setDoc(doc(db, "users", firebaseUser.uid), {
        ...newUser,
        pendingUserId: pendingDocId.trim().toLowerCase(),
      });

      // 2. Link & complete parent record first (required so parents/{parentId}.userId == uid for student ownership rule)
      if (parentId) {
        await updateDoc(doc(db, "parents", parentId), {
          userId: firebaseUser.uid,
          email: cleanEmail,
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          address: address.trim(),
          profileCompleted: true,
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      }

      // 3. Complete linked student profiles & remove pendingUsers record atomically
      const batch = writeBatch(db);
      childrenDetails.forEach((child) => {
        batch.update(doc(db, "students", child.studentId), {
          gender: child.gender,
          dob: Timestamp.fromDate(child.dob),
          address: address.trim(),
          ...(child.bloodGroup ? { bloodGroup: child.bloodGroup.trim() } : {}),
          ...(child.medicalNotes ? { medicalNotes: child.medicalNotes.trim() } : {}),
          profileCompleted: true,
          updatedAt: serverTimestamp(),
          updatedBy: firebaseUser.uid,
        });
      });
      batch.delete(pendingRef);
      await batch.commit();

      // 4. Hydrate authStore cleanly
      const [{ useAuthStore }, { academicYearService }, { madrassaService }] = await Promise.all([
        import("@/stores/authStore"),
        import("@/features/academic/services/academicYearService"),
        import("@/features/super-admin/services/madrassaService"),
      ]);
      const [currentYearSettings, madrassa] = await Promise.all([
        academicYearService.getCurrentAcademicYearSettings(pendingData.madrassaId).catch(() => null),
        madrassaService.getMadrassaById(pendingData.madrassaId).catch(() => null),
      ]);
      useAuthStore.getState().setUser(
        firebaseUser,
        newUser,
        currentYearSettings
          ? { id: (currentYearSettings as { id: string }).id, name: (currentYearSettings as { name: string }).name }
          : null,
        madrassa
      );

      return firebaseUser;
    } catch (error) {
      console.error("Parent Onboarding Activation Error:", error);
      if (auth.currentUser?.uid === firebaseUser.uid) {
        await deleteFirebaseUser(auth.currentUser).catch(console.error);
      }
      await deleteDoc(doc(db, "users", firebaseUser.uid)).catch(console.error);
      throw new AppError("Failed to save profile and activate account. Please try again.");
    }
  }
};
