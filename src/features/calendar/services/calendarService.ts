import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { CalendarEvent, CalendarEventCategory, CalendarSettings, Exam } from "@/types/schema";
import { toDateKey } from "@/features/calendar/utils/hijri";

const EVENTS_COLLECTION = "calendarEvents";

export interface CalendarEventInput {
  madrassaId: string;
  title: string;
  description?: string;
  category: CalendarEventCategory;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface UnifiedCalendarItem {
  id: string;
  title: string;
  description?: string;
  category: CalendarEventCategory;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  source: "CALENDAR" | "EXAM" | "ISLAMIC" | "SETTINGS";
  editable: boolean;
  rawEvent?: CalendarEvent;
}

export const calendarService = {
  /**
   * One-time read of all calendar events for a madrassa (no real-time listeners, no composite indexes).
   */
  async getEvents(madrassaId: string): Promise<CalendarEvent[]> {
    const q = query(
      collection(db, EVENTS_COLLECTION),
      where("madrassaId", "==", madrassaId)
    );
    const snapshot = await getDocs(q);
    const events = snapshot.docs.map(
      (d) => ({ id: d.id, ...d.data() } as CalendarEvent)
    );
    events.sort((a, b) => a.startDate.localeCompare(b.startDate));
    return events;
  },

  /**
   * One-time read of active/completed exams in the current academic year to surface on the calendar.
   */
  async getScheduledExams(
    madrassaId: string,
    academicYearId?: string
  ): Promise<UnifiedCalendarItem[]> {
    if (!academicYearId) return [];
    try {
      const q = query(
        collection(db, "exams"),
        where("madrassaId", "==", madrassaId),
        where("academicYearId", "==", academicYearId)
      );
      const snapshot = await getDocs(q);
      const items: UnifiedCalendarItem[] = [];
      snapshot.docs.forEach((d) => {
        const exam = { id: d.id, ...d.data() } as Exam;
        if (exam.status !== "ACTIVE" && exam.status !== "COMPLETED") return;
        const start = exam.startDate?.toDate?.();
        const end = exam.endDate?.toDate?.() || start;
        if (!start) return;
        const startKey = toDateKey(start);
        const endKey = end ? toDateKey(end) : startKey;
        items.push({
          id: `exam-${exam.id}`,
          title: exam.name,
          description: `${exam.examType} Examination (${exam.status.toLowerCase()})`,
          category: "EXAMINATION",
          startDate: startKey,
          endDate: endKey >= startKey ? endKey : startKey,
          source: "EXAM",
          editable: false,
        });
      });
      return items;
    } catch {
      return [];
    }
  },

  async createEvent(
    input: CalendarEventInput,
    userId: string
  ): Promise<CalendarEvent> {
    const cleanEnd = input.endDate >= input.startDate ? input.endDate : input.startDate;
    const payload: Record<string, any> = {
      madrassaId: input.madrassaId,
      title: input.title.trim(),
      category: input.category,
      startDate: input.startDate,
      endDate: cleanEnd,
      createdBy: userId,
      updatedBy: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.description?.trim()) {
      payload.description = input.description.trim();
    }

    const docRef = await addDoc(collection(db, EVENTS_COLLECTION), payload);
    const nowTs = Timestamp.now();
    return {
      id: docRef.id,
      madrassaId: input.madrassaId,
      title: payload.title,
      ...(payload.description ? { description: payload.description } : {}),
      category: input.category,
      startDate: input.startDate,
      endDate: cleanEnd,
      createdBy: userId,
      updatedBy: userId,
      createdAt: nowTs,
      updatedAt: nowTs,
    };
  },

  async updateEvent(
    eventId: string,
    input: CalendarEventInput,
    userId: string
  ): Promise<void> {
    const cleanEnd = input.endDate >= input.startDate ? input.endDate : input.startDate;
    const payload: Record<string, any> = {
      madrassaId: input.madrassaId,
      title: input.title.trim(),
      description: input.description?.trim() || "",
      category: input.category,
      startDate: input.startDate,
      endDate: cleanEnd,
      updatedBy: userId,
      updatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, EVENTS_COLLECTION, eventId), payload);
  },

  async deleteEvent(eventId: string): Promise<void> {
    await deleteDoc(doc(db, EVENTS_COLLECTION, eventId));
  },

  async getCalendarSettings(madrassaId: string): Promise<CalendarSettings> {
    try {
      const ref = doc(db, "madrassas", madrassaId, "settings", "calendar");
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as Partial<CalendarSettings>;
        return {
          madrassaId,
          hijriOffset: typeof data.hijriOffset === "number" ? data.hijriOffset : 0,
          updatedBy: data.updatedBy || "system",
        };
      }
    } catch (err) {
      console.error("Failed to fetch calendar settings:", err);
    }
    return { madrassaId, hijriOffset: 0, updatedBy: "system" };
  },

  async updateHijriOffset(
    madrassaId: string,
    hijriOffset: number,
    userId: string
  ): Promise<void> {
    const clamped = Math.max(-3, Math.min(3, Math.trunc(hijriOffset)));
    const ref = doc(db, "madrassas", madrassaId, "settings", "calendar");
    await setDoc(
      ref,
      {
        madrassaId,
        hijriOffset: clamped,
        updatedBy: userId,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  },
};
