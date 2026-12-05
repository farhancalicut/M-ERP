import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { ClassTimetable, TimetableDayKey, TimetableSlot } from "@/types/schema";

const COLLECTION = "timetables";

export const TIMETABLE_DAYS: {
  key: TimetableDayKey;
  label: string;
  short: string;
  jsDay: number; // 0=Sun..6=Sat
}[] = [
  { key: "SATURDAY", label: "Saturday", short: "Sat", jsDay: 6 },
  { key: "SUNDAY", label: "Sunday", short: "Sun", jsDay: 0 },
  { key: "MONDAY", label: "Monday", short: "Mon", jsDay: 1 },
  { key: "TUESDAY", label: "Tuesday", short: "Tue", jsDay: 2 },
  { key: "WEDNESDAY", label: "Wednesday", short: "Wed", jsDay: 3 },
  { key: "THURSDAY", label: "Thursday", short: "Thu", jsDay: 4 },
  { key: "FRIDAY", label: "Friday", short: "Fri", jsDay: 5 },
];

export function createEmptyDays(): Record<TimetableDayKey, TimetableSlot[]> {
  return {
    MONDAY: [],
    TUESDAY: [],
    WEDNESDAY: [],
    THURSDAY: [],
    FRIDAY: [],
    SATURDAY: [],
    SUNDAY: [],
  };
}

export function getTodayDayKey(date: Date = new Date()): TimetableDayKey {
  const jsDay = date.getDay();
  const match = TIMETABLE_DAYS.find((d) => d.jsDay === jsDay);
  return match ? match.key : "MONDAY";
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(":")) return hhmm;
  const [hStr, mStr] = hhmm.split(":");
  const h = parseInt(hStr || "0", 10);
  const m = parseInt(mStr || "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function isTimeCurrentlyActive(startTime: string, endTime: string, now: Date = new Date()): boolean {
  if (!startTime || !endTime) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = startTime.split(":").map((n) => parseInt(n, 10));
  const [eh, em] = endTime.split(":").map((n) => parseInt(n, 10));
  if ([sh, sm, eh, em].some(Number.isNaN)) return false;
  const startMin = (sh || 0) * 60 + (sm || 0);
  const endMin = (eh || 0) * 60 + (em || 0);
  return nowMinutes >= startMin && nowMinutes < endMin;
}

function sanitizeSlot(slot: TimetableSlot): TimetableSlot {
  const clean: TimetableSlot = {
    id: slot.id,
    startTime: slot.startTime,
    endTime: slot.endTime,
    subjectName: slot.subjectName.trim(),
  };
  if (slot.subjectId) clean.subjectId = slot.subjectId;
  if (slot.teacherName?.trim()) clean.teacherName = slot.teacherName.trim();
  if (slot.teacherId) clean.teacherId = slot.teacherId;
  if (slot.isBreak) clean.isBreak = true;
  if (slot.room?.trim()) clean.room = slot.room.trim();
  return clean;
}

function sanitizeDays(
  days: Record<TimetableDayKey, TimetableSlot[]>
): Record<TimetableDayKey, TimetableSlot[]> {
  const cleaned = createEmptyDays();
  (Object.keys(cleaned) as TimetableDayKey[]).forEach((dayKey) => {
    const list = (days[dayKey] || []).map(sanitizeSlot);
    list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    cleaned[dayKey] = list;
  });
  return cleaned;
}

export const timetableService = {
  getDocId(madrassaId: string, classId: string) {
    return `${madrassaId}_${classId}`;
  },

  async getClassTimetable(
    madrassaId: string,
    classId: string
  ): Promise<ClassTimetable | null> {
    const ref = doc(db, COLLECTION, this.getDocId(madrassaId, classId));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const raw = snap.data() as ClassTimetable;
    return {
      ...raw,
      id: snap.id,
      days: { ...createEmptyDays(), ...(raw.days || {}) },
    };
  },

  async saveClassTimetable(
    madrassaId: string,
    classId: string,
    className: string,
    days: Record<TimetableDayKey, TimetableSlot[]>,
    userId: string
  ): Promise<ClassTimetable> {
    const docId = this.getDocId(madrassaId, classId);
    const ref = doc(db, COLLECTION, docId);
    const cleanDays = sanitizeDays(days);

    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        className,
        days: cleanDays,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        madrassaId,
        classId,
        className,
        days: cleanDays,
        createdBy: userId,
        updatedBy: userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      id: docId,
      madrassaId,
      classId,
      className,
      days: cleanDays,
    };
  },
};
