"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import {
  CalendarClock,
  CalendarOff,
  ChevronDown,
  Clock,
  Coffee,
  Copy,
  Download,
  Edit2,
  GraduationCap,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";

import { db } from "@/lib/firebase/firestore";
import { useAuthStore } from "@/stores/authStore";
import { CalendarEvent, Class, ClassTimetable, Subject, TimetableDayKey, TimetableSlot, User } from "@/types/schema";
import { Student } from "@/features/students/types";
import { formatDate } from "@/utils/date";
import { classService } from "@/features/academic/services/classService";
import { subjectService } from "@/features/academic/services/subjectService";
import { staffService } from "@/features/staff/services/staffService";
import { studentService } from "@/features/students/services/studentService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  formatHalfDaySessionLabel,
  resolveDayHolidayStatus,
} from "@/features/calendar/utils/holidayUtils";
import { toDateKey } from "@/features/calendar/utils/hijri";
import { userService } from "@/features/auth/services/userService";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import {
  createEmptyDays,
  formatTime12h,
  getTodayDayKey,
  isTimeCurrentlyActive,
  TIMETABLE_DAYS,
  timetableService,
} from "@/features/timetable/services/timetableService";
import { downloadTimetableAsJpg } from "@/features/timetable/utils/exportTimetableJpg";
import { TimetableSlotDialog } from "@/features/timetable/components/TimetableSlotDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type ViewMode = "ALL_DAYS" | "DAY_VIEW";

