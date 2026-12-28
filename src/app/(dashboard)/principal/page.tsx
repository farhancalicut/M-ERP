"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { StatCard } from "@/components/dashboard/StatCard";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { classService } from "@/features/academic/services/classService";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  ResolvedDayHolidayStatus,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { routineService } from "@/features/routines/services/routineService";
import { useAuthStore } from "@/stores/authStore";
import { 
  Users, 
  UserCheck, 
  Users2, 
  BookOpen, 
  UserPlus, 
  CalendarCheck, 
  BellRing, 
  RefreshCw, 
  Calendar, 
  CheckSquare, 
  GraduationCap,
  ShieldCheck,
  Sparkles,
  ClipboardList,
  Hash
} from "lucide-react";
import { format } from "date-fns";

import { PendingLeavesWidget } from "@/features/leave/components/PendingLeavesWidget";
import { NoticeBoardWidget } from "@/features/notifications/components/NoticeBoardWidget";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { CalendarEvent, Class } from "@/types/schema";

export default function PrincipalDashboard() {
  const { userData } = useAuthStore();
  const [stats, setStats] = useState<any>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [classMetrics, setClassMetrics] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const router = useRouter();

  const loadData = async (force = false) => {
    const madrassaId = userData?.madrassaId;
    if (madrassaId) {
      setLoading(true);
      try {
        const statsData = await dashboardService.getPrincipalDashboardStats(madrassaId, force);
        setStats(statsData);
      } catch (err) {
        console.error("Error loading principal stats", err);
      } finally {
        setLoading(false);
      }

      setLoadingClasses(true);
      try {
        const [classRes, calendarEvents, attSettings] = await Promise.all([
          classService.getClasses(madrassaId, "ACTIVE"),
          calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
          attendanceSettingsService.getAttendanceSettings(madrassaId).catch(() => null),
        ]);
        const activeClasses = classRes.classes || [];
        setClasses(activeClasses);

        const todayDate = format(new Date(), "yyyy-MM-dd");
        const weekendDays = attSettings?.weekendDays ?? [0, 6];
        const metrics: Record<string, any> = {};
        
        await Promise.all(activeClasses.map(async (cls) => {
          if (!cls.id) return;
          let attSubmitted = false;
          let present = 0, absent = 0, total = cls.capacity || 0;
          let routines = 0;
          const holidayStatus = resolveDayHolidayStatus({
            dateStr: todayDate,
            classId: cls.id,
            events: calendarEvents,
            weekendDays,
          });
          
          try {
            // Fetch attendance AND routines for each class in parallel (was sequential)
            const [att, routinesLogs] = await Promise.all([
              attendanceService.getAttendance(madrassaId, cls.id, todayDate),
              routineService.getClassRoutineLogs(madrassaId, cls.id, todayDate),
            ]);

            if (att && (att.status === "SUBMITTED" || att.status === "LOCKED")) {
              attSubmitted = true;
              present = att.presentCount;
              absent = att.absentCount;
              total = att.totalStudents || total;
            }
            routines = routinesLogs.length;
          } catch (err) {
            console.error(`Error loading metrics for class ${cls.id}`, err);
          }
          
          metrics[cls.id] = {
            attendanceSubmitted: attSubmitted,
            presentCount: present,
            absentCount: absent,
            totalStudents: total,
            routinesSubmitted: routines,
            holidayStatus,
          };
        }));
        
        setClassMetrics(metrics);
      } catch (err) {
        console.error("Error loading active classes", err);
      } finally {
        setLoadingClasses(false);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, [userData?.madrassaId]);

  return (
    <RoleGuard allowedRoles={["SUPER_ADMIN", "MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-8 pb-10">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-card px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-border shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Welcome back, {userData?.displayName || "Principal"}
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/20 px-2 py-0 text-[11px] font-semibold">
                <ShieldCheck className="w-3 h-3 mr-1 text-primary" />
                Principal
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {format(new Date(), "EEEE, dd/MM/yyyy")} • Overview of school operations
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData(true)}
            disabled={loading}
            className="border-border hover:bg-muted text-foreground transition-all gap-1.5 self-stretch sm:self-auto justify-center rounded-lg h-8 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>

        {/* Top Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          <StatCard
            title="TOTAL STUDENTS"
            value={loading ? "..." : stats?.totalStudents || 0}
            icon={Users}
            colorTheme="teal"
            trend={{ label: "Active Enrolled" }}
          />
          <StatCard
            title="TOTAL STAFF"
            value={loading ? "..." : stats?.totalTeachers || 0}
            icon={UserCheck}
            colorTheme="mint"
            trend={{ label: "Teachers & Principal" }}
          />
          <StatCard
            title="REGISTERED PARENTS"
            value={loading ? "..." : stats?.totalParents || 0}
            icon={Users2}
            colorTheme="tan"
            trend={{ label: "Parent Accounts" }}
          />
          <StatCard
            title="ACTIVE CLASSES"
            value={loading ? "..." : stats?.totalClasses || 0}
            icon={BookOpen}
            colorTheme="gray"
            trend={{ label: "Class Batches" }}
          />
        </div>



        {/* Main Content Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
          {/* Left Column */}
          <div className="space-y-4 sm:space-y-6">
            {/* Action Required: Pending Leaves Widget */}
            <PendingLeavesWidget />


          </div>

          {/* Right Column */}
          <div className="space-y-4 sm:space-y-6">

            {/* Academic Hub Card */}
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#ABC270]" />
                  Academic Management Hub
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground font-medium">
                  Manage curriculum, homework, study materials, and exams
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 grid grid-cols-2 gap-3">
                <Link
                  href="/homework"
                  className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 p-3.5 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <BookOpen className="w-5 h-5 text-[#ABC270]" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-[#473C33] dark:group-hover:text-[#ABC270] leading-tight">Homework</p>
                    <p className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">Review assignments</p>
                  </div>
                </Link>

                <Link
                  href="/study-materials"
                  className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 p-3.5 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Sparkles className="w-5 h-5 text-[#FEC868]" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-[#473C33] dark:group-hover:text-[#ABC270] leading-tight">Materials</p>
                    <p className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">Syllabus resources</p>
                  </div>
                </Link>

                <Link
                  href="/exams"
                  className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 p-3.5 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#FDA769]/20 text-[#FDA769] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <GraduationCap className="w-5 h-5 text-[#FDA769]" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-[#473C33] dark:group-hover:text-[#ABC270] leading-tight">Examinations</p>
                    <p className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">Schedules & marks</p>
                  </div>
                </Link>

                <Link
                  href="/attendance"
                  className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 p-3.5 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#ABC270]/20 text-[#ABC270] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <CalendarCheck className="w-5 h-5 text-[#ABC270]" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-[#473C33] dark:group-hover:text-[#ABC270] leading-tight">Attendance</p>
                    <p className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">Daily institution logs</p>
                  </div>
                </Link>

                <Link
                  href="/promotion"
                  className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-3 p-3.5 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                >
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <UserPlus className="w-5 h-5 text-[#FEC868]" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-foreground group-hover:text-[#473C33] dark:group-hover:text-[#ABC270] leading-tight">Promotion</p>
                    <p className="hidden sm:block text-[11px] text-muted-foreground mt-0.5">Class batches</p>
                  </div>
                </Link>
              </CardContent>
            </Card>

            {/* Notice Board Widget */}
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between p-5 pb-3 border-b border-border/60">
                <div>
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <BellRing className="w-5 h-5 text-[#FEC868]" />
                    Notice Board
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground font-medium">Recent institution notices</CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild className="text-xs font-semibold rounded-xl border-border h-9 px-3 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]">
                  <Link href="/notices">
                    Post Notice
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="p-5 max-h-[350px] overflow-y-auto">
                {userData?.madrassaId && (
                  <NoticeBoardWidget madrassaId={userData.madrassaId} role="PRINCIPAL" />
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Full-width Active Classes Overview */}
        <Card className="shadow-sm border-slate-200 dark:border-slate-800">
          <CardHeader className="bg-muted/30 border-b border-border/60 p-5 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#ABC270]" />
                Active Classes Overview
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground font-medium">
                Daily attendance and routine completion across all active classes.
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild className="rounded-xl h-8 px-3 text-xs font-semibold self-start sm:self-auto">
              <Link href="/students/roll-numbers">
                <Hash className="w-3.5 h-3.5 mr-1.5" />
                Manage Roll Numbers
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-6">
            {loadingClasses ? (
              <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">
                Loading all active classes and their daily metrics...
              </div>
            ) : classes.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground border border-dashed rounded-lg bg-slate-50 dark:bg-slate-900/20">
                No active classes configured. Setup classes in the Academic Settings.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {classes.map((cls) => {
                  if (!cls.id) return null;
                  const metrics = classMetrics[cls.id] || { attendanceSubmitted: false, presentCount: 0, absentCount: 0, totalStudents: cls.capacity || 0, routinesSubmitted: 0 };
                  const holidayStatus = metrics.holidayStatus as ResolvedDayHolidayStatus | undefined;
                  const isHolidayBlocked = Boolean(holidayStatus?.isAttendanceBlocked);
                  const attPercent = metrics.totalStudents > 0 
                    ? Math.round((metrics.presentCount / metrics.totalStudents) * 100) 
                    : 0;
                  
                  return (
                    <div
                      key={cls.id}
                      className={`flex flex-col p-3 sm:p-4 rounded-xl border bg-card hover:shadow-md transition-all group ${
                        isHolidayBlocked ? "border-rose-200 dark:border-rose-900 bg-rose-50/20 dark:bg-rose-950/10" : ""
                      }`}
                    >
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <div className="flex items-center flex-wrap gap-2 mb-1">
                            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">{cls.name}</h3>
                            {(userData?.assignedClassIds?.includes(cls.id!) ||
                              (!!userData?.uid && cls.classTeacherId === userData.uid) ||
                              (!!userData?.id && cls.classTeacherId === userData.id)) && (
                              <Badge variant="secondary" className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/20">
                                My Class
                              </Badge>
                            )}
                            {holidayStatus?.isHalfDay && (
                              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 border-0 text-[10px] font-semibold">
                                Half-Day
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <Users className="w-3 h-3" /> {metrics.totalStudents} Students Enrolled
                          </p>
                        </div>
                      </div>

                      {/* Attendance Metric */}
                      <div className="mb-3">
                        <div className="flex justify-between items-center text-xs font-medium mb-1">
                          <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                            <CheckSquare className="w-3.5 h-3.5" /> Attendance
                          </span>
                          {isHolidayBlocked && !metrics.attendanceSubmitted ? (
                            <span className="text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase tracking-wider">
                              Holiday ({holidayStatus?.title})
                            </span>
                          ) : metrics.attendanceSubmitted ? (
                            <span className="text-emerald-600 font-semibold">{attPercent}%</span>
                          ) : (
                            <span className="text-amber-600 text-[10px] uppercase tracking-wider">Pending</span>
                          )}
                        </div>
                        {metrics.attendanceSubmitted && (
                          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${attPercent}%` }} />
                          </div>
                        )}
                      </div>

                      {/* Routine Metric */}
                      <div className="mb-4">
                        <div className="flex justify-between items-center text-xs font-medium">
                          <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                            <Calendar className="w-3.5 h-3.5" /> Routines
                          </span>
                          {isHolidayBlocked && metrics.routinesSubmitted === 0 ? (
                            <span className="text-rose-500 text-[10px] uppercase tracking-wider">Holiday</span>
                          ) : metrics.routinesSubmitted > 0 ? (
                            <span className="text-teal-600 text-[11px] font-semibold">{metrics.routinesSubmitted} Logs</span>
                          ) : (
                            <span className="text-slate-400 text-[10px] uppercase tracking-wider">Pending</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-auto grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {isHolidayBlocked && !metrics.attendanceSubmitted ? (
                          <Button variant="outline" size="sm" disabled className="h-8 px-2 text-xs opacity-70">
                            <CheckSquare className="w-3.5 h-3.5 mr-1 shrink-0" />
                            <span className="truncate">Holiday</span>
                          </Button>
                        ) : (
                          <Button variant="outline" size="sm" asChild className="h-8 px-2 text-xs bg-white dark:bg-slate-950 hover:bg-slate-50">
                            <Link href={`/attendance/${cls.id}?date=${format(new Date(), "yyyy-MM-dd")}`}>
                              <CheckSquare className="w-3.5 h-3.5 mr-1 shrink-0" />
                              <span className="truncate">Attendance</span>
                            </Link>
                          </Button>
                        )}
                        <Button variant="secondary" size="sm" asChild className="h-8 px-2 text-xs bg-primary/10 hover:bg-primary/20 text-primary">
                          <Link href="/homework">
                            <BookOpen className="w-3.5 h-3.5 mr-1 shrink-0" />
                            <span className="truncate">Homework</span>
                          </Link>
                        </Button>
                        <Button variant="secondary" size="sm" asChild className="h-8 px-2 text-xs bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950 dark:hover:bg-teal-900 dark:text-teal-300">
                          <Link href="/routines">
                            <Calendar className="w-3.5 h-3.5 mr-1 shrink-0" />
                            <span className="truncate">Routines</span>
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </RoleGuard>
  );
}
