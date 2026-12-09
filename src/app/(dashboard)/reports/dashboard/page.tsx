"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Award, CalendarCheck, CreditCard, Users } from "lucide-react";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { useAuthStore } from "@/stores/authStore";
import { Class } from "@/types/schema";
import { classService } from "@/features/academic/services/classService";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttendanceReportGenerator } from "@/features/reports/components/AttendanceReportGenerator";
import { FeesReportGenerator } from "@/features/reports/components/FeesReportGenerator";
import { DefaulterReportGenerator } from "@/features/reports/components/DefaulterReportGenerator";
import { ExamReportGenerator } from "@/features/reports/components/ExamReportGenerator";
import { DirectoryReportGenerator } from "@/features/reports/components/DirectoryReportGenerator";

type ReportTab = "attendance" | "fees" | "defaulters" | "exams" | "directories";

export default function ReportsDashboardPage() {
  const { userData, isInitialized } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [activeTab, setActiveTab] = useState<ReportTab>("attendance");
  const [visitedTabs, setVisitedTabs] = useState<Set<ReportTab>>(() => new Set<ReportTab>(["attendance"]));
  const [sharedClasses, setSharedClasses] = useState<Class[]>([]);

  // Fetch classes once for all report tabs to avoid duplicate class reads across tabs
  useEffect(() => {
    if (!isInitialized || !madrassaId) return;
    classService
      .getClasses(madrassaId, "ALL", undefined, 100)
      .then((res) => setSharedClasses(res.classes))
      .catch(console.error);
  }, [madrassaId, isInitialized]);

  const handleTabChange = (val: string) => {
    const next = val as ReportTab;
    setActiveTab(next);
    setVisitedTabs((prev) => {
      if (prev.has(next)) return prev;
      const copy = new Set(prev);
      copy.add(next);
      return copy;
    });
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">
            Reports
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            View and download attendance, fee, exam, and member lists as PDF or Excel.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-4">
          <TabsList className="flex flex-wrap w-full sm:w-fit h-auto p-1.5 gap-1.5 bg-muted/60 rounded-2xl border border-border justify-start">
            <TabsTrigger
              value="attendance"
              className="gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold whitespace-nowrap"
            >
              <CalendarCheck className="h-4 w-4 shrink-0" />
              <span>Attendance</span>
            </TabsTrigger>

            <TabsTrigger
              value="fees"
              className="gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold whitespace-nowrap"
            >
              <CreditCard className="h-4 w-4 shrink-0" />
              <span>Fees</span>
            </TabsTrigger>

            <TabsTrigger
              value="defaulters"
              className="gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold whitespace-nowrap"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Pending Fees</span>
            </TabsTrigger>

            <TabsTrigger
              value="exams"
              className="gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold whitespace-nowrap"
            >
              <Award className="h-4 w-4 shrink-0" />
              <span>Exams</span>
            </TabsTrigger>

            <TabsTrigger
              value="directories"
              className="gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold whitespace-nowrap"
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Lists</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="attendance"
            forceMount
            className={activeTab === "attendance" ? "block mt-0" : "hidden mt-0"}
          >
            {visitedTabs.has("attendance") && (
              <AttendanceReportGenerator preloadedClasses={sharedClasses} />
            )}
          </TabsContent>

          <TabsContent
            value="fees"
            forceMount
            className={activeTab === "fees" ? "block mt-0" : "hidden mt-0"}
          >
            {visitedTabs.has("fees") && <FeesReportGenerator preloadedClasses={sharedClasses} />}
          </TabsContent>

          <TabsContent
            value="defaulters"
            forceMount
            className={activeTab === "defaulters" ? "block mt-0" : "hidden mt-0"}
          >
            {visitedTabs.has("defaulters") && (
              <DefaulterReportGenerator preloadedClasses={sharedClasses} />
            )}
          </TabsContent>

          <TabsContent
            value="exams"
            forceMount
            className={activeTab === "exams" ? "block mt-0" : "hidden mt-0"}
          >
            {visitedTabs.has("exams") && <ExamReportGenerator preloadedClasses={sharedClasses} />}
          </TabsContent>

          <TabsContent
            value="directories"
            forceMount
            className={activeTab === "directories" ? "block mt-0" : "hidden mt-0"}
          >
            {visitedTabs.has("directories") && (
              <DirectoryReportGenerator preloadedClasses={sharedClasses} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </RoleGuard>
  );
}
