"use client";

import { useEffect, useState, useCallback } from "react";
import { useAuthStore } from "@/stores/authStore";
import { studentService } from "@/features/students/services/studentService";
import { parentService } from "@/features/students/services/parentService";
import { Student, Parent } from "@/features/students/types";
import { ParentOnboardingWizard } from "@/features/auth/components/ParentOnboardingWizard";
import { db } from "@/lib/firebase/firestore";
import { collection, query, where, getDocs, updateDoc, doc } from "firebase/firestore";
import { differenceInCalendarDays, format } from "date-fns";
import Link from "next/link";
import {
  CheckCircle2, XCircle, AlertCircle, Clock, CreditCard, BookOpen,
  CalendarDays, CalendarClock, CalendarOff, ChevronRight, ChevronDown, Loader2, Bell, ListTodo, Trophy, User, GraduationCap, Home, Sparkles, Coffee
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { attendanceReportService } from "@/features/reports/services/attendanceReportService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { submissionService } from "@/features/academic/services/submissionService";
import { resultService } from "@/features/exams/services/resultService";
import { examService } from "@/features/exams/services/examService";
import { classService } from "@/features/academic/services/classService";
import { noticeService } from "@/features/notifications/services/noticeService";
import { NoticeDetailDialog } from "@/features/notifications/components/NoticeDetailDialog";
import {
  formatTime12h,
  getTodayDayKey,
  isTimeCurrentlyActive,
  timetableService,
} from "@/features/timetable/services/timetableService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  formatHalfDaySessionLabel,
  ResolvedDayHolidayStatus,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { Result, Exam, Notice, Homework, HomeworkSubmission, TimetableSlot, CalendarEvent } from "@/types/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isValidRollNumber } from "@/features/students/utils/rollNumberUtils";

type AttendanceStatus = "PRESENT" | "ABSENT" | "LEAVE" | "LATE" | "NOT_RECORDED";

interface DashboardHomeworkItem extends Homework {
  needsResubmit?: boolean;
}

interface DashboardData {
  todayStatus: AttendanceStatus;
  attendanceSummary: { total: number; present: number; absent: number; leave: number };
  feeDueAmount: number;
  pendingHomeworks: DashboardHomeworkItem[];
  latestResult: { result: Result; exam: Exam } | null;
  recentNotices: Notice[];
  className: string;
  todayRoutineSubmitted: boolean;
  todayTimetable: TimetableSlot[];
  isTodayHoliday: boolean;
  todayHolidayStatus: ResolvedDayHolidayStatus;
}

function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function AttendanceHeroCard({
  status,
  summary,
  holidayStatus,
}: {
  status: AttendanceStatus;
  summary: DashboardData["attendanceSummary"];
  holidayStatus: ResolvedDayHolidayStatus;
}) {
  const configs: Record<AttendanceStatus, { bg: string; border: string; badgeBg: string; text: string; icon: React.ReactNode; label: string; sub: string }> = {
    PRESENT: {
      bg: "bg-[#ABC270]/15 dark:bg-[#ABC270]/10",
      border: "border-[#ABC270]/40",
      badgeBg: "bg-[#ABC270] text-[#473C33]",
      text: "text-[#5A7224] dark:text-[#ABC270]",
      icon: <CheckCircle2 className="h-10 w-10 text-[#5A7224] dark:text-[#ABC270]" />,
      label: "Present in Class Today",
      sub: "Your child is attending school today.",
    },
    ABSENT: {
      bg: "bg-red-50 dark:bg-red-950/20",
      border: "border-red-200 dark:border-red-900/40",
      badgeBg: "bg-red-600 text-white",
      text: "text-red-700 dark:text-red-400",
      icon: <XCircle className="h-10 w-10 text-red-500" />,
      label: "Absent Today",
      sub: "Your child was marked absent. Please notify the teacher if needed.",
    },
    LATE: {
      bg: "bg-[#FEC868]/20 dark:bg-[#FEC868]/10",
      border: "border-[#FEC868]/50",
      badgeBg: "bg-[#FEC868] text-[#473C33]",
      text: "text-[#855B00] dark:text-[#FEC868]",
      icon: <Clock className="h-10 w-10 text-[#FEC868]" />,
      label: "Late Arrival",
      sub: "Your child arrived after morning attendance.",
    },
    LEAVE: {
      bg: "bg-sky-50 dark:bg-sky-950/20",
      border: "border-sky-200 dark:border-sky-900/40",
      badgeBg: "bg-sky-600 text-white",
      text: "text-sky-700 dark:text-sky-400",
      icon: <CalendarDays className="h-10 w-10 text-sky-500" />,
      label: "On Approved Leave",
      sub: "Your child's leave has been recorded.",
    },
    NOT_RECORDED: {
      bg: "bg-muted/40",
      border: "border-border",
      badgeBg: "bg-muted text-muted-foreground",
      text: "text-muted-foreground",
      icon: <AlertCircle className="h-10 w-10 text-muted-foreground" />,
      label: "Attendance Not Yet Taken",
      sub: "Today's register has not been submitted yet.",
    },
  };

  const holidayNotRecordedOverride =
    status === "NOT_RECORDED" &&
    (holidayStatus.status === "FULL_HOLIDAY" || holidayStatus.status === "WEEKLY_HOLIDAY")
      ? {
          bg: "bg-rose-50/70 dark:bg-rose-950/25",
          border: "border-rose-200 dark:border-rose-900/50",
          badgeBg: "bg-rose-600 text-white",
          text: "text-rose-700 dark:text-rose-300",
          icon: <CalendarOff className="h-10 w-10 text-rose-500" />,
          label:
            holidayStatus.status === "FULL_HOLIDAY"
              ? `Holiday Today — ${holidayStatus.title}`
              : "Weekly Holiday Today",
          sub:
            holidayStatus.status === "FULL_HOLIDAY"
              ? `${holidayStatus.scope === "CLASS" ? "Class holiday declared" : "Campus holiday declared"}. No classes scheduled today.`
              : "Based on madrassa weekly off settings, there are no classes today.",
        }
      : null;

  const cfg = holidayNotRecordedOverride || configs[status];
  const pct = summary.total > 0 ? Math.round((summary.present / summary.total) * 100) : null;

  return (
    <div className={`rounded-2xl ${cfg.bg} border ${cfg.border} p-5 sm:p-6 shadow-xs`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="shrink-0 mt-0.5">{cfg.icon}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${cfg.badgeBg}`}>
                {holidayNotRecordedOverride ? "Holiday" : "Today"}
              </span>
              <span className="text-xs text-muted-foreground font-medium">Daily Attendance</span>
              {holidayStatus.isHalfDay && (
                <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border-0 text-[10px] font-bold">
                  Half-Day: {holidayStatus.title} ({formatHalfDaySessionLabel(holidayStatus.halfDaySession)})
                </Badge>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">{cfg.label}</h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 max-w-md">{cfg.sub}</p>
          </div>
        </div>

        {summary.total > 0 && (
          <div className="flex items-center justify-between sm:justify-end gap-5 border-t sm:border-t-0 pt-3 sm:pt-0 border-border/60">
            <div className="text-center">
              <div className="text-2xl font-extrabold text-foreground">{pct}%</div>
              <div className="text-[11px] text-muted-foreground font-medium">This Year</div>
            </div>
            <div className="h-8 w-px bg-border/80" />
            <div className="text-center">
              <div className="text-2xl font-extrabold text-[#5A7224] dark:text-[#ABC270]">{summary.present}</div>
              <div className="text-[11px] text-muted-foreground font-medium">Present</div>
            </div>
            <div className="h-8 w-px bg-border/80" />
            <div className="text-center">
              <div className="text-2xl font-extrabold text-red-600 dark:text-red-400">{summary.absent}</div>
              <div className="text-[11px] text-muted-foreground font-medium">Absent</div>
            </div>
            <Link
              href="/parent/attendance"
              className="ml-2 p-2 rounded-xl bg-card border border-border hover:bg-muted text-foreground transition-all flex items-center justify-center shrink-0"
              title="Full Attendance History"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionCard({ title, icon, href, children }: { title: string; icon: React.ReactNode; href?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/70 bg-muted/20">
        <div className="flex items-center gap-2.5 font-bold text-sm text-foreground">
          {icon} <span>{title}</span>
        </div>
        {href && (
          <Link href={href} className="text-xs font-semibold text-primary flex items-center gap-1 hover:underline">
            View All <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function ParentDashboard() {
  const { userData, currentAcademicYear } = useAuthStore();

  const [children, setChildren] = useState<Student[]>([]);
  const [parentProfile, setParentProfile] = useState<Parent | null>(null);
  const [selectedChild, setSelectedChild] = useState<Student | null>(null);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  const fetchChildrenAndParent = useCallback(async () => {
    if (!userData?.madrassaId || !userData?.id) return;
    setLoadingChildren(true);
    try {
      let parentIdentifier = (userData as any).domainId;
      if (!parentIdentifier) {
        const authUid = userData.uid || userData.id;
        let parentDocs = await getDocs(
          query(
            collection(db, "parents"),
            where("madrassaId", "==", userData.madrassaId),
            where("userId", "==", authUid)
          )
        );
        if (parentDocs.empty && userData.email) {
          parentDocs = await getDocs(
            query(
              collection(db, "parents"),
              where("madrassaId", "==", userData.madrassaId),
              where("email", "==", userData.email.trim().toLowerCase())
            )
          );
        }
        if (!parentDocs.empty && parentDocs.docs[0]) {
          parentIdentifier = parentDocs.docs[0].id;
          updateDoc(doc(db, "users", userData.id), { domainId: parentIdentifier }).catch(() => {});
        } else {
          parentIdentifier = userData.id;
        }
      }
      const [students, fetchedParent] = await Promise.all([
        studentService.getStudentsByParent(userData.madrassaId, parentIdentifier),
        parentService.getParent(parentIdentifier).catch(() => null),
      ]);
      setChildren(students);
      setParentProfile(fetchedParent);
      if (students.length > 0 && students[0]) setSelectedChild(students[0]);
    } catch (e) {
      console.error("Failed to load children", e);
    } finally {
      setLoadingChildren(false);
    }
  }, [userData?.madrassaId, userData?.id, userData?.email, (userData as any)?.domainId]);

  // 1. Load children list & parent profile
  useEffect(() => {
    fetchChildrenAndParent();
  }, [fetchChildrenAndParent]);

  const loadDashboardData = useCallback(async (student: Student) => {
    if (!userData?.madrassaId) return;
    const madrassaId = userData.madrassaId;
    const studentId = student.studentId;

    setLoadingData(true);
    setData(null);

    try {
      let academicYearId = currentAcademicYear?.id;
      if (!academicYearId) {
        const { academicYearService } = await import("@/features/academic/services/academicYearService");
        const res = await academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1);
        if (res.years.length > 0 && res.years[0]) {
          academicYearId = res.years[0].id as string;
        } else {
          setLoadingData(false);
          return;
        }
      }
      const today = getTodayStr();

      const [
        attendanceDocs,
        todayAttDocs,
        feeDoc,
        homeworkRes,
        submissionsRes,
        resultsArr,
        noticesRes,
        classDoc,
        todayRoutineLog,
        classTimetable,
        attendanceSettings,
        calendarEvents,
      ] = await Promise.all([
        attendanceReportService.generateStudentAttendanceReport(madrassaId, studentId, academicYearId),
        getDocs(query(
          collection(db, "attendance"),
          where("madrassaId", "==", madrassaId),
          where("classId", "==", student.classId),
          where("date", "==", today)
        )),
        studentFeeService.getStudentFees(studentId, academicYearId),
        homeworkService.getHomeworks(madrassaId, academicYearId, { classId: student.classId, status: "PUBLISHED" }),
        submissionService
          .getStudentSubmissions(madrassaId, studentId, undefined, 200)
          .catch(() => ({ submissions: [] as HomeworkSubmission[] })),
        resultService.getStudentPublishedResults(madrassaId, academicYearId, [studentId]),
        noticeService.getNotices(
          madrassaId,
          { status: "PUBLISHED", targetRoles: ["PARENT"], classIds: [student.classId] },
          3
        ),
        classService.getClass(student.classId),
        getDocs(query(
          collection(db, "dailyRoutineLogs"),
          where("madrassaId", "==", madrassaId),
          where("studentId", "==", studentId),
          where("date", "==", today)
        )),
        timetableService.getClassTimetable(madrassaId, student.classId).catch(() => null),
        attendanceSettingsService.getAttendanceSettings(madrassaId).catch(() => null),
        calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
      ]);

      // Today's status
      let todayStatus: AttendanceStatus = "NOT_RECORDED";
      if (!todayAttDocs.empty && todayAttDocs.docs[0]) {
        const todayDoc = todayAttDocs.docs[0].data() as any;
        const rec = todayDoc.attendance?.[studentId];
        if (rec) {
          if (rec.status === "PRESENT") todayStatus = "PRESENT";
          else if (rec.status === "ABSENT") todayStatus = "ABSENT";
          else if (rec.status === "LEAVE") todayStatus = "LEAVE";
          else if (rec.status === "LATE") todayStatus = "LATE";
        }
      }

      // Attendance summary
      let totalDays = 0, presentDays = 0, absentDays = 0, leaveDays = 0;
      for (const doc of attendanceDocs) {
        const rec = doc.attendance?.[studentId];
        if (rec) {
          totalDays++;
          if (rec.status === "PRESENT") presentDays++;
          else if (rec.status === "ABSENT") absentDays++;
          else if (rec.status === "LEAVE") leaveDays++;
        }
      }

      // Pending homework (exclude already submitted or offline-checked homework)
      const submissionByHomework = new Map<string, HomeworkSubmission>();
      submissionsRes.submissions.forEach((s) => {
        submissionByHomework.set(s.homeworkId, s);
      });
      const nowDate = new Date();
      const pendingHomeworks: DashboardHomeworkItem[] = (homeworkRes.homeworks as unknown as Homework[])
        .filter((h) => {
          const sub = h.id ? submissionByHomework.get(h.id) : undefined;
          const isOfflineChecked =
            Array.isArray(h.offlineCheckedIds) && h.offlineCheckedIds.includes(studentId);
          const isResubmit = sub?.status === "RESUBMIT";

          // Already submitted (and not awaiting resubmit) or offline checked -> completed
          if ((sub && !isResubmit) || isOfflineChecked) return false;
          if (isResubmit) return true;
          if (!h.dueDate) return false;

          const dueDate = (h.dueDate as any).toDate
            ? (h.dueDate as any).toDate()
            : new Date(h.dueDate as any);
          return differenceInCalendarDays(dueDate, nowDate) >= 0;
        })
        .map((h) => {
          const sub = h.id ? submissionByHomework.get(h.id) : undefined;
          return {
            ...h,
            needsResubmit: sub?.status === "RESUBMIT",
          };
        })
        .slice(0, 4);

      // Latest result
      let latestResult: DashboardData["latestResult"] = null;
      if (resultsArr.length > 0) {
        const sorted = [...resultsArr].sort((a, b) => {
          const aT = (a as any).generatedAt?.toMillis?.() || 0;
          const bT = (b as any).generatedAt?.toMillis?.() || 0;
          return bT - aT;
        });
        const latest = sorted[0];
        if (latest) {
          try {
            const exam = await examService.getExam(latest.examId);
            if (exam) latestResult = { result: latest, exam };
          } catch { /* ignore */ }
        }
      }

      const todayDayKey = getTodayDayKey();
      const todayTimetable = classTimetable?.days?.[todayDayKey] || [];
      const weekendDays = attendanceSettings?.weekendDays ?? [0, 6];
      const todayHolidayStatus = resolveDayHolidayStatus({
        dateStr: today,
        classId: student.classId,
        events: calendarEvents,
        weekendDays,
      });
      const isTodayHoliday = todayHolidayStatus.isHoliday;

      setData({
        todayStatus,
        attendanceSummary: { total: totalDays, present: presentDays, absent: absentDays, leave: leaveDays },
        feeDueAmount: feeDoc?.dueAmount ?? 0,
        pendingHomeworks,
        latestResult,
        recentNotices: noticesRes.notices.slice(0, 3),
        className: classDoc?.name || "",
        todayRoutineSubmitted: todayRoutineLog && !todayRoutineLog.empty ? todayRoutineLog.docs.some(d => d.data().submitted) : false,
        todayTimetable,
        isTodayHoliday,
        todayHolidayStatus,
      });
    } catch (e) {
      console.error("Dashboard data error:", e);
    } finally {
      setLoadingData(false);
    }
  }, [userData?.madrassaId, currentAcademicYear?.id]);

  useEffect(() => {
    if (selectedChild) loadDashboardData(selectedChild);
  }, [selectedChild, loadDashboardData]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  const parentName = (userData as any)?.displayName || "Parent";

  if (loadingChildren) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-muted-foreground text-sm font-medium">Loading parent portal…</p>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8 text-center bg-card rounded-2xl border border-border max-w-md mx-auto my-12 shadow-xs">
        <GraduationCap className="h-14 w-14 text-muted-foreground opacity-40" />
        <h2 className="text-xl font-bold text-foreground">No Students Linked</h2>
        <p className="text-muted-foreground text-sm leading-relaxed">
          We couldn&apos;t find any student records linked to your mobile or email. Please contact the madrassa administration to link your student profile.
        </p>
      </div>
    );
  }

  const needsProfileCompletion =
    parentProfile?.profileCompleted === false ||
    children.some((c) => c.profileCompleted === false);

  if (needsProfileCompletion) {
    return (
      <div className="py-6 sm:py-10 px-2">
        <ParentOnboardingWizard
          mode="existing-auth"
          existingParent={parentProfile}
          existingStudents={children}
          authUid={userData?.uid || userData?.id}
          onCompleted={fetchChildrenAndParent}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">

      {/* ── Compact Parent Header & Student Switcher ── */}
      <div className="bg-card px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground capitalize">
              {greeting}, {parentName}
            </h1>
            <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/20 px-2 py-0 text-[11px] font-semibold">
              Parent Portal
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
            <CalendarDays className="h-3 w-3" /> 
            {format(new Date(), "EEEE, dd/MM/yyyy")}
          </p>
        </div>

        {/* Selected Child Pill / Dropdown */}
        {selectedChild && (
          <div className="flex items-center gap-2.5 p-1.5 sm:p-1.5 bg-muted/40 rounded-xl border border-border/80">
            <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {selectedChild.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 pr-1">
              <p className="text-xs font-bold text-foreground truncate capitalize">
                {selectedChild.name}
              </p>
              <p className="text-[11px] text-muted-foreground font-medium">
                {data?.className ? `Class ${data.className} • ` : ""}
                {isValidRollNumber(selectedChild.rollNumber) ? `Roll #${selectedChild.rollNumber} • ` : ""}
                Adm: {selectedChild.admissionNo || "—"}
              </p>
            </div>

            {children.length > 1 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="h-7 px-2 rounded-lg bg-card hover:bg-muted text-foreground border border-border transition-colors flex items-center gap-1 text-[11px] font-bold" title="Switch Student">
                    <span>Switch</span>
                    <ChevronDown className="h-3 w-3 opacity-60" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 p-1.5 rounded-xl">
                  {children.map(child => (
                    <DropdownMenuItem 
                      key={child.studentId} 
                      onClick={() => setSelectedChild(child)} 
                      className={`flex items-center gap-2.5 p-2 rounded-lg cursor-pointer ${
                        selectedChild.studentId === child.studentId ? 'bg-primary/10 font-bold text-primary' : ''
                      }`}
                    >
                      <User className="h-4 w-4 opacity-70" />
                      <span className="capitalize text-xs font-medium">{child.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Link
              href={`/parent/student/${selectedChild.studentId}`}
              className="h-7 w-7 rounded-lg bg-card flex items-center justify-center hover:bg-muted text-foreground transition-colors border border-border"
              title="Full Student Details"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>

      {loadingData ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground font-medium">Loading child information…</p>
        </div>
      ) : data ? (
        <div className="space-y-6">

          {/* ── 1. Today's Attendance Hero ── */}
          <AttendanceHeroCard
            status={data.todayStatus}
            summary={data.attendanceSummary}
            holidayStatus={data.todayHolidayStatus}
          />

          {/* ── 1b. Highlighted Today's Timetable Card ── */}
          <div className="rounded-2xl border-2 border-[#ABC270]/70 bg-gradient-to-br from-[#ABC270]/12 via-card to-[#FEC868]/10 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-[#ABC270]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#ABC270]/15">
              <div className="flex items-center gap-2.5 flex-wrap">
                <div className="w-9 h-9 rounded-xl bg-[#ABC270] text-[#473C33] flex items-center justify-center shrink-0 shadow-xs">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                      Today&apos;s Timetable
                    </h2>
                    <Badge className="bg-[#473C33] text-white dark:bg-[#ABC270] dark:text-[#201A15] border-0 text-[10px] font-bold px-2 py-0.5">
                      {format(new Date(), "EEEE")}
                    </Badge>
                    {data.className && (
                      <Badge variant="outline" className="text-[11px] font-semibold bg-background">
                        {data.className}
                      </Badge>
                    )}
                    {data.todayHolidayStatus.isHalfDay && (
                      <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border-0 text-[10px] font-bold">
                        Half-Day Holiday
                      </Badge>
                    )}
                    {data.todayHolidayStatus.status === "WORKING_DAY_OVERRIDE" && (
                      <Badge className="bg-teal-100 text-teal-900 dark:bg-teal-950/60 dark:text-teal-200 border-0 text-[10px] font-bold">
                        Special Working Day
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground font-medium">
                    {data.todayHolidayStatus.status === "FULL_HOLIDAY"
                      ? `Holiday — ${data.todayHolidayStatus.title}`
                      : data.todayTimetable.length > 0
                        ? `${data.todayTimetable.length} scheduled ${data.todayTimetable.length === 1 ? "period" : "periods"} today`
                        : data.isTodayHoliday
                          ? data.todayHolidayStatus.title
                          : "Class schedule for today"}
                  </p>
                </div>
              </div>

              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-8 rounded-xl text-xs font-bold bg-background border-[#ABC270]/60 hover:bg-[#ABC270]/20 self-start sm:self-auto"
              >
                <Link href="/timetable">
                  All Days & Download JPG
                  <ChevronRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            </div>

            <div className="p-4 sm:p-5">
              {data.todayHolidayStatus.status === "FULL_HOLIDAY" ? (
                <div className="py-6 text-center rounded-xl border border-dashed border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 px-4">
                  <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                    Holiday Today — {data.todayHolidayStatus.title}
                  </p>
                  <p className="text-xs text-rose-700/90 dark:text-rose-300 mt-1">
                    {data.todayHolidayStatus.description || "No classes scheduled today. View the full weekly timetable anytime."}
                  </p>
                </div>
              ) : data.todayTimetable.length === 0 ? (
                <div className="py-6 text-center rounded-xl border border-dashed border-border bg-background/70">
                  <p className="text-sm font-bold text-foreground">
                    {data.isTodayHoliday
                      ? `${data.todayHolidayStatus.title} — No Classes Today`
                      : "No Classes Scheduled Today"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {data.isTodayHoliday
                      ? "Enjoy your holiday! View the full weekly schedule anytime."
                      : "Check the full weekly timetable to view upcoming days."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {data.todayTimetable.map((slot, idx) => {
                    const isLive = isTimeCurrentlyActive(slot.startTime, slot.endTime);
                    return (
                      <div
                        key={slot.id || idx}
                        className={`rounded-xl border p-3.5 transition-all ${
                          slot.isBreak
                            ? "bg-[#FEC868]/15 border-[#FEC868]/60"
                            : isLive
                              ? "bg-[#ABC270]/20 border-[#ABC270] ring-2 ring-[#ABC270]/40"
                              : "bg-card border-border"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              slot.isBreak
                                ? "bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868]"
                                : "bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          </span>
                          {isLive && (
                            <Badge className="bg-[#5A7224] text-white border-0 text-[10px] font-bold px-2 py-0">
                              Live Now
                            </Badge>
                          )}
                        </div>
                        <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
                          {slot.isBreak && <Coffee className="h-3.5 w-3.5 text-[#D4971C] shrink-0" />}
                          <span className="truncate">{slot.subjectName}</span>
                        </p>
                        {(slot.teacherName || slot.room) && (
                          <p className="text-xs text-muted-foreground font-medium mt-1 truncate">
                            {[slot.teacherName, slot.room].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── 2. Two Key Action Cards: Fees & Routine ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {/* Fees Card: High contrast & clean button */}
            <div className={`bg-card p-5 rounded-2xl border shadow-xs flex flex-col justify-between ${
              data.feeDueAmount > 0 ? "border-red-200 dark:border-red-900/50" : "border-border"
            }`}>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Fees & Dues</span>
                  <p className={`mt-1.5 text-3xl font-extrabold ${
                    data.feeDueAmount > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"
                  }`}>
                    {data.feeDueAmount > 0 ? `₹${data.feeDueAmount.toLocaleString("en-IN")}` : "All Clear ✓"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground font-medium">
                    {data.feeDueAmount > 0 ? "Pending outstanding balance" : "All school fees are paid up to date"}
                  </p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  data.feeDueAmount > 0 
                    ? 'bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400' 
                    : 'bg-[#ABC270]/25 text-[#5A7224] dark:text-[#ABC270]'
                }`}>
                  <CreditCard className="h-5 w-5" />
                </div>
              </div>

              <div className="pt-3 border-t border-border/60">
                <Button 
                  asChild 
                  className={`w-full min-h-[42px] font-bold rounded-xl ${
                    data.feeDueAmount > 0 
                      ? 'bg-red-600 hover:bg-red-700 text-white dark:bg-red-600 dark:hover:bg-red-700 dark:text-white shadow-xs' 
                      : 'border-border text-foreground hover:bg-muted'
                  }`}
                  variant={data.feeDueAmount > 0 ? "default" : "outline"}
                >
                  <Link href="/parent/fees">
                    {data.feeDueAmount > 0 ? "Pay Now & View Receipt" : "View Fee History"}
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Daily Routine Card */}
            <div className="bg-card p-5 rounded-2xl border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Daily Routine Log</span>
                  <p className="mt-1.5 text-3xl font-extrabold text-foreground">
                    {data.todayRoutineSubmitted ? "Completed ✓" : "Pending"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground font-medium">
                    {data.todayRoutineSubmitted ? "Today's home prayers & routine logged" : "Submit today's prayers and study log"}
                  </p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  data.todayRoutineSubmitted 
                    ? 'bg-[#ABC270]/25 text-[#5A7224] dark:text-[#ABC270]' 
                    : 'bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868]'
                }`}>
                  {data.todayRoutineSubmitted ? <CheckCircle2 className="h-5 w-5" /> : <ListTodo className="h-5 w-5" />}
                </div>
              </div>

              <div className="pt-3 border-t border-border/60">
                <Button 
                  asChild 
                  className={`w-full min-h-[42px] font-bold rounded-xl ${
                    !data.todayRoutineSubmitted 
                      ? 'bg-[#FEC868] hover:bg-[#f0bb5b] text-[#473C33]' 
                      : 'border-border text-foreground hover:bg-muted'
                  }`}
                  variant={!data.todayRoutineSubmitted ? "default" : "outline"}
                >
                  <Link href="/parent/routines">
                    {data.todayRoutineSubmitted ? "View Today's Routine" : "Submit Routine Log"}
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Link>
                </Button>
              </div>
            </div>

          </div>

          {/* ── 3. Bottom Grid: Homework, Results, Notices, Quick Access ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

            {/* Pending Homework */}
            <SectionCard
              title="Assigned Homework"
              icon={<BookOpen className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270]" />}
              href="/parent/homework"
            >
              {data.pendingHomeworks.length === 0 ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-8 w-8 text-[#5A7224] dark:text-[#ABC270] mx-auto mb-2 opacity-80" />
                  <p className="text-sm font-bold text-foreground">No Pending Homework</p>
                  <p className="text-xs text-muted-foreground mt-0.5">All homework assignments are completed.</p>
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {data.pendingHomeworks.map((hw: any) => {
                    const dueDate = hw.dueDate?.toDate
                      ? hw.dueDate.toDate()
                      : new Date(hw.dueDate);
                    const daysLeft = differenceInCalendarDays(dueDate, new Date());
                    const isResubmit = Boolean(hw.needsResubmit);
                    return (
                      <Link 
                        key={hw.id} 
                        href={`/parent/homework/${hw.id}${selectedChild?.studentId ? `?studentId=${selectedChild.studentId}` : ""}`} 
                        className="flex items-start justify-between gap-3 py-3 hover:bg-muted/30 px-2 rounded-xl transition-colors group"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-foreground truncate group-hover:text-primary">{hw.title}</p>
                          <p className="text-xs text-muted-foreground font-medium">{hw.subjectName || hw.subject || "General"}</p>
                        </div>
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          isResubmit || daysLeft <= 1 ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                          : daysLeft <= 3 ? "bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868]"
                          : "bg-muted text-muted-foreground"
                        }`}>
                          {isResubmit
                            ? "Resubmit"
                            : daysLeft <= 0
                              ? "Due Today"
                              : daysLeft === 1
                                ? "Due Tomorrow"
                                : `${daysLeft}d left`}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            {/* Latest Exam Result */}
            <SectionCard
              title="Exam Results"
              icon={<Trophy className="h-4 w-4 text-[#FDA769]" />}
              href="/parent/results"
            >
              {!data.latestResult ? (
                <div className="text-center py-8">
                  <Trophy className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm font-bold text-foreground">No Exam Results Yet</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Published exam marks will appear here.</p>
                </div>
              ) : (() => {
                const studentId = selectedChild?.studentId || "";
                const sResult = data.latestResult.result.students[studentId];
                const isPassed = sResult?.resultStatus === "PASS";
                return (
                  <div className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <p className="font-bold text-sm text-foreground">{data.latestResult.exam.name}</p>
                        <p className="text-xs text-muted-foreground font-medium mt-0.5">
                          {data.latestResult.exam.examType} · {format(data.latestResult.exam.startDate.toDate(), "MMM yyyy")}
                        </p>
                      </div>
                      <Badge className={`border-0 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        isPassed 
                          ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]" 
                          : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                      }`}>
                        {isPassed ? "PASSED" : "FAILED"}
                      </Badge>
                    </div>
                    {sResult && (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/60 text-center">
                        <div className="bg-card p-2 rounded-lg border border-border/50">
                          <p className="text-muted-foreground text-[10px] font-bold uppercase">Marks</p>
                          <p className="font-extrabold text-sm text-foreground mt-0.5">{sResult.obtainedMarks}/{sResult.totalMarks}</p>
                        </div>
                        <div className="bg-card p-2 rounded-lg border border-border/50">
                          <p className="text-muted-foreground text-[10px] font-bold uppercase">Percentage</p>
                          <p className="font-extrabold text-sm text-foreground mt-0.5">{sResult.percentage?.toFixed(1)}%</p>
                        </div>
                        <div className="bg-card p-2 rounded-lg border border-border/50">
                          <p className="text-muted-foreground text-[10px] font-bold uppercase">Grade</p>
                          <p className="font-extrabold text-sm text-foreground mt-0.5">{sResult.grade || "—"}</p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </SectionCard>

            {/* Notices */}
            <SectionCard
              title="Notices & Announcements"
              icon={<Bell className="h-4 w-4 text-[#FDA769]" />}
            >
              {data.recentNotices.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm font-medium">
                  No new announcements at this time.
                </div>
              ) : (
                <div className="divide-y divide-border/60">
                  {data.recentNotices.map(notice => (
                    <button
                      key={notice.id}
                      type="button"
                      onClick={() => setSelectedNotice(notice)}
                      className="w-full text-left py-3 px-2 -mx-2 rounded-xl first:pt-2 last:pb-2 hover:bg-muted/50 transition-colors cursor-pointer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ABC270]"
                    >
                      <p className="text-sm font-bold text-foreground leading-snug">{notice.title}</p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">{notice.description}</p>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        {notice.publishedAt ? (
                          <p className="text-[11px] font-semibold text-muted-foreground/80 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {format((notice.publishedAt as any).toDate?.() || new Date(notice.publishedAt as any), "dd/MM/yyyy")}
                          </p>
                        ) : <span />}
                        <span className="text-[11px] font-semibold text-[#5A7224] dark:text-[#ABC270] flex items-center gap-0.5">
                          Read full <ChevronRight className="h-3 w-3" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </SectionCard>
            <NoticeDetailDialog
              notice={selectedNotice}
              open={Boolean(selectedNotice)}
              onOpenChange={(open) => {
                if (!open) setSelectedNotice(null);
              }}
            />

            {/* Quick Links Menu */}
            <SectionCard title="Quick Access" icon={<Home className="h-4 w-4 text-muted-foreground" />}>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: "Attendance", href: "/parent/attendance", icon: <CalendarDays className="h-4 w-4" />, color: "text-[#5A7224] dark:text-[#ABC270] bg-[#ABC270]/20" },
                  { label: "Pay Fees", href: "/parent/fees", icon: <CreditCard className="h-4 w-4" />, color: "text-[#B84E00] dark:text-[#FDA769] bg-[#FDA769]/20" },
                  { label: "Homework", href: "/parent/homework", icon: <BookOpen className="h-4 w-4" />, color: "text-[#855B00] dark:text-[#FEC868] bg-[#FEC868]/25" },
                  { label: "Exam Results", href: "/parent/results", icon: <Trophy className="h-4 w-4" />, color: "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30" },
                  { label: "Daily Routine", href: "/parent/routines", icon: <ListTodo className="h-4 w-4" />, color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30" },
                  { label: "Timetable", href: "/timetable", icon: <CalendarClock className="h-4 w-4" />, color: "text-[#5A7224] dark:text-[#ABC270] bg-[#ABC270]/20" },
                  { label: "Calendar", href: "/calendar", icon: <CalendarDays className="h-4 w-4" />, color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30" },
                  { label: "Apply Leave", href: "/parent/leave", icon: <CalendarDays className="h-4 w-4" />, color: "text-slate-600 dark:text-slate-400 bg-muted" },
                ].map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors border border-border group min-h-[48px]"
                  >
                    <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${item.color}`}>
                      {item.icon}
                    </div>
                    <span className="text-xs font-bold text-foreground group-hover:text-primary truncate">{item.label}</span>
                  </Link>
                ))}
              </div>
            </SectionCard>

          </div>
        </div>
      ) : null}
    </div>
  );
}
