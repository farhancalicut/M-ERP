"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase/auth";
import { useAuthStore } from "@/stores/authStore";
import { userService } from "@/features/auth/services/userService";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { madrassaService } from "@/features/super-admin/services/madrassaService";

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${label}`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const { setUser, clearUser, isInitialized } = useAuthStore();

  useEffect(() => {
    let authSettled = false;

    const safetyTimer = setTimeout(() => {
      if (!authSettled && !useAuthStore.getState().isInitialized) {
        console.warn("Auth initialization timed out; falling back to unauthenticated state.");
        clearUser();
        setLoading(false);
      }
    }, 10000);

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      authSettled = true;
      clearTimeout(safetyTimer);

      if (firebaseUser) {
        const cachedState = useAuthStore.getState();
        const cachedUser = cachedState.userData;
        const hasCachedUser = Boolean(cachedUser && cachedUser.uid === firebaseUser.uid);
        if (hasCachedUser) {
          setUser(firebaseUser, cachedUser, cachedState.currentAcademicYear, cachedState.madrassa);
          setLoading(false);
        }

        try {
          let fetchedUser = await withTimeout(
            userService.getCurrentUser(firebaseUser.uid),
            15000,
            "user profile"
          );

          // Avoid clearing brand-new accounts while first-login Firestore docs are being written
          if (!fetchedUser && firebaseUser.metadata?.creationTime) {
            const createdMs = Date.parse(firebaseUser.metadata.creationTime);
            if (!Number.isNaN(createdMs) && Date.now() - createdMs < 15000) {
              await new Promise((r) => setTimeout(r, 900));
              fetchedUser = await withTimeout(
                userService.getCurrentUser(firebaseUser.uid),
                15000,
                "user profile retry"
              );
            }
          }

          const latestUserData = useAuthStore.getState().userData;
          if (!fetchedUser && latestUserData && latestUserData.uid === firebaseUser.uid) {
            setLoading(false);
            return;
          }

          if (fetchedUser) {
            // Validate status
            const blockedStatuses = ['LOCKED', 'INACTIVE', 'ARCHIVED', 'DELETED'];
            if (blockedStatuses.includes(fetchedUser.status || '')) {
              await signOut(auth);
              clearUser();
            } else {
              let currentYearSettings = null;
              let madrassa = null;
              if (fetchedUser.role !== 'SUPER_ADMIN') {
                // Fetch academic year settings and madrassa data IN PARALLEL
                [currentYearSettings, madrassa] = await withTimeout(
                  Promise.all([
                    academicYearService.getCurrentAcademicYearSettings(fetchedUser.madrassaId),
                    madrassaService.getMadrassaById(fetchedUser.madrassaId),
                  ]),
                  15000,
                  "tenant settings"
                );

                // Layer 3 Security: Block suspended or locked tenants
                if (
                  madrassa?.status === 'SUSPENDED' ||
                  madrassa?.subscriptionStatus === 'LOCKED' ||
                  fetchedUser.subscriptionStatus === 'LOCKED'
                ) {
                  await signOut(auth);
                  clearUser();
                  setLoading(false);
                  return;
                }
              }
              setUser(firebaseUser, fetchedUser, currentYearSettings ? { id: (currentYearSettings as any).id, name: (currentYearSettings as any).name } : null, madrassa);
            }
          } else if (!hasCachedUser) {
            clearUser();
          }
        } catch (error) {
          console.error("Error fetching user data:", error);
          if (!hasCachedUser) {
            clearUser();
          }
        }
      } else {
        clearUser();
      }
      setLoading(false);
    });

    return () => {
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [setUser, clearUser]);

  if (loading && !isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return <>{children}</>;
}