export function TimetableClient() {
  const { userData, madrassa } = useAuthStore();
  const role = userData?.role;
  const madrassaId = userData?.madrassaId || "";
  const userId = userData?.uid || userData?.id || "";

  const isParent = role === "PARENT";
  const isTeacher = role === "TEACHER";
  const canManage = role === "PRINCIPAL" || role === "MANAGEMENT" || role === "TEACHER";

  const todayDayKey = useMemo(() => getTodayDayKey(), []);

  // Classes / Children selection
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [children, setChildren] = useState<Student[]>([]);
  const [selectedChild, setSelectedChild] = useState<Student | null>(null);

  // Reference data
  const [allSubjects, setAllSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [weekendDays, setWeekendDays] = useState<number[]>([0, 6]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);

  // Timetable state
  const [timetable, setTimetable] = useState<ClassTimetable | null>(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingTable, setLoadingTable] = useState(false);

  // UI view state
  const [viewMode, setViewMode] = useState<ViewMode>("ALL_DAYS");
  const [activeDay, setActiveDay] = useState<TimetableDayKey>(todayDayKey);

  // Editor modal state
  const [slotDialogOpen, setSlotDialogOpen] = useState(false);
  const [dialogDay, setDialogDay] = useState<TimetableDayKey>(todayDayKey);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);

  // Initial load: classes (or parent's children) + subjects + teachers + weekendDays
  useEffect(() => {
    if (!madrassaId || !userData) return;

    async function init() {
      setLoadingInit(true);
      try {
        const [attendanceRes, eventsRes] = await Promise.all([
          attendanceSettingsService
            .getAttendanceSettings(madrassaId)
            .catch(() => null),
          calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
        ]);
        if (attendanceRes?.weekendDays) {
          setWeekendDays(attendanceRes.weekendDays);
        }
        setCalendarEvents(eventsRes);

        if (isParent) {
          let parentIdentifier = (userData as any).domainId;
          if (!parentIdentifier) {
            const parentQ = query(
              collection(db, "parents"),
              where("email", "==", userData!.email)
            );
            const parentSnap = await getDocs(parentQ);
            if (!parentSnap.empty && parentSnap.docs[0]) {
              parentIdentifier = parentSnap.docs[0].id;
              updateDoc(doc(db, "users", userData!.id!), {
                domainId: parentIdentifier,
              }).catch(() => {});
            } else {
              parentIdentifier = userData!.id;
            }
          }

          const students = await studentService.getStudentsByParent(
            madrassaId,
            parentIdentifier
          );
          setChildren(students);

          if (students.length > 0 && students[0]) {
            const childClassIds = Array.from(
              new Set(students.map((s) => s.classId).filter(Boolean))
            );
            const classDocs = await Promise.all(
              childClassIds.map((cid) => classService.getClass(cid).catch(() => null))
            );
            const validClasses = classDocs.filter((c): c is Class => !!c);
            setClasses(validClasses);
            setSelectedChild(students[0]);
            setSelectedClassId(students[0].classId);
          }
        } else {
          const [classRes, subjectRes, staffList] = await Promise.all([
            classService.getClasses(madrassaId, "ACTIVE", undefined, 150),
            subjectService.getSubjects(madrassaId, "ACTIVE", undefined, 100),
            staffService.getStaffMembers(madrassaId).catch(() => [] as User[]),
          ]);

          let availableClasses = classRes.classes || [];
          if (isTeacher) {
            const assigned = new Set(userData?.assignedClassIds || []);
            availableClasses = availableClasses.filter(
              (c) => c.id && (assigned.has(c.id) || c.classTeacherId === userId)
            );
          }

          setClasses(availableClasses);
          setAllSubjects(subjectRes.subjects || []);
          setTeachers(staffList);

          if (availableClasses.length > 0 && availableClasses[0]?.id) {
            setSelectedClassId(availableClasses[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to initialize timetable:", err);
        toast.error("Failed to load classes for timetable");
      } finally {
        setLoadingInit(false);
      }
    }

    init();
  }, [madrassaId, userData, isParent, isTeacher]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || null,
    [classes, selectedClassId]
  );

  const todayDateKey = useMemo(() => toDateKey(new Date()), []);
  const todayHolidayStatus = useMemo(
    () =>
      resolveDayHolidayStatus({
        dateStr: todayDateKey,
        ...(selectedClassId ? { classId: selectedClassId } : {}),
        events: calendarEvents,
        weekendDays,
      }),
    [todayDateKey, selectedClassId, calendarEvents, weekendDays]
  );

  // Filter subjects applicable to the selected class (fallback to all if none mapped)
  const classSubjects = useMemo(() => {
    if (!selectedClassId) return allSubjects;
    const mapped = allSubjects.filter(
      (s) => !s.classIds || s.classIds.length === 0 || s.classIds.includes(selectedClassId)
    );
    return mapped.length > 0 ? mapped : allSubjects;
  }, [allSubjects, selectedClassId]);

  const loadTimetable = useCallback(async () => {
    if (!madrassaId || !selectedClassId) {
      setTimetable(null);
      return;
    }
    setLoadingTable(true);
    try {
      const docData = await timetableService.getClassTimetable(
        madrassaId,
        selectedClassId
      );
      setTimetable(docData);
    } catch (err) {
      console.error("Failed to fetch class timetable:", err);
      toast.error("Failed to load timetable");
    } finally {
      setLoadingTable(false);
    }
  }, [madrassaId, selectedClassId]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const effectiveDays = useMemo(
    () => timetable?.days || createEmptyDays(),
    [timetable]
  );

  const weekendSet = useMemo(() => new Set(weekendDays), [weekendDays]);

  const totalPeriodsCount = useMemo(
    () =>
      Object.values(effectiveDays).reduce((sum, list) => sum + list.length, 0),
    [effectiveDays]
  );

  const handleSaveSlot = async (
    slot: TimetableSlot,
    applyToDays: TimetableDayKey[]
  ) => {
    if (!madrassaId || !selectedClassId || !selectedClass) return;

    const updatedDays: Record<TimetableDayKey, TimetableSlot[]> = {
      ...createEmptyDays(),
      ...effectiveDays,
    };

    applyToDays.forEach((dayKey) => {
      const existing = [...(updatedDays[dayKey] || [])];
      if (editingSlot) {
        const idx = existing.findIndex((s) => s.id === editingSlot.id);
        if (idx >= 0) {
          existing[idx] = slot;
        } else {
          existing.push(slot);
        }
      } else {
        existing.push({
          ...slot,
          id: `${slot.id}-${dayKey}`,
        });
      }
      existing.sort((a, b) => a.startTime.localeCompare(b.startTime));
      updatedDays[dayKey] = existing;
    });

    try {
      const saved = await timetableService.saveClassTimetable(
        madrassaId,
        selectedClassId,
        selectedClass.name,
        updatedDays,
        userId
      );
      setTimetable(saved);
      toast.success(
        editingSlot
          ? "Period updated"
          : applyToDays.length > 1
            ? `Period added to ${applyToDays.length} days`
            : "Period added"
      );
    } catch (err: any) {
      console.error("Failed to save timetable:", err);
      const isPermDenied =
        err?.code === "permission-denied" ||
        String(err?.message || "").toLowerCase().includes("permission");

      if (isPermDenied && madrassaId && userId) {
        try {
          const [freshUser, freshMadrassa] = await Promise.all([
            userService.getCurrentUser(userId).catch(() => null),
            madrassaService.getMadrassaById(madrassaId).catch(() => null),
          ]);
          const expiryDate = freshMadrassa?.subscriptionExpiry?.toDate?.();
          const isExpired = expiryDate ? expiryDate.getTime() < Date.now() : false;

          console.error("Timetable permission diagnostic:", {
            role: freshUser?.role || role,
            userStatus: freshUser?.status,
            isActive: freshUser?.isActive,
            subStatus: freshUser?.subscriptionStatus,
            userMadrassaId: freshUser?.madrassaId,
            targetMadrassaId: madrassaId,
            selectedClassId,
            assignedClassIds: freshUser?.assignedClassIds,
            classTeacherId: selectedClass?.classTeacherId,
            madrassaExpiry: expiryDate?.toISOString(),
            isExpired,
          });

          if (isExpired && expiryDate) {
            throw new Error(
              `Read-Only Mode: Institution subscription expired on ${formatDate(expiryDate)}. Please renew subscription to save timetables.`
            );
          }
          if (freshUser && freshUser.subscriptionStatus === "LOCKED") {
            throw new Error("Account subscription status is LOCKED.");
          }
          if (
            (freshUser?.role || role) === "TEACHER" &&
            !(freshUser?.assignedClassIds || []).includes(selectedClassId) &&
            selectedClass?.classTeacherId !== userId
          ) {
            throw new Error(
              "Permission denied: This class is not assigned to your user profile in Firestore. Ask Management/Principal to assign it."
            );
          }
          throw new Error(
            `Permission denied (Role: ${freshUser?.role || role || "unknown"}, Class: ${selectedClassId}). Check browser console for diagnostic details.`
          );
        } catch (diagErr: any) {
          throw diagErr;
        }
      }
      throw err;
    }
  };

  const handleDeleteSlot = async (dayKey: TimetableDayKey, slotId: string) => {
    if (!madrassaId || !selectedClassId || !selectedClass) return;
    if (!confirm("Remove this period from the timetable?")) return;

    const updatedDays: Record<TimetableDayKey, TimetableSlot[]> = {
      ...createEmptyDays(),
      ...effectiveDays,
      [dayKey]: (effectiveDays[dayKey] || []).filter((s) => s.id !== slotId),
    };

    try {
      const saved = await timetableService.saveClassTimetable(
        madrassaId,
        selectedClassId,
        selectedClass.name,
        updatedDays,
        userId
      );
      setTimetable(saved);
      toast.success("Period removed");
    } catch (err: any) {
      toast.error(err?.message || "Failed to remove period");
    }
  };

  const handleCopyDayToWorkingDays = async (sourceDay: TimetableDayKey) => {
    if (!madrassaId || !selectedClassId || !selectedClass) return;
    const sourceSlots = effectiveDays[sourceDay] || [];
    if (sourceSlots.length === 0) {
      toast.info("This day has no periods to copy.");
      return;
    }

    const workingDays = TIMETABLE_DAYS.filter(
      (d) => d.key !== sourceDay && !weekendSet.has(d.jsDay)
    );
    if (workingDays.length === 0) return;

    const sourceLabel =
      TIMETABLE_DAYS.find((d) => d.key === sourceDay)?.label || sourceDay;
    if (
      !confirm(
        `Copy ${sourceLabel}'s ${sourceSlots.length} period(s) to all other working days?`
      )
    ) {
      return;
    }

    const updatedDays: Record<TimetableDayKey, TimetableSlot[]> = {
      ...createEmptyDays(),
      ...effectiveDays,
    };
    workingDays.forEach((d) => {
      updatedDays[d.key] = sourceSlots.map((s, idx) => ({
        ...s,
        id: `${Date.now()}-${d.key}-${idx}`,
      }));
    });

    try {
      const saved = await timetableService.saveClassTimetable(
        madrassaId,
        selectedClassId,
        selectedClass.name,
        updatedDays,
        userId
      );
      setTimetable(saved);
      toast.success(`Copied ${sourceLabel}'s schedule to all working days`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to copy schedule");
    }
  };

  const handleDownloadJpg = () => {
    if (!selectedClass) return;
    if (totalPeriodsCount === 0) {
      toast.info("Add at least one period before downloading the timetable.");
      return;
    }

    try {
      const exportPayload: ClassTimetable = timetable || {
        madrassaId,
        classId: selectedClassId,
        className: selectedClass.name,
        days: effectiveDays,
      };
      downloadTimetableAsJpg({
        timetable: exportPayload,
        ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
        weekendDays,
      });
      toast.success("Timetable downloaded as JPG");
    } catch (err: any) {
      toast.error(err?.message || "Failed to download JPG");
    }
  };

  if (loadingInit) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
        <p className="text-sm text-muted-foreground font-medium">Loading Timetable…</p>
      </div>
    );
  }

  if (isTeacher && classes.length === 0) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-card border border-dashed border-border rounded-2xl p-8 text-center space-y-2">
        <GraduationCap className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
        <h2 className="text-lg font-bold">No Assigned Classes</h2>
        <p className="text-sm text-muted-foreground">
          You have not been assigned any classes yet. Please contact your Principal or Management.
        </p>
      </div>
    );
  }

  if (isParent && children.length === 0) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-card border border-dashed border-border rounded-2xl p-8 text-center space-y-2">
        <GraduationCap className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
        <h2 className="text-lg font-bold">No Linked Student</h2>
        <p className="text-sm text-muted-foreground">
          No student record is linked to your account yet.
        </p>
      </div>
    );
  }

  const renderSlotCard = (
    dayKey: TimetableDayKey,
    slot: TimetableSlot,
    highlightLive: boolean
  ) => {
    const isLiveNow =
      highlightLive && isTimeCurrentlyActive(slot.startTime, slot.endTime);

    return (
      <div
        key={slot.id}
        className={cn(
          "rounded-xl border p-3 transition-all relative group",
          slot.isBreak
            ? "bg-[#FEC868]/15 border-[#FEC868]/50"
            : isLiveNow
              ? "bg-[#ABC270]/20 border-[#ABC270] ring-1 ring-[#ABC270]"
              : "bg-background border-border hover:border-[#ABC270]/60"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md",
                  slot.isBreak
                    ? "bg-[#FEC868]/30 text-[#855B00] dark:text-[#FEC868]"
                    : "bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]"
                )}
              >
                <Clock className="h-3 w-3" />
                {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
              </span>
              {isLiveNow && (
                <Badge className="bg-[#5A7224] text-white border-0 text-[10px] font-bold px-1.5 py-0">
                  Now
                </Badge>
              )}
            </div>

            <p className="font-bold text-sm text-foreground flex items-center gap-1.5">
              {slot.isBreak && <Coffee className="h-3.5 w-3.5 text-[#D4971C] shrink-0" />}
              <span className="truncate">{slot.subjectName}</span>
            </p>

            {(slot.teacherName || slot.room) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground font-medium">
                {slot.teacherName && (
                  <span className="inline-flex items-center gap-1">
                    <UserIcon className="h-3 w-3" />
                    {slot.teacherName}
                  </span>
                )}
                {slot.room && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {slot.room}
                  </span>
                )}
              </div>
            )}
          </div>

          {canManage && (
            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setDialogDay(dayKey);
                  setEditingSlot(slot);
                  setSlotDialogOpen(true);
                }}
                aria-label="Edit period"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-red-600"
                onClick={() => handleDeleteSlot(dayKey, slot.id)}
                aria-label="Delete period"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-card px-4 py-4 sm:px-6 rounded-2xl border border-[#E3DED4] dark:border-border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#473C33] dark:text-foreground flex items-center gap-2">
              <CalendarClock className="h-6 w-6 text-[#5A7224] dark:text-[#ABC270]" />
              Class Timetable
            </h1>
            {isParent && (
              <Badge variant="outline" className="text-[11px] font-semibold">
                Parent View
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground font-medium">
            {canManage
              ? "Create and manage weekly class schedules. Parents see today's timetable automatically."
              : "View the full weekly class schedule and download as JPG."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Parent Child Switcher */}
          {isParent && selectedChild && (
            <div className="flex items-center gap-2 bg-muted/40 border border-border rounded-xl px-3 py-1.5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground capitalize truncate">
                  {selectedChild.name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {selectedClass?.name || "Class"}
                </p>
              </div>
              {children.length > 1 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-7 px-2 text-xs rounded-lg">
                      Switch <ChevronDown className="h-3 w-3 ml-1" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {children.map((ch) => (
                      <DropdownMenuItem
                        key={ch.studentId}
                        onClick={() => {
                          setSelectedChild(ch);
                          setSelectedClassId(ch.classId);
                        }}
                      >
                        {ch.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}

          {/* Staff Class Selector */}
          {!isParent && classes.length > 0 && (
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger className="w-[180px] sm:w-[210px] h-9 rounded-xl font-semibold text-xs bg-background">
                <SelectValue placeholder="Select Class" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((cls) => (
                  <SelectItem key={cls.id!} value={cls.id!}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Download JPG */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadJpg}
            disabled={!selectedClass || totalPeriodsCount === 0}
            className="h-9 px-3.5 rounded-xl text-xs font-semibold gap-1.5 border-border"
          >
            <Download className="h-4 w-4" />
            Download JPG
          </Button>

          {/* Add Period CTA */}
          {canManage && selectedClass && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setDialogDay(viewMode === "DAY_VIEW" ? activeDay : todayDayKey);
                setEditingSlot(null);
                setSlotDialogOpen(true);
              }}
              className="h-9 px-4 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] shadow-xs gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Period
            </Button>
          )}
        </div>
      </div>

      {/* Today's Declared Holiday / Half-Day / Working Override Banner */}
      {todayHolidayStatus.status === "FULL_HOLIDAY" && (
        <div className="p-4 bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-2xl flex items-start gap-3 text-sm">
          <CalendarOff className="w-5 h-5 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <p className="font-bold">
              Today is a Holiday — {todayHolidayStatus.title}
            </p>
            <p className="text-xs sm:text-sm mt-0.5 opacity-90">
              {todayHolidayStatus.scope === "CLASS" ? "Selected class is off today." : "Whole campus is closed today."}{" "}
              Regular weekly timetable periods do not apply today.
            </p>
          </div>
        </div>
      )}

      {todayHolidayStatus.status === "HALF_HOLIDAY" && (
        <div className="p-3.5 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-start gap-3 text-sm">
          <CalendarOff className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
          <div>
            <strong>Half-Day Holiday Today — {todayHolidayStatus.title}</strong> ({formatHalfDaySessionLabel(todayHolidayStatus.halfDaySession)}).
          </div>
        </div>
      )}

      {todayHolidayStatus.status === "WORKING_DAY_OVERRIDE" && (
        <div className="p-3.5 bg-teal-50 text-teal-900 dark:bg-teal-950/30 dark:text-teal-200 border border-teal-200 dark:border-teal-800 rounded-2xl flex items-start gap-3 text-sm">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-teal-600" />
          <div>
            <strong>Special Working Day Today — {todayHolidayStatus.title}.</strong> Classes are scheduled today overriding the regular weekly off.
          </div>
        </div>
      )}

      {/* View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-muted/60 border border-border rounded-xl self-start">
          <button
            type="button"
            onClick={() => setViewMode("ALL_DAYS")}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
              viewMode === "ALL_DAYS"
                ? "bg-[#ABC270] text-[#473C33] font-bold shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All Days Timetable
          </button>
          <button
            type="button"
            onClick={() => setViewMode("DAY_VIEW")}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
              viewMode === "DAY_VIEW"
                ? "bg-[#ABC270] text-[#473C33] font-bold shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Single Day Focus
          </button>
        </div>

        {selectedClass && (
          <p className="text-xs text-muted-foreground font-medium">
            Showing <strong className="text-foreground">{selectedClass.name}</strong> ·{" "}
            {totalPeriodsCount} scheduled {totalPeriodsCount === 1 ? "period" : "periods"}
          </p>
        )}
      </div>

      {/* Content */}
      {loadingTable ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground bg-card border border-border rounded-2xl">
          <Loader2 className="h-7 w-7 animate-spin text-[#ABC270]" />
          <span className="text-xs font-medium">Loading class schedule…</span>
        </div>
      ) : viewMode === "DAY_VIEW" ? (
        <div className="space-y-4">
          {/* Day selector pills */}
          <div className="flex flex-wrap gap-1.5">
            {TIMETABLE_DAYS.map((day) => {
              const isToday = day.key === todayDayKey;
              const isSelected = day.key === activeDay;
              const count = (effectiveDays[day.key] || []).length;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setActiveDay(day.key)}
                  className={cn(
                    "px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer",
                    isSelected
                      ? "bg-[#473C33] text-white border-[#473C33] dark:bg-[#ABC270] dark:text-[#201A15] dark:border-[#ABC270]"
                      : isToday
                        ? "bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-[#ABC270]/60"
                        : "bg-card text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  <span>{day.label}</span>
                  {isToday && (
                    <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.2 rounded bg-white/25">
                      Today
                    </span>
                  )}
                  <span className="text-[10px] opacity-75">({count})</span>
                </button>
              );
            })}
          </div>

          {/* Single Day Card */}
          {(() => {
            const dayMeta = TIMETABLE_DAYS.find((d) => d.key === activeDay)!;
            const slots = effectiveDays[activeDay] || [];
            const isToday = activeDay === todayDayKey;
            const isWeekend =
              weekendSet.has(dayMeta.jsDay) &&
              !(isToday && todayHolidayStatus.status === "WORKING_DAY_OVERRIDE");

            return (
              <div
                className={cn(
                  "bg-card border rounded-2xl shadow-xs overflow-hidden",
                  isToday ? "border-[#ABC270] ring-1 ring-[#ABC270]/40" : "border-border"
                )}
              >
                <div className="px-5 py-4 border-b border-border/70 bg-muted/20 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-foreground">{dayMeta.label}</h2>
                    {isToday && (
                      <Badge className="bg-[#ABC270] text-[#473C33] border-0 text-[10px] font-bold">
                        Today
                      </Badge>
                    )}
                    {isWeekend && (
                      <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-0 text-[10px] font-bold">
                        Weekly Holiday
                      </Badge>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-2">
                      {slots.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyDayToWorkingDays(activeDay)}
                          className="h-8 rounded-xl text-xs font-semibold gap-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy to Working Days
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setDialogDay(activeDay);
                          setEditingSlot(null);
                          setSlotDialogOpen(true);
                        }}
                        className="h-8 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33]"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add Period
                      </Button>
                    </div>
                  )}
                </div>

                <div className="p-5">
                  {slots.length === 0 ? (
                    <div className="py-12 text-center border border-dashed border-border rounded-xl bg-muted/20">
                      <CalendarClock className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                      <p className="font-semibold text-sm text-foreground">
                        {isWeekend ? "Weekly Holiday — No classes scheduled" : "No periods added for this day"}
                      </p>
                      {canManage && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Click &ldquo;Add Period&rdquo; to schedule classes for {dayMeta.label}.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {slots.map((slot) => renderSlotCard(activeDay, slot, isToday))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      ) : (
        /* ALL DAYS WEEKLY GRID */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {TIMETABLE_DAYS.map((day) => {
            const slots = effectiveDays[day.key] || [];
            const isToday = day.key === todayDayKey;
            const isWeekend =
              weekendSet.has(day.jsDay) &&
              !(isToday && todayHolidayStatus.status === "WORKING_DAY_OVERRIDE");

            return (
              <div
                key={day.key}
                className={cn(
                  "bg-card border rounded-2xl shadow-xs flex flex-col overflow-hidden",
                  isToday
                    ? "border-2 border-[#ABC270] ring-2 ring-[#ABC270]/25"
                    : isWeekend
                      ? "border-rose-200/80 dark:border-rose-900/40"
                      : "border-[#E3DED4] dark:border-border"
                )}
              >
                {/* Day Card Header */}
                <div
                  className={cn(
                    "px-4 py-3 border-b flex items-center justify-between gap-2",
                    isToday
                      ? "bg-[#ABC270]/20 border-[#ABC270]/40"
                      : isWeekend
                        ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40"
                        : "bg-muted/25 border-border/70"
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="font-bold text-sm text-foreground truncate">
                      {day.label}
                    </h3>
                    {isToday && (
                      <Badge className="bg-[#473C33] text-white dark:bg-[#ABC270] dark:text-[#201A15] border-0 text-[10px] font-bold px-2 py-0">
                        Today
                      </Badge>
                    )}
                    {isWeekend && (
                      <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border-0 text-[10px] font-bold px-2 py-0">
                        Holiday
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {canManage && slots.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        title={`Copy ${day.label} to all working days`}
                        onClick={() => handleCopyDayToWorkingDays(day.key)}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-[#5A7224] dark:text-[#ABC270] hover:bg-[#ABC270]/20"
                        title={`Add period to ${day.label}`}
                        onClick={() => {
                          setDialogDay(day.key);
                          setEditingSlot(null);
                          setSlotDialogOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Periods List */}
                <div className="p-3.5 space-y-2.5 flex-1">
                  {slots.length === 0 ? (
                    <div className="py-8 text-center text-xs text-muted-foreground">
                      {isWeekend ? "Weekly Holiday" : "No classes scheduled"}
                    </div>
                  ) : (
                    slots.map((slot) => renderSlotCard(day.key, slot, isToday))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Period Dialog */}
      {canManage && selectedClass && (
        <TimetableSlotDialog
          isOpen={slotDialogOpen}
          onClose={() => {
            setSlotDialogOpen(false);
            setEditingSlot(null);
          }}
          targetDay={dialogDay}
          editingSlot={editingSlot}
          existingDaySlots={effectiveDays[dialogDay] || []}
          subjects={classSubjects}
          teachers={teachers}
          weekendDays={weekendDays}
          defaultTeacherName={isTeacher ? (userData?.displayName || "") : ""}
          onSave={handleSaveSlot}
        />
      )}
    </div>
  );
}
