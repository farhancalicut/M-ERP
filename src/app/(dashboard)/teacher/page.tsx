"use client";

import { useQuery } from "@tanstack/react-query";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { classService } from "@/features/academic/services/classService";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  formatHalfDaySessionLabel,
  ResolvedDayHolidayStatus,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { useAuthStore } from "@/stores/authStore";
import { 
  Users, 
  BookOpen, 
  CheckSquare, 
  BellRing,
  RefreshCw,
  Sparkles,
  ShieldCheck,
  CalendarCheck,
  CalendarOff,
  CreditCard,
  FileText,
  Clock,
  ArrowRight,
  CheckCircle2,
  Hash,
  Ban
} from "lucide-react";
import { format } from "date-fns";
import { NoticeBoardWidget } from "@/features/notifications/components/NoticeBoardWidget";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { CalendarEvent, Class } from "@/types/schema";

export default function TeacherDashboard() {
  const { userData, currentAcademicYear } = useAuthStore();

  const { data, isLoading: loading, refetch: loadData } = useQuery({
    queryKey: ['teacherDashboard', userData?.madrassaId, userData?.id, currentAcademicYear?.id],
    queryFn: async () => {
      const madrassaId = userData?.madrassaId;
      const userId = userData?.id;
      const academicYearId = currentAcademicYear?.id;

      if (!madrassaId || !userId || !academicYearId) return { classes: [], classMetrics: {} };

      const allClassIds = new Set<string>(userData?.assignedClassIds || []);
      const activeClasses: Class[] = [];
      for (const cid of Array.from(allClassIds)) {
        const c = await classService.getClass(cid);
        if (c && c.status === "ACTIVE") activeClasses.push(c);
      }

      const todayDate = format(new Date(), "yyyy-MM-dd");
      const [calendarEvents, attendanceSettings] = await Promise.all([
        calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
        attendanceSettingsService.getAttendanceSettings(madrassaId).catch(() => null),
      ]);
      const weekendDays = attendanceSettings?.weekendDays ?? [0, 6];
      const metrics: Record<string, any> = {};
      
      await Promise.all(activeClasses.map(async (cls) => {
        if (!cls.id) return;
        let attSubmitted = false;
        let present = 0, absent = 0, total = cls.capacity || 0;
        const holidayStatus = resolveDayHolidayStatus({
          dateStr: todayDate,
          classId: cls.id,
          events: calendarEvents,
          weekendDays,
        });
        
        try {
          const { collection, query, where, getCountFromServer } = await import("firebase/firestore");
          const { db } = await import("@/lib/firebase/firestore");
          const stuQ = query(collection(db, "students"), where("madrassaId", "==", madrassaId), where("classId", "==", cls.id), where("status", "==", "ACTIVE"));
          const countSnap = await getCountFromServer(stuQ);
          total = countSnap.data().count;

          const att = await attendanceService.getAttendance(madrassaId, cls.id, todayDate);
          if (att && (att.status === "SUBMITTED" || att.status === "LOCKED")) {
            attSubmitted = true;
            present = att.presentCount;
            absent = att.absentCount;
            if (att.totalStudents && att.totalStudents > 0) {
               total = att.totalStudents;
            }
          }
        } catch (err) {
          console.error(`Error loading metrics for class ${cls.id}`, err);
        }
        
        metrics[cls.id] = {
          attendanceSubmitted: attSubmitted,
          presentCount: present,
          absentCount: absent,
          totalStudents: total,
          holidayStatus,
        };
      }));
      
      return { classes: activeClasses, classMetrics: metrics };
    },
    enabled: !!userData?.madrassaId && !!userData?.id && !!currentAcademicYear?.id,
    staleTime: 5 * 60 * 1000,
  });

  const classes = data?.classes || [];
  const classMetrics = data?.classMetrics || {};

  const totalStudents = classes.reduce((sum, cls) => sum + (cls.id ? (classMetrics[cls.id]?.totalStudents || 0) : 0), 0);
  const totalClasses = classes.length;
  const workingAssignedClasses = classes.filter(
    (c) => c.id && !(classMetrics[c.id]?.holidayStatus as ResolvedDayHolidayStatus | undefined)?.isAttendanceBlocked
  );
  const pendingAttendance = workingAssignedClasses.filter(
    (c) => c.id && !classMetrics[c.id]?.attendanceSubmitted
  ).length;
  const allAssignedOnHoliday = totalClasses > 0 && workingAssignedClasses.length === 0;

  return (
    <RoleGuard allowedRoles={["TEACHER", "SUPER_ADMIN", "MANAGEMENT"]}>
      <div className="space-y-6 pb-12 max-w-7xl mx-auto">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-card px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-border shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Welcome, {userData?.displayName || "Teacher"}
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/20 px-2 py-0 text-[11px] font-semibold">
                <ShieldCheck className="w-3 h-3 mr-1 text-primary" />
                Teacher Panel
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {format(new Date(), "EEEE, dd/MM/yyyy")} • Manage attendance, fees & routines
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData()}
            disabled={loading}
            className="border-border hover:bg-muted text-foreground transition-all gap-1.5 self-stretch sm:self-auto justify-center rounded-lg h-8 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>

        {/* 4 Clean Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* My Classes */}
          <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Classes</span>
              <div className="w-8 h-8 rounded-lg bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270] flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-extrabold text-foreground">{loading ? "..." : totalClasses}</p>
              {loading ? (
                <p className="text-xs text-muted-foreground mt-0.5">Loading classes...</p>
              ) : classes.length === 0 ? (
                <p className="text-xs text-muted-foreground mt-0.5">No classes assigned</p>
              ) : (
                <div className="flex flex-wrap gap-1 mt-1.5" title={classes.map((c) => c.name).join(", ")}>
                  {classes.slice(0, 3).map((cls) => (
                    <Badge
                      key={cls.id}
                      variant="secondary"
                      className="text-[11px] font-semibold px-2 py-0 bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 max-w-full truncate"
                    >
                      {cls.name}
                    </Badge>
                  ))}
                  {classes.length > 3 && (
                    <Badge
                      variant="outline"
                      className="text-[11px] font-semibold px-1.5 py-0 text-muted-foreground"
                    >
                      +{classes.length - 3} more
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* My Students */}
          <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Students</span>
              <div className="w-8 h-8 rounded-lg bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-extrabold text-foreground">{loading ? "..." : totalStudents}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Total enrolled</p>
            </div>
          </div>

          {/* Attendance Status */}
          <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Attendance</span>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                pendingAttendance > 0 
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400' 
                  : 'bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]'
              }`}>
                <CheckSquare className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-extrabold text-foreground">
                {loading ? "..." : allAssignedOnHoliday ? "Holiday" : (pendingAttendance === 0 ? "Completed" : `${pendingAttendance} Due`)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {allAssignedOnHoliday ? "Classes on holiday" : pendingAttendance === 0 ? "All marked today" : "Classes pending"}
              </p>
            </div>
          </div>

          {/* Academic Year */}
          <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Academic Year</span>
              <div className="w-8 h-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
            </div>
            <div>
              <p className="text-xl sm:text-2xl font-extrabold text-foreground truncate">{currentAcademicYear?.name || "Active Year"}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Current session</p>
            </div>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          
          {/* Left Column: Assigned Classes */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="rounded-2xl border border-border shadow-xs overflow-hidden">
              <CardHeader className="bg-muted/20 border-b border-border/70 p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <CardTitle className="text-lg font-bold text-foreground flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-[#5A7224] dark:text-[#ABC270]" />
                      My Assigned Classes
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Daily student registers and attendance
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="sm" asChild className="text-xs font-semibold rounded-xl text-primary hover:bg-muted">
                    <Link href="/attendance">
                      All Attendance <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-6">
                {loading ? (
                  <div className="py-12 text-center text-sm text-muted-foreground animate-pulse">
                    Loading your assigned classes...
                  </div>
                ) : classes.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground border-2 border-dashed border-border rounded-xl bg-muted/20 p-6">
                    <BookOpen className="w-10 h-10 mx-auto text-muted-foreground mb-2 opacity-40" />
                    <p className="font-semibold text-foreground">No Classes Assigned</p>
                    <p className="text-xs text-muted-foreground mt-1">Please contact your Principal or Management to assign your classes.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {classes.map((cls) => {
                      if (!cls.id) return null;
                      const metrics = classMetrics[cls.id] || { attendanceSubmitted: false, presentCount: 0, absentCount: 0, totalStudents: cls.capacity || 0 };
                      const holidayStatus = metrics.holidayStatus as ResolvedDayHolidayStatus | undefined;
                      const isHolidayBlocked = Boolean(holidayStatus?.isAttendanceBlocked);
                      const isHalfDay = Boolean(holidayStatus?.isHalfDay);
                      const attPercent = metrics.totalStudents > 0 
                        ? Math.round((metrics.presentCount / metrics.totalStudents) * 100) 
                        : 0;
                      
                      return (
                        <div
                          key={cls.id}
                          className={`flex flex-col justify-between p-4 sm:p-5 rounded-xl border bg-card hover:border-primary/40 transition-all ${
                            isHolidayBlocked ? "border-rose-200 dark:border-rose-900 bg-rose-50/25 dark:bg-rose-950/10" : "border-border"
                          }`}
                        >
                          <div>
                            <div className="flex justify-between items-start mb-2 gap-2">
                              <div>
                                <h3 className="font-bold text-base text-foreground mb-0.5">{cls.name}</h3>
                                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                                  <Users className="w-3.5 h-3.5" /> {metrics.totalStudents} enrolled students
                                </p>
                              </div>
                              {isHolidayBlocked && !metrics.attendanceSubmitted ? (
                                <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 border border-rose-200 dark:border-rose-800 font-bold text-xs px-2.5 py-0.5 rounded-full">
                                  <CalendarOff className="w-3 h-3 mr-1" /> Holiday
                                </Badge>
                              ) : metrics.attendanceSubmitted ? (
                                <Badge className="bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-xs px-2.5 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3 mr-1" /> Marked
                                </Badge>
                              ) : (
                                <Badge className="bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-xs px-2.5 py-0.5 rounded-full">
                                  Pending
                                </Badge>
                              )}
                            </div>

                            {isHalfDay && holidayStatus && (
                              <div className="mb-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                                Half-Day: {holidayStatus.title} ({formatHalfDaySessionLabel(holidayStatus.halfDaySession)})
                              </div>
                            )}

                            {/* Attendance Status Row */}
                            {isHolidayBlocked && !metrics.attendanceSubmitted ? (
                              <div className="my-3 bg-rose-100/60 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                                <Ban className="w-3.5 h-3.5 inline mr-1" />
                                <strong>{holidayStatus?.title}</strong> — Attendance blocked today.
                              </div>
                            ) : metrics.attendanceSubmitted ? (
                              <div className="my-3 bg-muted/30 p-2.5 rounded-xl border border-border/60">
                                <div className="flex justify-between items-center text-xs font-semibold mb-1">
                                  <span className="text-muted-foreground">Present today:</span>
                                  <span className="text-foreground">{metrics.presentCount} / {metrics.totalStudents} ({attPercent}%)</span>
                                </div>
                                <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                                  <div className="bg-[#ABC270] h-1.5 rounded-full" style={{ width: `${attPercent}%` }} />
                                </div>
                              </div>
                            ) : (
                              <div className="my-3 bg-amber-50/60 dark:bg-amber-950/20 p-2.5 rounded-xl border border-amber-200/60 dark:border-amber-900/40 text-xs text-amber-800 dark:text-amber-300">
                                <Clock className="w-3.5 h-3.5 inline mr-1" />
                                Attendance has not been marked today yet.
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {isHolidayBlocked && !metrics.attendanceSubmitted ? (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled
                                className="w-full min-h-[40px] font-semibold rounded-xl opacity-70"
                              >
                                <Ban className="w-4 h-4 mr-1.5 text-rose-600" />
                                Holiday (Blocked)
                              </Button>
                            ) : (
                              <Button 
                                variant={metrics.attendanceSubmitted ? "outline" : "default"} 
                                size="sm" 
                                asChild 
                                className={`w-full min-h-[40px] font-bold rounded-xl ${
                                  !metrics.attendanceSubmitted 
                                    ? 'bg-[#5B7527] hover:bg-[#4d6320] text-white dark:bg-[#ABC270] dark:text-[#201A15]' 
                                    : 'border-border text-foreground hover:bg-muted'
                                }`}
                              >
                                <Link href={`/attendance/${cls.id}?date=${format(new Date(), "yyyy-MM-dd")}`}>
                                  <CheckSquare className="w-4 h-4 mr-1.5" />
                                  {metrics.attendanceSubmitted ? 'View Attendance' : 'Take Attendance'}
                                </Link>
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="w-full min-h-[40px] font-semibold rounded-xl border-border text-foreground hover:bg-muted"
                            >
                              <Link href={`/students/roll-numbers?classId=${cls.id}`}>
                                <Hash className="w-4 h-4 mr-1.5" />
                                Roll Numbers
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

          {/* Right Column: Quick Action Hub & Notice Board */}
          <div className="space-y-6">
            
            {/* Quick Actions Hub for Teachers */}
            <Card className="rounded-2xl border border-border shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <Sparkles className="w-4 h-4 text-primary" />
                  Quick Tools
                </CardTitle>
                <CardDescription className="text-xs">
                  Direct shortcuts to common tasks
                </CardDescription>
              </CardHeader>
              <CardContent className="p-4 grid grid-cols-2 gap-3">
                <Link
                  href="/attendance"
                  className="flex flex-col items-center text-center gap-2 p-3.5 border border-border rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-all min-h-[90px] justify-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <CheckSquare className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-foreground">Attendance</span>
                </Link>

                <Link
                  href="/finance"
                  className="flex flex-col items-center text-center gap-2 p-3.5 border border-border rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-all min-h-[90px] justify-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868] flex items-center justify-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-foreground">Collect Fees</span>
                </Link>

                <Link
                  href="/homework"
                  className="flex flex-col items-center text-center gap-2 p-3.5 border border-border rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-all min-h-[90px] justify-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-foreground">Homework</span>
                </Link>

                <Link
                  href="/study-materials"
                  className="flex flex-col items-center text-center gap-2 p-3.5 border border-border rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-all min-h-[90px] justify-center"
                >
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-foreground">Materials</span>
                </Link>

                <Link
                  href="/notices"
                  className="col-span-2 flex items-center justify-center gap-2.5 p-3 border border-border rounded-xl hover:border-primary/50 hover:bg-muted/40 transition-all"
                >
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-foreground">Post Class Notice</span>
                </Link>
              </CardContent>
            </Card>

            {/* Notice Board Widget */}
            <Card className="rounded-2xl border border-border shadow-xs">
              <CardHeader className="p-4 sm:p-5 border-b border-border/60">
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <BellRing className="w-4 h-4 text-primary" />
                  Notice Board
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 max-h-[350px] overflow-y-auto">
                {userData?.madrassaId && (
                  <NoticeBoardWidget madrassaId={userData.madrassaId} role="TEACHER" />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
