"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { authService } from "@/features/auth/services/authService";
import { Button } from "@/components/ui/button";
import { getRoleRedirect } from "../utils/roleRedirect";

export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, userData, isInitialized, clearUser } = useAuthStore();
  const router = useRouter();
  const [stalled, setStalled] = useState(false);

  useEffect(() => {
    setStalled(false);

    if (isInitialized && user && userData) {
      const target = getRoleRedirect(userData.role);
      if (target === "/login") {
        // Prevent infinite redirect loop if role is missing or unrecognized
        void authService.logout().catch(() => {});
        clearUser();
        return;
      }

      router.replace(target);

      // Fallback hard navigation if Next.js soft navigation stalls (common on slow dev/mobile networks)
      const fallbackTimer = setTimeout(() => {
        if (typeof window !== "undefined" && window.location.pathname === "/login") {
          window.location.replace(target);
        }
      }, 4000);

      return () => clearTimeout(fallbackTimer);
    }

    if (isInitialized && user && !userData) {
      const stallTimer = setTimeout(() => {
        setStalled(true);
      }, 8000);
      return () => clearTimeout(stallTimer);
    }
  }, [user, userData, isInitialized, router, clearUser]);

  if (!isInitialized) {
    return <LoadingScreen />;
  }

  if (user) {
    if (stalled && !userData) {
      return (
        <div className="fixed inset-0 bg-background flex flex-col items-center justify-center p-6 text-center z-50 space-y-4">
          <div className="space-y-1.5 max-w-sm">
            <h2 className="text-lg font-bold text-foreground">Unable to load your account</h2>
            <p className="text-xs text-muted-foreground">
              The connection is taking longer than expected. Please retry or sign out and log in again.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              Retry
            </Button>
            <Button
              type="button"
              onClick={async () => {
                await authService.logout().catch(() => {});
                clearUser();
                window.location.replace("/login");
              }}
            >
              Sign Out
            </Button>
          </div>
        </div>
      );
    }
    return <LoadingScreen />;
  }

  return <>{children}</>;
}
