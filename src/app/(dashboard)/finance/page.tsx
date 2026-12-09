"use client";

import dynamic from "next/dynamic";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart2, GraduationCap, Receipt, Wallet, Users } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuthStore } from "@/stores/authStore";
import { useEffect, useState } from "react";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { Loader2 } from "lucide-react";
import { useLazyFeeGenerator } from "@/features/fees/hooks/useLazyFeeGenerator";

// Lazy-load heavy tab components — their JS only downloads when the tab is first viewed.
const FinanceSummaryTab = dynamic(() => import("@/features/finance/components/tabs/FinanceSummaryTab").then(m => ({ default: m.FinanceSummaryTab })), { loading: () => <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading overview...</div> });
const FeeCollectionTab = dynamic(() => import("@/features/finance/components/tabs/FeeCollectionTab").then(m => ({ default: m.FeeCollectionTab })), { loading: () => <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading fee collection...</div> });
const FeePaymentsTab = dynamic(() => import("@/features/finance/components/tabs/FeePaymentsTab").then(m => ({ default: m.FeePaymentsTab })), { loading: () => <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading transactions...</div> });
const RecordsTab = dynamic(() => import("@/features/finance/components/tabs/RecordsTab").then(m => ({ default: m.RecordsTab })), { loading: () => <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading records...</div> });
const PayrollTab = dynamic(() => import("@/features/finance/components/tabs/PayrollTab").then(m => ({ default: m.PayrollTab })), { loading: () => <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">Loading payroll...</div> });

export default function FinanceDashboardPage() {
  const { userData, currentAcademicYear, setCurrentAcademicYear } = useAuthStore();
  const isTeacher = userData?.role === "TEACHER";
  const isManagement = userData?.role === "MANAGEMENT";
  const [academicYears, setAcademicYears] = useState<{ id: string; name: string }[]>([]);
  const [isLoadingYears, setIsLoadingYears] = useState(true);

  useLazyFeeGenerator();

  useEffect(() => {
    if (!userData?.madrassaId) return;
    academicYearService.getAcademicYears(userData.madrassaId, "ALL", undefined, 50).then(response => {
      const years = response.years.map((ay: any) => ({
        id: ay.id as string,
        name: ay.name as string,
        status: ay.status as string | undefined,
      }));
      setAcademicYears(years.map(({ id, name }) => ({ id, name })));
      if (!useAuthStore.getState().currentAcademicYear && years.length > 0) {
        const active = years.find((y) => y.status === "ACTIVE") || years[0];
        if (active) {
          setCurrentAcademicYear({ id: active.id, name: active.name });
        }
      }
    }).finally(() => setIsLoadingYears(false));
  }, [userData?.madrassaId, setCurrentAcademicYear]);

  const handleYearChange = (yearId: string) => {
    const selected = academicYears.find(y => y.id === yearId);
    if (selected) setCurrentAcademicYear(selected);
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "SUPER_ADMIN", "PRINCIPAL", "TEACHER"]}>
      <div className="space-y-5 pb-10 max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">
              {isTeacher ? "Fee Collection" : "Finance"}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isTeacher
                ? "Search students and collect fee payments for your assigned classes."
                : "Manage student fees, track expenses, donations, and staff payroll."}
            </p>
          </div>

          {/* Academic Year Selector */}
          {!isTeacher && (
            <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2 shadow-xs self-start sm:self-auto">
              <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">Academic Year</span>
              {isLoadingYears ? (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              ) : (
                <Select value={currentAcademicYear?.id || ""} onValueChange={handleYearChange}>
                  <SelectTrigger className="w-[150px] sm:w-[180px] border-none h-8 font-semibold shadow-none p-0 pl-1">
                    <SelectValue placeholder="Select Year" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map(year => (
                      <SelectItem key={year.id} value={year.id} className="font-semibold">{year.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>

        {/* ---- TEACHER VIEW: Only Fee Collection ---- */}
        {isTeacher ? (
          <FeeCollectionTab />
        ) : (
          /* ---- MANAGEMENT / PRINCIPAL VIEW: Full Finance Tabs ---- */
          <Tabs defaultValue="overview" className="w-full">
            {/* Horizontally scrollable tab list on mobile */}
            <div className="overflow-x-auto pb-1 mb-6">
              <TabsList className={`inline-flex w-full min-w-max h-10 bg-muted/60 p-1 gap-0.5`}>
                <TabsTrigger value="overview" className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 sm:px-4 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>Overview</span>
                </TabsTrigger>
                <TabsTrigger value="fees" className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 sm:px-4 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Fee Collection</span>
                </TabsTrigger>
                <TabsTrigger value="transactions" className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 sm:px-4 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Transactions</span>
                </TabsTrigger>
                <TabsTrigger value="records" className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 sm:px-4 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                  <Wallet className="w-3.5 h-3.5" />
                  <span className="whitespace-nowrap">Expenses &amp; Donations</span>
                </TabsTrigger>
                {isManagement && (
                  <TabsTrigger value="payroll" className="flex items-center gap-1.5 text-xs sm:text-sm font-medium px-3 sm:px-4 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm">
                    <Users className="w-3.5 h-3.5" />
                    <span>Payroll</span>
                  </TabsTrigger>
                )}
              </TabsList>
            </div>

            <TabsContent value="overview">
              <FinanceSummaryTab />
            </TabsContent>

            <TabsContent value="fees" className="mt-0 outline-none">
              <FeeCollectionTab />
            </TabsContent>

            <TabsContent value="transactions">
              <FeePaymentsTab />
            </TabsContent>

            <TabsContent value="records">
              <RecordsTab />
            </TabsContent>

            {isManagement && (
              <TabsContent value="payroll">
                <PayrollTab />
              </TabsContent>
            )}
          </Tabs>
        )}
      </div>
    </RoleGuard>
  );
}