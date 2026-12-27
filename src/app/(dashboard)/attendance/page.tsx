"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { Class, Attendance, CalendarEvent } from "@/types/schema";
import { classService } from "@/features/academic/services/classService";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { studentService } from "@/features/students/services/studentService";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  formatHalfDaySessionLabel,
  ResolvedDayHolidayStatus,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { parseDateKey } from "@/features/calendar/utils/hijri";
import {
  AbsentWhatsAppModal,
  AbsentStudentItem,
} from "@/features/attendance/components/AbsentWhatsAppModal";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { Role } from "@/types/enums";
import { AttendanceSettings } from "@/types/schema";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, subDays } from "date-fns";
import { toast } from "sonner";
import { Loader2, CheckCircle2, Lock, Unlock, Edit, AlertCircle, Users, Calendar, ChevronLeft, ChevronRight, RotateCcw, BarChart3, MessageCircle, CalendarOff, Ban, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type ClassWithAttendance = Class & {
  attendanceRecord?: Attendance | null;
  statusText: string;
  holidayStatus?: ResolvedDayHolidayStatus;
};

function AttendanceDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dateParam = searchParams.get("date");

  const { userData, currentAcademicYear, isInitialized, madrassa } = useAuthStore();
  const madrassaId = userData?.madrassaId;
  const user = userData;

  const [classes, setClasses] = useState<ClassWithAttendance[]>([]);
  const [selectedDate, setSelectedDate] = useState(() => dateParam || format(new Date(), "yyyy-MM-dd"));
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [openingClassId, setOpeningClassId] = useState<string | null>(null);
  const [loadingNotifyClassId, setLoadingNotifyClassId] = useState<string | null>(null);
  const [notifyModalState, setNotifyModalState] = useState<{
    open: boolean;
    classId: string;
    className: string;
    absentStudents: AbsentStudentItem[];
  }>({ open: false, classId: "", className: "", absentStudents: [] });

  useEffect(() => {
    if (dateParam && dateParam !== selectedDate) {
      setSelectedDate(dateParam);
    }
  }, [dateParam]);

  const isPrincipalOrAdmin = user?.role === "PRINCIPAL" || user?.role === "MANAGEMENT" || user?.role === "SUPER_ADMIN";

  const [activeYear, setActiveYear] = useState<{ id: string; name: string } | null>(null);
  const [settings, setSettings] = useState<AttendanceSettings | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  useEffect(() => {
    if (currentAcademicYear) {
      setActiveYear(currentAcademicYear);
    } else if (madrassaId) {
      academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1).then(res => {
        if (res.years.length > 0) {
          setActiveYear({ id: res.years[0]!.id as string, name: res.years[0]!.name });
        }
      }).catch(console.error);
    }
  }, [currentAcademicYear, madrassaId]);

  useEffect(() => {
    if (!isInitialized) return;
    if (!madrassaId || !activeYear) {
      setLoading(false);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      try {
        const [classesRes, settingsRes, eventsRes] = await Promise.all([
          classService.getClasses(madrassaId, "ALL", undefined, 200),
          attendanceSettingsService.getAttendanceSettings(madrassaId),
          calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
        ]);

        setSettings(settingsRes);
        setCalendarEvents(eventsRes);
        const allClasses = classesRes.classes;

        let filteredClasses = allClasses;
        if (user?.role === "TEACHER") {
          const assignedIds = user.assignedClassIds || [];
          filteredClasses = allClasses.filter(c => assignedIds.includes(c.id as string));
        }

        const attendanceResults = await Promise.all(
          filteredClasses.map(c => attendanceService.getAttendance(madrassaId, c.id as string, selectedDate))
        );

        const weekendDays = settingsRes?.weekendDays ?? [0, 6];
        const combinedData: ClassWithAttendance[] = filteredClasses.map((c, index) => {
          const record = attendanceResults[index];
          const holidayStatus = resolveDayHolidayStatus({
            dateStr: selectedDate,
            classId: c.id as string,
            events: eventsRes,
            weekendDays,
          });
          let statusText = "Not Taken";
          if (holidayStatus.isAttendanceBlocked && !record) {
            statusText = "Holiday";
          } else if (record) {
            if (record.status === "SUBMITTED") statusText = "Submitted";
            else if (record.status === "LOCKED") statusText = "Locked";
            else statusText = "Draft";
          }
          return { ...c, attendanceRecord: record || null, statusText, holidayStatus };
        });

        setClasses(combinedData);
      } catch (error) {
        console.error("Failed to load attendance data:", error);
        toast.error("Failed to load attendance data.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [madrassaId, activeYear, user, selectedDate, isInitialized]);

  const handleMarkAllPresent = async (classItem: ClassWithAttendance) => {
    if (!madrassaId || !activeYear || !user?.id) return;
    if (classItem.holidayStatus?.isAttendanceBlocked) {
      toast.error(`Attendance is blocked for "${classItem.holidayStatus.title}" (Full-Day Holiday).`);
      return;
    }
    setProcessingId(classItem.id as string);
    try {
      const draft = await attendanceService.initializeDraft(
        madrassaId,
        activeYear.id,
        classItem.id as string,
        selectedDate,
        user.id,
        user.role as Role,
        settings || undefined,
        undefined,
        calendarEvents
      );
      await attendanceService.submitAttendance(
        classItem.id as string, selectedDate, draft.attendance, user.id, user.role as Role
      );
      toast.success(`${classItem.name} marked as all present`);
      const updatedRecord = await attendanceService.getAttendance(madrassaId, classItem.id as string, selectedDate);
      setClasses(prev => prev.map(c => c.id === classItem.id ? { ...c, attendanceRecord: updatedRecord, statusText: "Submitted" } : c));
    } catch (error: any) {
      toast.error(error.message || "Failed to mark all present");
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleLock = async (classItem: ClassWithAttendance, isLocked: boolean) => {
    if (!user?.id) return;
    if (classItem.holidayStatus?.isAttendanceBlocked && !classItem.attendanceRecord) {
      toast.error(`Attendance is blocked on declared holidays.`);
      return;
    }
    setProcessingId(classItem.id as string);
    try {
      let draft = classItem.attendanceRecord;
      if (!draft) {
        draft = await attendanceService.initializeDraft(
          madrassaId!,
          activeYear!.id,
          classItem.id as string,
          selectedDate,
          user.id,
          user.role as Role,
          settings || undefined,
          undefined,
          calendarEvents
        );
      }
      if (isLocked) {
        await attendanceService.unlockAttendance(classItem.id as string, selectedDate, user.id, user.role as Role);
        toast.success("Attendance unlocked");
      } else {
        await attendanceService.lockAttendance(classItem.id as string, selectedDate, user.id, user.role as Role);
        toast.success("Attendance locked");
      }
      const updatedRecord = await attendanceService.getAttendance(madrassaId!, classItem.id as string, selectedDate);
      setClasses(prev => prev.map(c => c.id === classItem.id ? {
        ...c, attendanceRecord: updatedRecord,
        statusText: updatedRecord?.status === "LOCKED" ? "Locked" : "Submitted"
      } : c));
    } catch (error: any) {
      toast.error(error.message || "Failed to toggle lock");
    } finally {
      setProcessingId(null);
    }
  };

  const handleNotifyClassAbsentees = async (classItem: ClassWithAttendance) => {
    if (!madrassaId || !classItem.id || !classItem.attendanceRecord?.attendance) return;
    const absentIds = Object.entries(classItem.attendanceRecord.attendance)
      .filter(([, rec]) => rec.status === "ABSENT")
      .map(([sid]) => sid);

    if (absentIds.length === 0) {
      toast.info("No absent students recorded for this class.");
      return;
    }

    setLoadingNotifyClassId(classItem.id);
    try {
      const students = await studentService.getStudentsByIds(madrassaId, absentIds);
      const items: AbsentStudentItem[] = students.map((s) => ({
        studentId: s.studentId || (s as unknown as { id?: string }).id || "",
        name: s.name,
        ...(s.admissionNo ? { admissionNo: s.admissionNo } : {}),
        ...(s.parentId ? { parentId: s.parentId } : {}),
      }));
      setNotifyModalState({
        open: true,
        classId: classItem.id,
        className: classItem.name,
        absentStudents: items,
      });
    } catch {
      toast.error("Failed to load absent student details");
    } finally {
      setLoadingNotifyClassId(null);
    }
  };

  const today = format(new Date(), "yyyy-MM-dd");
  const getMinDate = () => {
    if (user?.role === "TEACHER") return format(subDays(new Date(), 3), "yyyy-MM-dd");
    return undefined;
  };

  const campusEventsOnly = calendarEvents.filter((ev) => ev.holidayScope !== "CLASS");
  const campusDayStatus = resolveDayHolidayStatus({
    dateStr: selectedDate,
    events: campusEventsOnly,
    weekendDays: settings?.weekendDays ?? [0, 6],
  });
  const isWeekend = campusDayStatus.status === "WEEKLY_HOLIDAY";

  const overallStats = classes.reduce((acc, c) => {
    if (c.attendanceRecord) {
      acc.present += c.attendanceRecord.presentCount || 0;
      acc.absent += c.attendanceRecord.absentCount || 0;
      acc.leave += c.attendanceRecord.leaveCount || 0;
      acc.total += (c.attendanceRecord.presentCount || 0) + (c.attendanceRecord.absentCount || 0) + (c.attendanceRecord.leaveCount || 0);
    }
    return acc;
  }, { present: 0, absent: 0, leave: 0, total: 0 });

  const attendancePercentage = overallStats.total > 0 ? Math.round((overallStats.present / overallStats.total) * 100) : 0;

  const getStatusVariant = (statusText: string) => {
    switch (statusText) {
      case "Holiday": return "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300";
      case "Locked": return "bg-slate-700 text-white";
      case "Submitted": return "bg-emerald-600 text-white";
      case "Draft": return "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const workingClasses = classes.filter((c) => !c.holidayStatus?.isAttendanceBlocked);
  const blockedHolidayClassesCount = classes.length - workingClasses.length;
  const submittedCount = workingClasses.filter(c => c.statusText === "Submitted" || c.statusText === "Locked").length;

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      {/* Page Header with Date Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Attendance</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {user?.role === "TEACHER" ? "Manage attendance for your assigned classes." : "Monitor and manage daily attendance across all classes."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <Button variant="outline" size="sm" asChild className="h-9 gap-1.5 rounded-xl border">
            <Link href="/attendance/reports">
              <BarChart3 className="h-4 w-4" />
              <span>Reports</span>
            </Link>
          </Button>

          {/* Date Picker with Prev/Next arrows */}
          <div className="flex items-center gap-2 bg-card border rounded-xl px-2 py-1.5 shadow-xs">
          <button
            type="button"
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() - 1);
              const newDate = format(d, "yyyy-MM-dd");
              if (!getMinDate() || newDate >= getMinDate()!) setSelectedDate(newDate);
            }}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            title="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="relative flex items-center gap-1.5 px-2 cursor-pointer group">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium min-w-[100px] text-center">
              {selectedDate === today ? "Today" : format(new Date(selectedDate), "dd/MM/yyyy")}
            </span>
            <input
              type="date"
              value={selectedDate}
              max={today}
              min={getMinDate()}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer w-full"
              title="Pick a date"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const d = new Date(selectedDate);
              d.setDate(d.getDate() + 1);
              const newDate = format(d, "yyyy-MM-dd");
              if (newDate <= today) setSelectedDate(newDate);
            }}
            disabled={selectedDate >= today}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
            title="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {selectedDate !== today && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="ml-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              title="Go to today"
            >
              <RotateCcw className="h-3 w-3" />
              Today
            </button>
          )}
        </div>
      </div>
    </div>

      {/* Campus Holiday / Half-Day / Special Working Day / Weekend Banners */}
      {campusDayStatus.status === "FULL_HOLIDAY" && (
        <div className="p-4 bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-xl flex items-start gap-3 text-sm">
          <CalendarOff className="w-5 h-5 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <p className="font-bold">Campus Holiday — {campusDayStatus.title}</p>
            <p className="text-xs sm:text-sm mt-0.5 opacity-90">
              Attendance marking is completely blocked on this date.{campusDayStatus.description ? ` ${campusDayStatus.description}` : ""}
            </p>
          </div>
        </div>
      )}

      {campusDayStatus.status === "HALF_HOLIDAY" && (
        <div className="p-3.5 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3 text-sm">
          <CalendarOff className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
          <div>
            <strong>Half-Day Holiday — {campusDayStatus.title}</strong> ({formatHalfDaySessionLabel(campusDayStatus.halfDaySession)}). Attendance marking remains open for the active half-day session.
          </div>
        </div>
      )}

      {campusDayStatus.status === "WORKING_DAY_OVERRIDE" && (
        <div className="p-3.5 bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200 border border-teal-200 dark:border-teal-800 rounded-xl flex items-start gap-3 text-sm">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-teal-600" />
          <div>
            <strong>Special Working Day — {campusDayStatus.title}.</strong> Scheduled as an active working day overriding the regular weekly off.
          </div>
        </div>
      )}

      {isWeekend && (
        <div className="p-3.5 bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3 text-sm">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <strong>Weekend day selected.</strong> Based on your attendance settings, this is a non-working day. You can still record attendance if this is a special working day.
          </div>
        </div>
      )}

      {/* Summary KPI Cards — shown only when data is loaded */}
      {!loading && classes.length > 0 && isPrincipalOrAdmin && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-xl">
            <p className="text-xs font-medium text-muted-foreground mb-1">Overall Attendance</p>
            <div className="text-2xl font-bold text-primary">{attendancePercentage}%</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">From submitted records</p>
          </div>
          <div className="p-3.5 bg-card border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Present
            </p>
            <div className="text-2xl font-bold text-emerald-600">{overallStats.present}</div>
          </div>
          <div className="p-3.5 bg-card border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" /> Absent
            </p>
            <div className="text-2xl font-bold text-rose-600">{overallStats.absent}</div>
          </div>
          <div className="p-3.5 bg-card border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> On Leave
            </p>
            <div className="text-2xl font-bold text-amber-600">{overallStats.leave}</div>
          </div>
        </div>
      )}

      {/* Class Cards Grid */}
      <div>
        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Loading attendance data...</p>
          </div>
        ) : classes.length === 0 ? (
          <div className="text-center py-16 bg-card border border-dashed rounded-xl">
            <AlertCircle className="mx-auto h-8 w-8 text-muted-foreground mb-3" />
            <p className="text-base font-semibold text-foreground mb-1">No Classes Found</p>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {user?.role === "TEACHER"
                ? "You have not been assigned to any classes yet."
                : "No active classes found. Please ensure an Academic Year and classes are configured."}
            </p>
          </div>
        ) : (
          <>
            {/* Progress summary bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-sm">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-foreground">
                  {submittedCount}/{workingClasses.length} working {workingClasses.length === 1 ? "class" : "classes"} recorded
                </span>
                {blockedHolidayClassesCount > 0 && (
                  <Badge variant="outline" className="text-[11px] border-rose-300 text-rose-700 dark:text-rose-300">
                    {blockedHolidayClassesCount} on holiday
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {format(parseDateKey(selectedDate), "EEEE, dd/MM/yyyy")}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {classes.map((c) => {
                const rec = c.attendanceRecord;
                const isLocked = rec?.status === "LOCKED";
                const isProcessing = processingId === c.id;
                const isHolidayBlocked = Boolean(c.holidayStatus?.isAttendanceBlocked);
                const isHalfDayHoliday = Boolean(c.holidayStatus?.isHalfDay);
                const total = (rec?.presentCount || 0) + (rec?.absentCount || 0) + (rec?.leaveCount || 0);
                const presentPct = total > 0 ? Math.round(((rec?.presentCount || 0) / total) * 100) : 0;

                return (
                  <div
                    key={c.id}
                    className={cn(
                      "flex flex-col p-4 rounded-xl border bg-card transition-all",
                      isHolidayBlocked && "border-rose-200 dark:border-rose-900 bg-rose-50/30 dark:bg-rose-950/15",
                      isProcessing && "opacity-70"
                    )}
                  >
                    {/* Card Header */}
                    <div className="flex items-start justify-between mb-3 gap-2">
                      <div>
                        <h3 className="font-semibold text-base text-foreground">{c.name}</h3>
                        {c.capacity && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Users className="w-3 h-3" /> {c.capacity} students
                          </p>
                        )}
                      </div>
                      <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0", getStatusVariant(c.statusText))}>
                        {c.statusText}
                      </span>
                    </div>

                    {isHalfDayHoliday && c.holidayStatus && (
                      <div className="mb-2.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                        Half-Day: {c.holidayStatus.title} ({formatHalfDaySessionLabel(c.holidayStatus.halfDaySession)})
                      </div>
                    )}

                    {/* Attendance Stats */}
                    {isHolidayBlocked && !rec ? (
                      <div className="mb-3 min-h-[60px] flex flex-col items-center justify-center rounded-lg bg-rose-100/60 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-center">
                        <span className="text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1">
                          <Ban className="w-3.5 h-3.5" />
                          {c.holidayStatus?.title}
                        </span>
                        <span className="text-[11px] text-rose-700/90 dark:text-rose-300 mt-0.5">
                          {c.holidayStatus?.scope === "CLASS" ? "Class Holiday" : "Campus Holiday"} — Attendance blocked
                        </span>
                      </div>
                    ) : rec ? (
                      <div className="mb-3 space-y-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="flex-1 font-medium text-muted-foreground">Attendance</span>
                          <span className="font-bold text-foreground">{presentPct}%</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className={cn("h-1.5 rounded-full transition-all", presentPct >= 75 ? "bg-emerald-500" : presentPct >= 50 ? "bg-amber-500" : "bg-rose-500")}
                            style={{ width: `${presentPct}%` }}
                          />
                        </div>
                        <div className="flex gap-2 text-[11px] font-medium">
                          <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                            {rec.presentCount} Present
                          </span>
                          <span className="text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded">
                            {rec.absentCount} Absent
                          </span>
                          {(rec.leaveCount || 0) > 0 && (
                            <span className="text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded">
                              {rec.leaveCount} Leave
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="mb-3 h-[60px] flex items-center justify-center rounded-lg bg-muted/30 border border-dashed">
                        <span className="text-xs text-muted-foreground">No record for this date</span>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="mt-auto flex flex-wrap gap-2 pt-3 border-t">
                      {!rec && !isHolidayBlocked && isPrincipalOrAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleMarkAllPresent(c)}
                          className="flex-1 h-8 text-xs gap-1"
                        >
                          {isProcessing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                          All Present
                        </Button>
                      )}

                      {isHolidayBlocked && !rec ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled
                          className="flex-1 h-8 text-xs gap-1 opacity-70"
                        >
                          <Ban className="h-3.5 w-3.5 text-rose-600" />
                          <span>Holiday (Blocked)</span>
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={openingClassId === c.id || isProcessing}
                          onClick={() => {
                            if (c.id) setOpeningClassId(c.id);
                            router.push(`/attendance/${c.id}?date=${selectedDate}`);
                          }}
                          className="flex-1 h-8 text-xs gap-1"
                        >
                          {openingClassId === c.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Opening...</span>
                            </>
                          ) : (
                            <>
                              <Edit className="h-3.5 w-3.5" />
                              <span>{isHolidayBlocked || (rec && isLocked && !isPrincipalOrAdmin) ? "View" : "Open"}</span>
                            </>
                          )}
                        </Button>
                      )}

                      {rec && (rec.absentCount || 0) > 0 && (rec.status === "SUBMITTED" || rec.status === "LOCKED") && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={loadingNotifyClassId === c.id || isProcessing}
                          onClick={() => handleNotifyClassAbsentees(c)}
                          className="h-8 text-xs gap-1 bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold"
                        >
                          {loadingNotifyClassId === c.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <MessageCircle className="h-3.5 w-3.5" />
                          )}
                          Notify ({rec.absentCount})
                        </Button>
                      )}

                      {rec && isPrincipalOrAdmin && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isProcessing}
                          onClick={() => handleToggleLock(c, isLocked)}
                          className={cn("h-8 text-xs gap-1", isLocked ? "" : "border-slate-400")}
                        >
                          {isProcessing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isLocked ? (
                            <><Unlock className="h-3.5 w-3.5" /> Unlock</>
                          ) : (
                            <><Lock className="h-3.5 w-3.5" /> Lock</>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {madrassaId && (
        <AbsentWhatsAppModal
          open={notifyModalState.open}
          onOpenChange={(open) => setNotifyModalState((prev) => ({ ...prev, open }))}
          madrassaId={madrassaId}
          madrassaName={madrassa?.name}
          classId={notifyModalState.classId}
          className={notifyModalState.className}
          dateStr={selectedDate}
          absentStudents={notifyModalState.absentStudents}
        />
      )}
    </div>
  );
}

export default function AttendanceDashboardPage() {
  return (
    <Suspense fallback={
      <div className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Loading attendance...</p>
      </div>
    }>
      <AttendanceDashboardContent />
    </Suspense>
  );
}
