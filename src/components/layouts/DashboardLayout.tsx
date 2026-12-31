"use client";

import dynamic from "next/dynamic";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { differenceInDays } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { usePathname } from "next/navigation";
import { ShieldAlert, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { toValidDate } from "@/utils/date";

// Dynamically load ProfileModal and StartupPopupsManager on-demand
const ProfileModal = dynamic(
  () => import("@/features/settings/components/ProfileModal").then((m) => m.ProfileModal)
);
const StartupPopupsManager = dynamic(
  () => import("@/features/notifications/components/StartupPopupsManager").then((m) => m.StartupPopupsManager),
  { ssr: false }
);

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userData, madrassa } = useAuthStore();
  const { isSidebarOpen, setSidebarOpen } = useUIStore();
  const pathname = usePathname();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const isLocked = userData?.subscriptionStatus === "LOCKED";
  const isAllowedWhenLocked = pathname?.startsWith("/principal/profile") || pathname?.startsWith("/settings/subscription");

  // Determine Grace Period / Warnings
  let daysRemaining = null;
  let isGracePeriod = false;
  const expiryDate = toValidDate(madrassa?.subscriptionExpiry);
  if (expiryDate) {
    daysRemaining = differenceInDays(expiryDate, new Date());
    isGracePeriod = daysRemaining < 0 && daysRemaining >= -7;
  }

  // Check student limit — only re-runs when the plan or student count changes,
  // not on every route change. Result is cached in component state.
  const [studentLimitWarning, setStudentLimitWarning] = useState<string | null>(null);
  const checkedPlanRef = useRef<string | null>(null);

  useEffect(() => {
    const planId = madrassa?.subscriptionPlan;
    const count = madrassa?.studentCount;
    // Skip if already checked this exact plan (avoid re-fetch on every navigation)
    if (!planId || count === undefined || checkedPlanRef.current === planId) return;

    async function checkPlan() {
      try {
        const planRef = doc(db, "subscriptionPlans", planId!);
        const planSnap = await getDoc(planRef);
        checkedPlanRef.current = planId!;
        if (planSnap.exists()) {
          const plan = planSnap.data();
          if (plan.studentLimit !== 'Unlimited') {
            const limit = plan.studentLimit as number;
            const current = count!;
            if (current >= limit) {
              setStudentLimitWarning(`Student limit reached (${current}/${limit}). No new students can be added.`);
            } else if (current >= limit * 0.9) {
              setStudentLimitWarning(`Approaching student limit (${current}/${limit}). Consider upgrading your plan.`);
            }
          }
        }
      } catch (e) {
        console.error("Failed to check plan limit", e);
      }
    }
    checkPlan();
  }, [madrassa?.subscriptionPlan, madrassa?.studentCount]);

  useEffect(() => {
    // Automatically close the sidebar when the route changes (useful for mobile overlay)
    setSidebarOpen(false);
  }, [pathname, setSidebarOpen]);

  return (
    <div className="fixed inset-0 flex bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <div className="hidden md:block h-full w-[280px] shrink-0">
        <Sidebar />
      </div>

      {/* Mobile Sidebar */}
      {isSidebarOpen && (
        <Sheet open={isSidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" hideCloseButton className="p-0 w-[280px] sm:w-[320px] max-w-[85vw] border-r border-border bg-card">
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </SheetContent>
        </Sheet>
      )}

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <Header />

        {/* Subscription & Warning Banners */}
        {!isLocked && madrassa && daysRemaining !== null && (
          <>
            {isGracePeriod && (
              <div className="bg-amber-500 text-white dark:bg-amber-600 px-4 py-2 text-center text-xs md:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>
                  Subscription expired {Math.abs(daysRemaining)} days ago (7-day grace period). System in <strong>Read-Only Mode</strong>. Please renew.
                </span>
              </div>
            )}
            {!isGracePeriod && daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 14 && (
              <div className="bg-amber-500 text-white dark:bg-amber-600 px-4 py-2 text-center text-xs md:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Subscription expires in {daysRemaining} days. Please renew soon to avoid service interruption.
                </span>
              </div>
            )}
            {studentLimitWarning && !isGracePeriod && (
              <div className="bg-amber-500 text-white dark:bg-amber-600 px-4 py-2 text-center text-xs md:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{studentLimitWarning}</span>
              </div>
            )}
          </>
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {isLocked && !isAllowedWhenLocked ? (
            <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center space-y-4 p-6 bg-card border border-border rounded-2xl shadow-sm">
              <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-950/40 flex items-center justify-center text-red-600">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-red-600">System Access Locked</h2>
              <p className="text-sm text-muted-foreground">
                Your institution&apos;s subscription is currently locked. You can only access your profile and subscription settings.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                {userData?.role === "PRINCIPAL" ? (
                  <Button asChild variant="outline" className="rounded-xl">
                    <Link href="/principal/profile">My Profile</Link>
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => setIsProfileModalOpen(true)} className="rounded-xl">
                    My Profile
                  </Button>
                )}
                {['MANAGEMENT', 'SUPER_ADMIN'].includes(userData?.role || "") && (
                  <Button asChild className="bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold rounded-xl">
                    <Link href="/settings/subscription">Manage Subscription</Link>
                  </Button>
                )}
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      {isProfileModalOpen && (
        <ProfileModal open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen} />
      )}
      <StartupPopupsManager />
    </div>
  );
}
