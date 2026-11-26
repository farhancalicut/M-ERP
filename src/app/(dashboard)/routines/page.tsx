"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoutineTemplatesList } from "@/features/routines/components/RoutineTemplatesList";
import { RoutineReports } from "@/features/routines/components/RoutineReports";
import { useAuthStore } from "@/stores/authStore";

export default function RoutinesDashboardPage() {
  const { userData } = useAuthStore();
  
  // Teachers should only see reports, not templates
  const isTeacher = userData?.role === "TEACHER";
  
  return (
    <RoleGuard allowedRoles={["PRINCIPAL", "TEACHER"]}>
      <div className="space-y-5 pb-10 max-w-7xl mx-auto">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Daily Routines</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isTeacher 
              ? "Track and review daily prayers and routine activities for your students." 
              : "Manage routine templates and view class completion progress."}
          </p>
        </div>

        {isTeacher ? (
          <RoutineReports />
        ) : (
          <Tabs defaultValue="templates" className="w-full space-y-5">
            <TabsList className="inline-flex w-full sm:w-auto p-1 gap-1.5 bg-muted/60 rounded-2xl border border-border">
              <TabsTrigger 
                value="templates"
                className="rounded-xl px-5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all"
              >
                Routine Templates
              </TabsTrigger>
              <TabsTrigger 
                value="reports"
                className="rounded-xl px-5 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all"
              >
                Class Progress
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="templates" className="mt-4 focus-visible:outline-none">
              <RoutineTemplatesList />
            </TabsContent>
            
            <TabsContent value="reports" className="mt-4 focus-visible:outline-none">
              <RoutineReports />
            </TabsContent>
          </Tabs>
        )}
      </div>
    </RoleGuard>
  );
}
