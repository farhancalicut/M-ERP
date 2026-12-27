"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Loader2,
  MoonStar,
  Plus,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { CalendarEvent, Class } from "@/types/schema";
import {
  calendarService,
  UnifiedCalendarItem,
} from "@/features/calendar/services/calendarService";
import { classService } from "@/features/academic/services/classService";
import { studentService } from "@/features/students/services/studentService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { CATEGORY_CONFIG_MAP } from "@/features/calendar/constants/categories";
import {
  formatHalfDaySessionLabel,
  isHolidayCalendarEvent,
} from "@/features/calendar/utils/holidayUtils";
import {
  getHijriDate,
  getHijriMonthSpanLabel,
  getIslamicOccasion,
  parseDateKey,
  toDateKey,
} from "@/features/calendar/utils/hijri";
import { EventFormDialog } from "@/features/calendar/components/EventFormDialog";
import { HijriSettingsDialog } from "@/features/calendar/components/HijriSettingsDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAY_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function MadrassaCalendarClient() {
  const { userData, currentAcademicYear } = useAuthStore();
  const canManage =
    userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";
  const userId = userData?.uid || userData?.id || "";

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-11
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [viewerClassIds, setViewerClassIds] = useState<string[] | null>(null);
  const [examItems, setExamItems] = useState<UnifiedCalendarItem[]>([]);
  const [weekendDays, setWeekendDays] = useState<number[]>([]);
  const [hijriOffset, setHijriOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [isHijriDialogOpen, setIsHijriDialogOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadCalendarData = useCallback(async () => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const [fetchedEvents, fetchedSettings, fetchedExams, attendanceSettings, classesRes] =
        await Promise.all([
          calendarService.getEvents(userData.madrassaId),
          calendarService.getCalendarSettings(userData.madrassaId),
          calendarService.getScheduledExams(userData.madrassaId, currentAcademicYear?.id),
          attendanceSettingsService
            .getAttendanceSettings(userData.madrassaId)
            .catch(() => null),
          classService
            .getClasses(userData.madrassaId, "ACTIVE", undefined, 200)
            .catch(() => ({ classes: [] as Class[] })),
        ]);

      const activeClasses = classesRes.classes || [];
      let scopedClassIds: string[] | null = null;
      if (userData.role === "TEACHER") {
        const myId = userData.uid || userData.id || "";
        const assigned = new Set<string>(userData.assignedClassIds || []);
        activeClasses.forEach((c) => {
          if (c.id && c.classTeacherId === myId) assigned.add(c.id);
        });
        scopedClassIds = Array.from(assigned);
      } else if (userData.role === "PARENT") {
        const parentIdentifier = (userData as { domainId?: string }).domainId || userData.uid || userData.id || "";
        const children = await studentService
          .getStudentsByParent(userData.madrassaId, parentIdentifier)
          .catch(() => []);
        scopedClassIds = Array.from(new Set(children.map((s) => s.classId).filter(Boolean)));
      }

      setEvents(fetchedEvents);
      setClasses(activeClasses);
      setViewerClassIds(scopedClassIds);
      setHijriOffset(fetchedSettings.hijriOffset || 0);
      setExamItems(fetchedExams);
      setWeekendDays(attendanceSettings?.weekendDays ?? [0, 6]);
    } catch (err: any) {
      console.error("Failed to load calendar data:", err);
      toast.error("Failed to load calendar events");
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId, currentAcademicYear?.id]);

  useEffect(() => {
    loadCalendarData();
  }, [loadCalendarData]);

  // Build grid dates
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    const cells: { date: Date; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(viewYear, viewMonth, 1 - startWeekday + i);
      cells.push({
        date: d,
        key: toDateKey(d),
        inMonth: d.getMonth() === viewMonth,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const classNameMap = useMemo(
    () => new Map(classes.filter((c) => c.id).map((c) => [c.id!, c.name])),
    [classes]
  );

  // Merge custom CalendarEvents + Exam items into UnifiedCalendarItems
  const baseItems = useMemo<UnifiedCalendarItem[]>(() => {
    const visibleEvents = events.filter((ev) => {
      if (canManage || viewerClassIds === null) return true;
      if (ev.holidayScope !== "CLASS") return true;
      return Boolean(ev.targetClasses?.some((cid) => viewerClassIds.includes(cid)));
    });
    const custom: UnifiedCalendarItem[] = visibleEvents.map((ev) => ({
      id: ev.id || `${ev.title}-${ev.startDate}`,
      title: ev.title,
      ...(ev.description ? { description: ev.description } : {}),
      category: ev.category,
      startDate: ev.startDate,
      endDate: ev.endDate,
      source: "CALENDAR",
      editable: true,
      rawEvent: ev,
    }));
    return [...custom, ...examItems];
  }, [events, examItems, canManage, viewerClassIds]);

  const weekendSet = useMemo(() => new Set(weekendDays), [weekendDays]);

  // Helper: all items (custom + exams + built-in Islamic occasion + settings weekly holiday) for a Date
  const getItemsForDate = useCallback(
    (date: Date, dateKey: string): UnifiedCalendarItem[] => {
      const hijri = getHijriDate(date, hijriOffset);
      const occasion = getIslamicOccasion(hijri);
      const items: UnifiedCalendarItem[] = [];

      // 1. Custom & Exam events first so specific event titles take visual priority on the cell
      baseItems.forEach((item) => {
        if (item.startDate <= dateKey && item.endDate >= dateKey) {
          items.push(item);
        }
      });

      // 2. Special Islamic occasion
      if (occasion) {
        items.push({
          id: `islamic-${dateKey}-${occasion.key}`,
          title: occasion.title,
          description: `${occasion.description} (${hijri.formatted})`,
          category: "ISLAMIC_DAY",
          startDate: dateKey,
          endDate: dateKey,
          source: "ISLAMIC",
          editable: false,
        });
      }

      // 3. Weekly holiday from Attendance Settings (suppressed if a custom holiday or Special Working Day override exists)
      const weekday = date.getDay();
      if (weekendSet.has(weekday)) {
        const hasHolidayOrWorkingOverride = items.some(
          (i) =>
            i.category === "WORKING_DAY" ||
            (i.rawEvent ? isHolidayCalendarEvent(i.rawEvent) : i.category === "HOLIDAY")
        );
        if (!hasHolidayOrWorkingOverride) {
          items.push({
            id: `settings-holiday-${dateKey}`,
            title: "Weekly Holiday",
            description: `${WEEKDAY_FULL[weekday]} is configured as a weekly holiday in Madrassa Settings.`,
            category: "HOLIDAY",
            startDate: dateKey,
            endDate: dateKey,
            source: "SETTINGS",
            editable: false,
          });
        }
      }

      return items;
    },
    [baseItems, hijriOffset, weekendSet]
  );

  const visibleCellData = useMemo(() => {
    return calendarDays.map((cell) => {
      const hijri = getHijriDate(cell.date, hijriOffset);
      const items = getItemsForDate(cell.date, cell.key);
      return {
        ...cell,
        hijri,
        items,
      };
    });
  }, [calendarDays, hijriOffset, getItemsForDate]);

  // Selected date details
  const selectedDateObj = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const selectedHijri = useMemo(
    () => getHijriDate(selectedDateObj, hijriOffset),
    [selectedDateObj, hijriOffset]
  );
  const selectedDayItems = useMemo(
    () => getItemsForDate(selectedDateObj, selectedDateKey),
    [getItemsForDate, selectedDateObj, selectedDateKey]
  );

  // Upcoming events (custom + exams + next 60 days of Special Islamic Occasions)
  const upcomingItems = useMemo(() => {
    const islamicUpcoming: UnifiedCalendarItem[] = [];
    for (let i = 0; i <= 60; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const key = toDateKey(d);
      const hijri = getHijriDate(d, hijriOffset);
      const occasion = getIslamicOccasion(hijri);
      if (occasion) {
        islamicUpcoming.push({
          id: `upcoming-islamic-${key}`,
          title: occasion.title,
          description: hijri.formatted,
          category: "ISLAMIC_DAY",
          startDate: key,
          endDate: key,
          source: "ISLAMIC",
          editable: false,
        });
      }
    }

    const merged = [...baseItems, ...islamicUpcoming]
      .filter((item) => item.endDate >= todayKey);

    merged.sort((a, b) => a.startDate.localeCompare(b.startDate));
    return merged.slice(0, 8);
  }, [baseItems, today, todayKey, hijriOffset]);

  const todayHijri = useMemo(() => getHijriDate(today, hijriOffset), [today, hijriOffset]);
  const hijriMonthSpan = useMemo(
    () => getHijriMonthSpanLabel(viewYear, viewMonth, hijriOffset),
    [viewYear, viewMonth, hijriOffset]
  );

  const yearOptions = useMemo(() => {
    const base = today.getFullYear();
    return Array.from({ length: 9 }, (_, i) => base - 3 + i);
  }, [today]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateKey(todayKey);
  };

  const jumpToDate = (dateKey: string) => {
    const d = parseDateKey(dateKey);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDateKey(dateKey);
  };

  const handleOpenAddEvent = (dateKey?: string) => {
    setEditingEvent(null);
    if (dateKey) setSelectedDateKey(dateKey);
    setIsEventDialogOpen(true);
  };

  const handleOpenEditEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setIsEventDialogOpen(true);
  };

  const handleDeleteEvent = async (event: CalendarEvent) => {
    if (!event.id) return;
    if (!confirm(`Delete "${event.title}" from the calendar?`)) return;
    setDeletingId(event.id);
    try {
      await calendarService.deleteEvent(event.id);
      setEvents((prev) => prev.filter((e) => e.id !== event.id));
      toast.success("Calendar event deleted");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete event");
    } finally {
      setDeletingId(null);
    }
  };

  const weekendNames = weekendDays.map((d) => WEEKDAYS[d]).filter(Boolean).join(", ");

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-card px-4 py-4 sm:px-6 rounded-2xl border border-[#E3DED4] dark:border-border shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#473C33] dark:text-foreground flex items-center gap-2">
              <CalendarDays className="h-6 w-6 text-[#5A7224] dark:text-[#ABC270]" />
              Madrassa Calendar
            </h1>
            {!canManage && (
              <Badge variant="outline" className="text-[11px] font-semibold">
                View Only
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted-foreground font-medium">
            <span>{format(today, "EEEE, dd/MM/yyyy")}</span>
            <span className="hidden sm:inline text-border">•</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
              <MoonStar className="h-3.5 w-3.5" />
              {todayHijri.formatted}
            </span>
            {weekendNames && (
              <>
                <span className="hidden sm:inline text-border">•</span>
                <span className="text-xs text-rose-600 dark:text-rose-400 font-semibold">
                  Weekly Holiday: {weekendNames}
                </span>
              </>
            )}
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsHijriDialogOpen(true)}
              className="h-9 rounded-xl text-xs font-semibold border-border gap-1.5"
            >
              <MoonStar className="h-3.5 w-3.5 text-emerald-600" />
              Hijri Adjustment
              {hijriOffset !== 0 && (
                <Badge className="ml-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-0 text-[10px] px-1.5 py-0">
                  {hijriOffset > 0 ? `+${hijriOffset}d` : `${hijriOffset}d`}
                </Badge>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => handleOpenAddEvent(selectedDateKey)}
              className="h-9 px-4 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] shadow-xs gap-1.5"
            >
              <Plus className="h-4 w-4" />
              Add Event
            </Button>
          </div>
        )}
      </div>

      {/* Main Content Split: Calendar Grid (Left) + Selected Date & Upcoming (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendar Card */}
        <div className="xl:col-span-8 bg-card border border-[#E3DED4] dark:border-border rounded-2xl shadow-xs overflow-hidden">
          {/* Calendar Navigation Header */}
          <div className="px-4 py-4 sm:px-6 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/20">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#473C33] dark:text-foreground">
                {MONTH_NAMES[viewMonth]} {viewYear}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                <MoonStar className="h-3.5 w-3.5 shrink-0" />
                {hijriMonthSpan}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Select
                  value={viewMonth.toString()}
                  onValueChange={(v) => setViewMonth(parseInt(v, 10))}
                >
                  <SelectTrigger className="h-9 w-[124px] rounded-xl text-xs font-semibold bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTH_NAMES.map((m, idx) => (
                      <SelectItem key={m} value={idx.toString()}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={viewYear.toString()}
                  onValueChange={(v) => setViewYear(parseInt(v, 10))}
                >
                  <SelectTrigger className="h-9 w-[86px] rounded-xl text-xs font-semibold bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((yr) => (
                      <SelectItem key={yr} value={yr.toString()}>
                        {yr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={goPrevMonth}
                  aria-label="Previous Month"
                  className="h-9 w-9 rounded-xl bg-background"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={goToday}
                  className="h-9 px-3 rounded-xl text-xs font-bold bg-background"
                >
                  Today
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={goNextMonth}
                  aria-label="Next Month"
                  className="h-9 w-9 rounded-xl bg-background"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Weekday Row */}
          <div className="grid grid-cols-7 border-b border-border/70 bg-muted/30">
            {WEEKDAYS.map((day, idx) => {
              const isWeekend = weekendSet.has(idx);
              const isFriday = idx === 5;
              return (
                <div
                  key={day}
                  className={cn(
                    "py-2.5 text-center text-[11px] sm:text-xs font-bold uppercase tracking-wider",
                    isWeekend
                      ? "text-rose-600 dark:text-rose-400 bg-rose-50/60 dark:bg-rose-950/20"
                      : isFriday
                        ? "text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/15"
                        : "text-muted-foreground"
                  )}
                >
                  {day}
                </div>
              );
            })}
          </div>

          {/* Days Grid */}
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-[#ABC270]" />
              <span className="text-xs font-medium">Loading Madrassa Calendar...</span>
            </div>
          ) : (
            <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
              {visibleCellData.map(({ date, key, inMonth, hijri, items }) => {
                const isToday = key === todayKey;
                const isSelected = key === selectedDateKey;
                const isFriday = date.getDay() === 5;
                const primaryItem = items[0];
                const primaryCfg = primaryItem
                  ? CATEGORY_CONFIG_MAP[primaryItem.category]
                  : null;
                const hasCustomOrExam = items.some(
                  (i) => i.source === "CALENDAR" || i.source === "EXAM" || i.source === "ISLAMIC"
                );

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedDateKey(key);
                      if (!inMonth) {
                        setViewYear(date.getFullYear());
                        setViewMonth(date.getMonth());
                      }
                    }}
                    className={cn(
                      "min-h-[84px] sm:min-h-[112px] p-1 sm:p-2 text-left flex flex-col justify-between transition-all relative cursor-pointer group overflow-hidden",
                      !inMonth && "opacity-40 bg-muted/20",
                      inMonth && primaryCfg && primaryCfg.cellBgClass,
                      inMonth && !primaryCfg && isFriday && "bg-emerald-50/25 dark:bg-emerald-950/10",
                      isSelected &&
                        "ring-2 ring-inset ring-[#473C33] dark:ring-[#ABC270] z-10",
                      !isSelected && "hover:bg-muted/40"
                    )}
                  >
                    {/* Top colored bar when date has an event / holiday / Islamic day */}
                    {primaryCfg && inMonth && (
                      <span
                        className={cn(
                          "absolute top-0 left-0 right-0 h-1",
                          primaryCfg.topStripClass
                        )}
                      />
                    )}

                    {/* Stacked Dates: Gregorian clearly on top, Hijri clearly below */}
                    <div className="w-full space-y-0.5 pt-0.5">
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            "inline-flex items-center justify-center w-6 h-6 sm:w-8 sm:h-8 rounded-full text-sm sm:text-base font-extrabold leading-none shrink-0",
                            isToday
                              ? "bg-[#ABC270] text-[#473C33] shadow-xs ring-2 ring-[#473C33]/20"
                              : primaryItem?.category === "HOLIDAY" && inMonth
                                ? "text-rose-700 dark:text-rose-300"
                                : isFriday && inMonth
                                  ? "text-emerald-800 dark:text-emerald-300"
                                  : "text-foreground"
                          )}
                        >
                          {date.getDate()}
                        </span>

                        {hasCustomOrExam && inMonth && (
                          <span
                            className={cn(
                              "w-2 h-2 rounded-full shrink-0 sm:hidden",
                              primaryCfg?.dotClass
                            )}
                          />
                        )}
                      </div>

                      {/* Hijri Date — full visibility on mobile & desktop without truncation */}
                      <div
                        className={cn(
                          "leading-tight whitespace-nowrap",
                          hijri.day === 1
                            ? "text-emerald-700 dark:text-emerald-400 font-bold"
                            : "text-emerald-800/80 dark:text-emerald-300/80 font-semibold"
                        )}
                        title={hijri.formatted}
                      >
                        <span className="text-[10.5px] sm:hidden">
                          {hijri.day} {hijri.compactMonthName}
                        </span>
                        <span className="hidden sm:inline text-xs">
                          {hijri.day} {hijri.shortMonthName}
                        </span>
                      </div>
                    </div>

                    {/* Event indicators — clear solid pills on mobile & desktop */}
                    {items.length > 0 && (
                      <div className="w-full mt-1.5 space-y-1">
                        {/* Mobile: clear colored pill */}
                        <div className="flex sm:hidden flex-col gap-0.5">
                          <div
                            className={cn(
                              "w-full px-1 py-0.5 rounded text-[9px] font-bold leading-none text-center truncate",
                              primaryCfg?.pillSolidClass
                            )}
                          >
                            {primaryItem?.source === "SETTINGS"
                              ? "Holiday"
                              : primaryCfg?.shortLabel}
                          </div>
                          {items.length > 1 && (
                            <span className="text-[8.5px] font-bold text-foreground/80 text-center leading-none">
                              +{items.length - 1}
                            </span>
                          )}
                        </div>

                        {/* Desktop: up to 2 crisp event pills */}
                        <div className="hidden sm:flex flex-col gap-1">
                          {items.slice(0, 2).map((it) => {
                            const cfg = CATEGORY_CONFIG_MAP[it.category];
                            return (
                              <div
                                key={it.id}
                                className={cn(
                                  "px-1.5 py-0.5 rounded-md text-[10.5px] font-bold truncate shadow-2xs",
                                  it.source === "SETTINGS"
                                    ? cn("border", cfg.badgeClass)
                                    : cfg.pillSolidClass
                                )}
                              >
                                {it.title}
                              </div>
                            );
                          })}
                          {items.length > 2 && (
                            <span className="text-[10px] font-bold text-foreground/80 pl-1">
                              +{items.length - 2} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side Panel: Selected Day Details + Upcoming Events */}
        <div className="xl:col-span-4 space-y-5">
          {/* Selected Date Card */}
          <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-border/70 bg-muted/20 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Selected Date
                  </span>
                  {selectedDateKey === todayKey && (
                    <Badge className="bg-[#ABC270] text-[#473C33] border-0 text-[10px] font-bold px-2 py-0">
                      Today
                    </Badge>
                  )}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-foreground mt-1">
                  {format(selectedDateObj, "EEEE, dd/MM/yyyy")}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                  <MoonStar className="h-3.5 w-3.5" />
                  {selectedHijri.formatted}
                </p>
              </div>

              {canManage && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenAddEvent(selectedDateKey)}
                  className="h-8 rounded-xl text-xs font-semibold shrink-0"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add
                </Button>
              )}
            </div>

            <div className="p-4 sm:p-5 space-y-3">
              {selectedDayItems.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-border rounded-xl bg-muted/20 px-4">
                  <CalendarDays className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-sm font-semibold text-foreground">
                    No events on this date
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {canManage
                      ? "Click Add to schedule a madrassa event, holiday, or meeting."
                      : "Select any highlighted date to view its schedule."}
                  </p>
                </div>
              ) : (
                selectedDayItems.map((item) => {
                  const cfg = CATEGORY_CONFIG_MAP[item.category];
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "p-3.5 rounded-xl border border-border bg-background border-l-4 space-y-2",
                        cfg.borderAccentClass
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge
                              variant="outline"
                              className={cn("text-[10px] font-semibold", cfg.badgeClass)}
                            >
                              {cfg.label}
                            </Badge>
                            {item.source === "ISLAMIC" && (
                              <Badge variant="outline" className="text-[10px] font-medium">
                                <Sparkles className="h-2.5 w-2.5 mr-1 text-emerald-600" />
                                Islamic Date
                              </Badge>
                            )}
                            {item.source === "EXAM" && (
                              <Badge variant="outline" className="text-[10px] font-medium">
                                From Exams
                              </Badge>
                            )}
                            {item.source === "SETTINGS" && (
                              <Badge variant="outline" className="text-[10px] font-medium">
                                From Settings
                              </Badge>
                            )}
                            {item.rawEvent && isHolidayCalendarEvent(item.rawEvent) && (
                              <Badge variant="outline" className="text-[10px] font-semibold border-rose-300 text-rose-700 dark:text-rose-300">
                                {item.rawEvent.holidayDuration === "HALF_DAY"
                                  ? formatHalfDaySessionLabel(item.rawEvent.halfDaySession)
                                  : "Full Day Holiday"}
                              </Badge>
                            )}
                            {item.rawEvent?.holidayScope === "CLASS" &&
                              item.rawEvent.targetClasses &&
                              item.rawEvent.targetClasses.length > 0 && (
                                <Badge variant="outline" className="text-[10px] font-semibold">
                                  Class:{" "}
                                  {item.rawEvent.targetClasses
                                    .map((cid) => classNameMap.get(cid) || cid)
                                    .join(", ")}
                                </Badge>
                              )}
                          </div>
                          <h4 className="font-bold text-sm text-foreground leading-snug">
                            {item.title}
                          </h4>
                        </div>

                        {canManage && item.editable && item.rawEvent && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => handleOpenEditEvent(item.rawEvent!)}
                              aria-label="Edit event"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-red-600"
                              disabled={deletingId === item.rawEvent.id}
                              onClick={() => handleDeleteEvent(item.rawEvent!)}
                              aria-label="Delete event"
                            >
                              {deletingId === item.rawEvent.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        )}
                      </div>

                      {item.endDate > item.startDate && (
                        <p className="text-[11px] font-medium text-muted-foreground">
                          {format(parseDateKey(item.startDate), "dd/MM/yyyy")} –{" "}
                          {format(parseDateKey(item.endDate), "dd/MM/yyyy")}
                        </p>
                      )}

                      {item.description && (
                        <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                          {item.description}
                        </p>
                      )}

                      {canManage && item.source === "SETTINGS" && (
                        <div className="pt-1">
                          <Link
                            href="/settings/attendance"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5A7224] dark:text-[#ABC270] hover:underline"
                          >
                            <Settings className="h-3 w-3" />
                            Change weekly holidays in Settings
                          </Link>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming Events Card */}
          <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-border/70 bg-muted/20">
              <h3 className="text-base font-bold text-foreground">
                Upcoming Events & Occasions
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Next scheduled dates from today
              </p>
            </div>

            <div className="p-4 space-y-2.5 max-h-[340px] overflow-y-auto">
              {upcomingItems.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No upcoming events scheduled.
                </p>
              ) : (
                upcomingItems.map((item) => {
                  const cfg = CATEGORY_CONFIG_MAP[item.category];
                  const itemDate = parseDateKey(item.startDate);
                  const itemHijri = getHijriDate(itemDate, hijriOffset);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jumpToDate(item.startDate)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-border/70 hover:border-[#ABC270] hover:bg-muted/30 transition-all text-left cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl bg-muted/60 flex flex-col items-center justify-center shrink-0 border border-border/60">
                        <span className="text-[10px] font-bold uppercase text-muted-foreground leading-none">
                          {format(itemDate, "MMM")}
                        </span>
                        <span className="text-sm font-extrabold text-foreground leading-tight mt-0.5">
                          {format(itemDate, "d")}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className={cn("w-2 h-2 rounded-full shrink-0", cfg.dotClass)} />
                          <p className="text-xs font-bold text-foreground truncate">
                            {item.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                          {cfg.shortLabel} · {itemHijri.shortFormatted} {itemHijri.year} AH
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Dialogs (Management & Principal only) */}
      {canManage && userData?.madrassaId && (
        <>
          <EventFormDialog
            isOpen={isEventDialogOpen}
            onClose={() => {
              setIsEventDialogOpen(false);
              setEditingEvent(null);
            }}
            madrassaId={userData.madrassaId}
            userId={userId}
            hijriOffset={hijriOffset}
            defaultDate={selectedDateKey}
            editingEvent={editingEvent}
            classes={classes}
            onSaved={loadCalendarData}
          />

          <HijriSettingsDialog
            isOpen={isHijriDialogOpen}
            onClose={() => setIsHijriDialogOpen(false)}
            madrassaId={userData.madrassaId}
            userId={userId}
            currentOffset={hijriOffset}
            onUpdated={(newOffset) => setHijriOffset(newOffset)}
          />
        </>
      )}
    </div>
  );
}
