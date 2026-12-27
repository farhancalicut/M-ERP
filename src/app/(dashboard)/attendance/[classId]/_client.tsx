"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { Attendance, CalendarEvent, Class, DailyAttendanceRecord, LeaveRequest } from "@/types/schema";
import { Student } from "@/features/students/types";
import { sortStudentsByRoll } from "@/features/students/utils/rollNumberUtils";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { leaveService } from "@/features/leave/services/leaveService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  formatHalfDaySessionLabel,
  ResolvedDayHolidayStatus,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { AttendanceForm } from "@/features/attendance/components/AttendanceForm";
import { AttendanceStatusBadge } from "@/features/attendance/components/AttendanceStatusBadge";
import { AttendanceLockDialog } from "@/features/attendance/components/AttendanceLockDialog";
import {
  AbsentWhatsAppModal,
  AbsentStudentItem,
} from "@/features/attendance/components/AbsentWhatsAppModal";
import { Button } from "@/components/ui/button";
import { AlertCircle, Ban, CalendarOff, MessageCircle, Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { LockIcon, UnlockIcon, ArrowLeftIcon } from "lucide-react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import Link from "next/link";

export default function AttendanceMarkingPage({ params }: { params: { classId: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dateStr = searchParams.get("date");
  
  const { userData, madrassa } = useAuthStore();
  const currentAcademicYear = useAuthStore(state => state.currentAcademicYear);
  const madrassaId = userData?.madrassaId;
  const user = userData;
  
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [cls, setCls] = useState<Class | null>(null);
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [approvedLeaves, setApprovedLeaves] = useState<Record<string, LeaveRequest>>({});
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [absentModalOpen, setAbsentModalOpen] = useState(false);
  const [absentStudentsForModal, setAbsentStudentsForModal] = useState<AbsentStudentItem[]>([]);
  const [navigateAfterModal, setNavigateAfterModal] = useState(false);

  useEffect(() => {
    if (!madrassaId || !currentAcademicYear || !user || !dateStr) return;

    const loadData = async () => {
      try {
        setLoading(true);
        
        // 1. Verify class exists, get settings, approved student leaves, and calendar events
        const [classData, settingsData, approvedLeaveMap, fetchedCalendarEvents] = await Promise.all([
          classService.getClass(params.classId),
          attendanceSettingsService.getAttendanceSettings(madrassaId),
          leaveService
            .getApprovedStudentLeavesForDate(madrassaId, params.classId, dateStr)
            .catch(() => ({} as Record<string, LeaveRequest>)),
          calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
        ]);
        
        if (!classData) {
          toast.error("Class not found");
          router.push("/attendance");
          return;
        }
        setCls(classData);
        setSettings(settingsData);
        setApprovedLeaves(approvedLeaveMap);
        setCalendarEvents(fetchedCalendarEvents);

        const holidayCheck = resolveDayHolidayStatus({
          dateStr,
          classId: params.classId,
          events: fetchedCalendarEvents,
          weekendDays: settingsData?.weekendDays ?? [0, 6],
        });

        // 2. Fetch or Initialize Attendance Document (do NOT initialize if blocked by full-day holiday)
        let doc = await attendanceService.getAttendance(madrassaId, params.classId, dateStr);
        if (!doc && !holidayCheck.isAttendanceBlocked) {
          // Verify permissions before creating
          if (!attendanceService.canEditAttendance(dateStr, user.role, settingsData || undefined)) {
            toast.error("You cannot create attendance for this date.");
            router.push("/attendance");
            return;
          }
          
          doc = await attendanceService.initializeDraft(
            madrassaId,
            currentAcademicYear.id,
            params.classId,
            dateStr,
            user.uid,
            user.role,
            settingsData || undefined,
            approvedLeaveMap,
            fetchedCalendarEvents
          );
        }
        
        setAttendance(doc);

        if (!doc) {
          setStudents([]);
          return;
        }

        // 3. Fetch Students for this attendance doc.
        // When unlocked, also merge active class students so newly admitted students
        // appear immediately even if a draft was initialized earlier.
        const snapshotIds = doc.studentIds || [];
        if (!doc.locked) {
          const activeClassRes = await studentService.searchStudents(
            madrassaId,
            { classId: params.classId, status: "ACTIVE" },
            500
          );
          const mergedById = new Map<string, Student>();
          activeClassRes.students.forEach((s) => {
            mergedById.set(s.studentId, s);
          });

          const missingRecordedIds = snapshotIds.filter(
            (id) => !mergedById.has(id) && Boolean(doc.attendance?.[id])
          );
          if (missingRecordedIds.length > 0) {
            const extraStudents = await studentService.getStudentsByIds(
              madrassaId,
              missingRecordedIds
            );
            extraStudents.forEach((s) => {
              if (s.status !== "DELETED") {
                mergedById.set(s.studentId, s);
              }
            });
          }

          setStudents(sortStudentsByRoll(Array.from(mergedById.values())));
        } else if (snapshotIds.length > 0) {
          const loadedStudents = await studentService.getStudentsByIds(madrassaId, snapshotIds);
          setStudents(sortStudentsByRoll(loadedStudents));
        } else {
          setStudents([]);
        }
        
      } catch (error: unknown) {
        console.error("Failed to load attendance:", error);
        toast.error((error instanceof Error ? error.message : "") || "Failed to load attendance");
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, [madrassaId, currentAcademicYear, user, params.classId, dateStr, router]);

  if (!dateStr) {
    return <div>Missing date parameter</div>;
  }

  const holidayStatus: ResolvedDayHolidayStatus = resolveDayHolidayStatus({
    dateStr,
    classId: params.classId,
    events: calendarEvents,
    weekendDays: settings?.weekendDays ?? [0, 6],
  });

  const canEdit = user ? attendanceService.canEditAttendance(dateStr, user.role, settings || undefined) : false;
  const isWeekend = holidayStatus.status === "WEEKLY_HOLIDAY";
  const isHolidayBlocked = holidayStatus.isAttendanceBlocked;
  const isLocked = attendance?.locked || false;
  const isReadOnly = isLocked || isHolidayBlocked || !canEdit;
  
  const isPrincipalOrAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'MANAGEMENT' || user?.role === 'PRINCIPAL';

  const handleSaveDraft = async (records: Record<string, DailyAttendanceRecord>) => {
    if (!user || !attendance) return;
    const userId = user.uid || (user as any).id || "SYSTEM";
    try {
      setIsSubmitting(true);
      await attendanceService.saveDraft(
        params.classId,
        dateStr,
        records,
        userId,
        user.role
      );
      toast.success("Draft saved successfully", {
        description: "Attendance draft has been saved.",
      });
      // Update local state
      setAttendance(prev => prev ? { ...prev, attendance: records } : null);
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to save draft");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (records: Record<string, DailyAttendanceRecord>) => {
    if (!user || !attendance) return;
    const userId = user.uid || (user as any).id || "SYSTEM";
    try {
      setIsSubmitting(true);
      await attendanceService.submitAttendance(
        params.classId,
        dateStr,
        records,
        userId,
        user.role
      );
      toast.success("Attendance submitted successfully", {
        description: cls?.name ? `Attendance recorded for ${cls.name}.` : "Attendance has been recorded.",
      });

      const absentList: AbsentStudentItem[] = students
        .filter((s) => {
          const sid = s.studentId || (s as unknown as { id?: string }).id || "";
          return records[sid]?.status === "ABSENT";
        })
        .map((s) => ({
          studentId: s.studentId || (s as unknown as { id?: string }).id || "",
          name: s.name,
          ...(s.admissionNo ? { admissionNo: s.admissionNo } : {}),
          ...(s.parentId ? { parentId: s.parentId } : {}),
        }));

      setAttendance((prev) =>
        prev ? { ...prev, status: "SUBMITTED", attendance: records } : null
      );

      if (absentList.length > 0) {
        setAbsentStudentsForModal(absentList);
        setNavigateAfterModal(true);
        setAbsentModalOpen(true);
        setIsSubmitting(false);
        return;
      }

      router.push(`/attendance?date=${dateStr}`);
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to submit attendance");
      setIsSubmitting(false);
    }
  };

  const savedAbsentCount = Object.values(attendance?.attendance || {}).filter(
    (r) => r.status === "ABSENT"
  ).length;

  const handleOpenSavedAbsentees = () => {
    const recMap = attendance?.attendance || {};
    const absentList: AbsentStudentItem[] = students
      .filter((s) => {
        const sid = s.studentId || (s as unknown as { id?: string }).id || "";
        return recMap[sid]?.status === "ABSENT";
      })
      .map((s) => ({
        studentId: s.studentId || (s as unknown as { id?: string }).id || "",
        name: s.name,
        ...(s.admissionNo ? { admissionNo: s.admissionNo } : {}),
        ...(s.parentId ? { parentId: s.parentId } : {}),
      }));
    setAbsentStudentsForModal(absentList);
    setNavigateAfterModal(false);
    setAbsentModalOpen(true);
  };

  const handleToggleLock = async () => {
    if (!user || !attendance) return;
    const userId = user.uid || (user as any).id || "SYSTEM";
    try {
      setIsSubmitting(true);
      if (isLocked) {
        await attendanceService.unlockAttendance(params.classId, dateStr, userId, user.role);
        toast.success("Attendance unlocked");
      } else {
        await attendanceService.lockAttendance(params.classId, dateStr, userId, user.role);
        toast.success("Attendance locked");
      }
      setLockDialogOpen(false);
      
      const updated = await attendanceService.getAttendance(madrassaId!, params.classId, dateStr);
      setAttendance(updated);
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to modify lock status");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 max-w-7xl mx-auto py-12">
        <div className="relative flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
        </div>
        <div className="text-center space-y-1">
          <p className="font-semibold text-base text-foreground">Loading Class Attendance...</p>
          <p className="text-xs text-muted-foreground">Fetching student records and daily draft</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href={`/attendance?date=${dateStr}`}>
              <ArrowLeftIcon className="w-4 h-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight">Attendance: {cls?.name}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{format(parseISO(dateStr), 'EEEE, dd/MM/yyyy')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          {attendance && <AttendanceStatusBadge status={attendance.status} />}
          {attendance && (attendance.status === "SUBMITTED" || attendance.status === "LOCKED") && savedAbsentCount > 0 && (
            <Button
              type="button"
              size="sm"
              onClick={handleOpenSavedAbsentees}
              className="rounded-xl bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold"
            >
              <MessageCircle className="w-4 h-4 mr-1.5" />
              Notify Absentees ({savedAbsentCount})
            </Button>
          )}
          {isPrincipalOrAdmin && attendance && (
            <Button 
              size="sm"
              variant={isLocked ? "default" : "destructive"} 
              onClick={() => setLockDialogOpen(true)}
              className="rounded-xl"
            >
              {isLocked ? (
                <><UnlockIcon className="w-4 h-4 mr-1.5" /> Unlock</>
              ) : (
                <><LockIcon className="w-4 h-4 mr-1.5" /> Lock</>
              )}
            </Button>
          )}
        </div>
      </div>

      {isHolidayBlocked && (
        <div className="p-5 bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Ban className="w-6 h-6 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-bold text-base">
                Attendance Blocked — {holidayStatus.title}
              </p>
              <p className="text-sm mt-1 opacity-90">
                {holidayStatus.scope === "CLASS" ? "This class has a declared full-day holiday" : "The campus has a declared full-day holiday"} on{" "}
                {format(parseISO(dateStr), "dd/MM/yyyy")}. Attendance cannot be marked or edited.
              </p>
              {holidayStatus.description && (
                <p className="text-xs mt-1.5 opacity-80">{holidayStatus.description}</p>
              )}
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="rounded-xl shrink-0 bg-background">
            <Link href={`/attendance?date=${dateStr}`}>Back to Attendance</Link>
          </Button>
        </div>
      )}

      {holidayStatus.isHalfDay && (
        <div className="p-4 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 border border-amber-200 dark:border-amber-800 rounded-xl flex items-start gap-3">
          <CalendarOff className="w-5 h-5 mr-0.5 mt-0.5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold text-sm">
              Half-Day Holiday — {holidayStatus.title}
            </p>
            <p className="text-xs sm:text-sm mt-0.5">
              {formatHalfDaySessionLabel(holidayStatus.halfDaySession)}. Attendance marking is open for the active session.
            </p>
          </div>
        </div>
      )}

      {holidayStatus.status === "WORKING_DAY_OVERRIDE" && (
        <div className="p-4 bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200 border border-teal-200 dark:border-teal-800 rounded-xl flex items-start gap-3">
          <Sparkles className="w-5 h-5 mt-0.5 shrink-0 text-teal-600" />
          <div>
            <p className="font-bold text-sm">Special Working Day — {holidayStatus.title}</p>
            <p className="text-xs sm:text-sm mt-0.5">
              Declared as an active working day in Madrassa Calendar, overriding the regular weekly off.
            </p>
          </div>
        </div>
      )}

      {isWeekend && (
        <div className="p-4 bg-amber-50 text-amber-800 border border-amber-200 rounded-md flex items-start">
          <AlertCircle className="w-5 h-5 mr-3 mt-0.5 shrink-0" />
          <div>
            <p className="font-medium">Weekend Warning</p>
            <p className="text-sm mt-1">This date falls on a weekend based on your configuration. Proceed carefully.</p>
          </div>
        </div>
      )}

      {!canEdit && !isPrincipalOrAdmin && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 text-yellow-800 dark:text-yellow-200 p-4 rounded-md border border-yellow-200 dark:border-yellow-800">
          You do not have permission to edit attendance for this date.
        </div>
      )}

      {attendance && (
        <AttendanceForm
          key={`${attendance.id}_${students.length}_${Object.keys(approvedLeaves).length}`}
          attendance={attendance}
          students={students}
          approvedLeaves={approvedLeaves}
          onSaveDraft={handleSaveDraft}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          disabled={isReadOnly}
        />
      )}

      <AttendanceLockDialog
        open={lockDialogOpen}
        onOpenChange={setLockDialogOpen}
        isLocked={isLocked}
        date={format(parseISO(dateStr), 'dd/MM/yyyy')}
        onConfirm={handleToggleLock}
        isLoading={isSubmitting}
      />

      {madrassaId && (
        <AbsentWhatsAppModal
          open={absentModalOpen}
          onOpenChange={setAbsentModalOpen}
          madrassaId={madrassaId}
          madrassaName={madrassa?.name}
          classId={params.classId}
          className={cls?.name || "Class"}
          dateStr={dateStr}
          absentStudents={absentStudentsForModal}
          onDone={navigateAfterModal ? () => router.push(`/attendance?date=${dateStr}`) : undefined}
        />
      )}
    </div>
  );
}
