import { CalendarEvent, HalfDaySession, HolidayScope } from "@/types/schema";
import { parseDateKey } from "./hijri";

export type DayHolidayStatusType =
  | "FULL_HOLIDAY"
  | "HALF_HOLIDAY"
  | "WORKING_DAY_OVERRIDE"
  | "WEEKLY_HOLIDAY"
  | "WORKING";

export interface ResolvedDayHolidayStatus {
  status: DayHolidayStatusType;
  isHoliday: boolean;
  isAttendanceBlocked: boolean;
  isHalfDay: boolean;
  halfDaySession?: HalfDaySession;
  title: string;
  description?: string;
  scope?: HolidayScope;
  primaryEvent?: CalendarEvent;
  matchingEvents: CalendarEvent[];
}

export function isHolidayCalendarEvent(event: Pick<CalendarEvent, "category" | "isHoliday">): boolean {
  if (event.category === "WORKING_DAY") return false;
  if (event.category === "HOLIDAY" || event.category === "SPECIAL_HOLIDAY") return true;
  return Boolean(event.isHoliday);
}

export function doesCalendarEventApplyToClass(
  event: Pick<CalendarEvent, "holidayScope" | "targetClasses">,
  classId?: string
): boolean {
  if (event.holidayScope !== "CLASS") return true;
  if (!classId) return true;
  return Array.isArray(event.targetClasses) && event.targetClasses.includes(classId);
}

export function formatHalfDaySessionLabel(session?: HalfDaySession): string {
  if (session === "MORNING") return "Morning Off (Afternoon Classes)";
  if (session === "AFTERNOON") return "Afternoon Off (Morning Classes)";
  return "Half-Day Holiday";
}

/**
 * Resolves the effective holiday / working status for a given YYYY-MM-DD date
 * and optional classId, combining Calendar holidays, half-day holidays,
 * special working day overrides, and weekly weekendDays.
 */
export function resolveDayHolidayStatus(params: {
  dateStr: string;
  classId?: string;
  events: CalendarEvent[];
  weekendDays?: number[];
}): ResolvedDayHolidayStatus {
  const { dateStr, classId, events, weekendDays = [] } = params;

  const activeForDate = events.filter((ev) => {
    if (!ev.startDate || !ev.endDate) return false;
    if (ev.startDate > dateStr || ev.endDate < dateStr) return false;
    return doesCalendarEventApplyToClass(ev, classId);
  });

  const holidayEvents = activeForDate.filter((ev) => isHolidayCalendarEvent(ev));
  const workingOverrides = activeForDate.filter((ev) => ev.category === "WORKING_DAY");

  const fullDayHolidays = holidayEvents.filter((ev) => ev.holidayDuration !== "HALF_DAY");
  const halfDayHolidays = holidayEvents.filter((ev) => ev.holidayDuration === "HALF_DAY");

  // 1. Declared Full-Day Holiday (Campus, Class, Special, or Islamic Day marked as holiday)
  // Always blocks attendance unless explicitly overridden only for weekends via WORKING_DAY
  if (fullDayHolidays.length > 0) {
    // Prefer class-specific holiday if present so its reason/title surfaces first
    const primary =
      fullDayHolidays.find((e) => e.holidayScope === "CLASS") || fullDayHolidays[0]!;
    return {
      status: "FULL_HOLIDAY",
      isHoliday: true,
      isAttendanceBlocked: true,
      isHalfDay: false,
      title: primary.title,
      ...(primary.description ? { description: primary.description } : {}),
      scope: primary.holidayScope || "CAMPUS",
      primaryEvent: primary,
      matchingEvents: fullDayHolidays,
    };
  }

  // 2. Declared Half-Day Holiday (attendance remains open for the active half)
  if (halfDayHolidays.length > 0) {
    const primary =
      halfDayHolidays.find((e) => e.holidayScope === "CLASS") || halfDayHolidays[0]!;
    return {
      status: "HALF_HOLIDAY",
      isHoliday: true,
      isAttendanceBlocked: false,
      isHalfDay: true,
      ...(primary.halfDaySession ? { halfDaySession: primary.halfDaySession } : {}),
      title: primary.title,
      ...(primary.description ? { description: primary.description } : {}),
      scope: primary.holidayScope || "CAMPUS",
      primaryEvent: primary,
      matchingEvents: halfDayHolidays,
    };
  }

  // 3. Special Working Day override (makes a weekend day an official working day)
  if (workingOverrides.length > 0) {
    const primary =
      workingOverrides.find((e) => e.holidayScope === "CLASS") || workingOverrides[0]!;
    return {
      status: "WORKING_DAY_OVERRIDE",
      isHoliday: false,
      isAttendanceBlocked: false,
      isHalfDay: false,
      title: primary.title,
      ...(primary.description ? { description: primary.description } : {}),
      scope: primary.holidayScope || "CAMPUS",
      primaryEvent: primary,
      matchingEvents: workingOverrides,
    };
  }

  // 4. Recurring Weekly Off from Settings
  const weekday = parseDateKey(dateStr).getDay();
  if (weekendDays.includes(weekday)) {
    return {
      status: "WEEKLY_HOLIDAY",
      isHoliday: true,
      isAttendanceBlocked: false,
      isHalfDay: false,
      title: "Weekly Holiday",
      matchingEvents: [],
    };
  }

  return {
    status: "WORKING",
    isHoliday: false,
    isAttendanceBlocked: false,
    isHalfDay: false,
    title: "Working Day",
    matchingEvents: [],
  };
}
