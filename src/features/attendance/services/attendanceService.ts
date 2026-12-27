import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  orderBy,
  limit,
  startAfter,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Attendance, CalendarEvent, DailyAttendanceRecord, LeaveRequest } from "@/types/schema";
import { Role } from "@/types/enums";
import { Student } from "@/features/students/types";
import { differenceInDays, startOfDay, parseISO } from "date-fns";
import { AttendanceSettings } from "@/types/schema";
import { leaveService } from "@/features/leave/services/leaveService";
import { calendarService } from "@/features/calendar/services/calendarService";
import { resolveDayHolidayStatus } from "@/features/calendar/utils/holidayUtils";

const COLLECTION = "attendance";
const STUDENTS_COLLECTION = "students";

export const attendanceService = {
  /**
   * Generates the deterministic document ID: {classId}_{date}
   */
  getDocId: (classId: string, date: string) => `${classId}_${date}`,

  /**
   * Validation rule: Teachers can only edit today and the past 3 days.
   * Principals and above can edit any date.
   */
  canEditAttendance: (dateString: string, role: Role, settings?: Pick<AttendanceSettings, 'allowPastEditDays' | 'allowFutureAttendance'>): boolean => {
    if (role === 'SUPER_ADMIN' || role === 'MANAGEMENT' || role === 'PRINCIPAL') {
      return true;
    }
    const targetDate = startOfDay(parseISO(dateString));
    const today = startOfDay(new Date());
    const diff = differenceInDays(today, targetDate);
    
    const pastDays = settings?.allowPastEditDays ?? 3;
    const allowFuture = settings?.allowFutureAttendance ?? false;
    
    if (diff < 0) { // Future date
      return allowFuture;
    }
    
    return diff >= 0 && diff <= pastDays;
  },

  /**
   * Fetches an attendance document.
   */
  getAttendance: async (madrassaId: string, classId: string, date: string): Promise<Attendance | null> => {
    const q = query(
      collection(db, COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("classId", "==", classId),
      where("date", "==", date),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty && snap.docs.length > 0) {
      return snap.docs[0]!.data() as Attendance;
    }
    return null;
  },

  /**
   * Throws an error if a declared full-day Campus/Class/Special holiday covers this class & date.
   */
  assertAttendanceNotBlocked: async (
    madrassaId: string,
    classId: string,
    date: string,
    prefetchedEvents?: CalendarEvent[]
  ): Promise<void> => {
    const events =
      prefetchedEvents ?? (await calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]));
    const resolved = resolveDayHolidayStatus({
      dateStr: date,
      classId,
      events,
    });
    if (resolved.isAttendanceBlocked) {
      throw new Error(
        `Attendance is blocked on ${date}: "${resolved.title}" is declared as a full-day holiday.`
      );
    }
  },

  /**
   * Initializes a draft attendance document for a class.
   * Uses runTransaction to prevent race conditions (duplicate creation).
   */
  initializeDraft: async (
    madrassaId: string,
    academicYearId: string,
    classId: string,
    date: string, // YYYY-MM-DD
    createdByUserId: string,
    createdByRole: Role,
    settings?: Pick<AttendanceSettings, 'defaultStatus'>,
    prefetchedApprovedLeaves?: Record<string, LeaveRequest>,
    prefetchedCalendarEvents?: CalendarEvent[]
  ): Promise<Attendance> => {
    await attendanceService.assertAttendanceNotBlocked(
      madrassaId,
      classId,
      date,
      prefetchedCalendarEvents
    );
    const docId = attendanceService.getDocId(classId, date);
    const docRef = doc(db, COLLECTION, docId);

    // 1. Fetch active students and approved leaves for this class & date
    const studentsQuery = query(
      collection(db, STUDENTS_COLLECTION),
      where("madrassaId", "==", madrassaId),
      where("classId", "==", classId),
      where("status", "==", "ACTIVE")
    );
    const [studentsSnap, approvedLeaves] = await Promise.all([
      getDocs(studentsQuery),
      prefetchedApprovedLeaves
        ? Promise.resolve(prefetchedApprovedLeaves)
        : leaveService
            .getApprovedStudentLeavesForDate(madrassaId, classId, date)
            .catch(() => ({} as Record<string, LeaveRequest>)),
    ]);
    const students: Student[] = studentsSnap.docs.map((d) => {
      const data = d.data();
      return {
        ...data,
        id: d.id,
        studentId: d.id,
        admissionNo: data.admissionNo || data.studentId || d.id,
      } as unknown as Student;
    });

    // 2. Prepare the map and IDs snapshot
    const studentIds: string[] = [];
    const attendanceMap: Record<string, DailyAttendanceRecord> = {};

    // Use defaultStatus from settings, fallback to PRESENT (approved leaves override to LEAVE)
    const defStatus = settings?.defaultStatus ?? "PRESENT";
    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;

    students.forEach((student) => {
      studentIds.push(student.studentId);
      const approvedLeave = approvedLeaves[student.studentId];
      const status = approvedLeave ? "LEAVE" : defStatus;
      const remarks = approvedLeave
        ? approvedLeave.reason
          ? `Leave approved: ${approvedLeave.reason}`
          : "Approved leave"
        : "";

      if (status === "PRESENT") presentCount++;
      else if (status === "ABSENT") absentCount++;
      else if (status === "LEAVE") leaveCount++;

      attendanceMap[student.studentId] = {
        status,
        remarks,
        markedBy: createdByUserId,
        updatedBy: createdByUserId,
        updatedAt: serverTimestamp() as unknown as Timestamp,
      };
    });

    const totalStudents = students.length;
    const [yearStr, monthStr] = date.split('-');

    // 3. Run Transaction to create if not exists
    try {
      return await runTransaction(db, async (transaction) => {
        const existingDoc = await transaction.get(docRef);
        if (existingDoc.exists()) {
          // Someone else initialized it
          return existingDoc.data() as Attendance;
        }

        const newAttendance: Attendance = {
          id: docId,
          madrassaId,
          academicYearId,
          classId,
          date,
          month: parseInt(monthStr || '0', 10),
          year: parseInt(yearStr || '0', 10),
          studentIds,
          totalStudents,
          presentCount,
          absentCount,
          leaveCount,
          status: "DRAFT",
          locked: false,
          attendance: attendanceMap,
          lastUpdatedRole: createdByRole,
          createdAt: serverTimestamp() as unknown as Timestamp,
          createdBy: createdByUserId,
          updatedAt: serverTimestamp() as unknown as Timestamp,
          updatedBy: createdByUserId,
        };

        transaction.set(docRef, newAttendance);
        return newAttendance;
      });
    } catch (error: any) {
      if (error?.code === 'already-exists' || error?.message?.includes('already-exists')) {
        // Fallback: document was created by a racing request (like React strict mode)
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          return snap.data() as Attendance;
        }
      }
      throw error;
    }
  },

  /**
   * Saves attendance as a draft (does not compute final stats or change status to SUBMITTED).
   */
  saveDraft: async (
    classId: string,
    date: string,
    attendanceMap: Record<string, DailyAttendanceRecord>,
    updatedBy: string,
    role: Role,
    settings?: Pick<AttendanceSettings, 'allowPastEditDays' | 'allowFutureAttendance'>
  ): Promise<void> => {
    if (!attendanceService.canEditAttendance(date, role, settings)) {
      throw new Error("You do not have permission to edit attendance for this date.");
    }
    
    const docId = attendanceService.getDocId(classId, date);
    const docRef = doc(db, COLLECTION, docId);
    
    // First verify it's not locked or blocked by a full-day holiday
    const snap = await getDoc(docRef);
    if (snap.exists() && snap.data().locked) {
      throw new Error("Attendance is locked and cannot be modified.");
    }
    const draftMadrassaId = snap.exists() ? (snap.data().madrassaId as string | undefined) : undefined;
    if (draftMadrassaId) {
      await attendanceService.assertAttendanceNotBlocked(draftMadrassaId, classId, date);
    }

    const studentIds = Object.keys(attendanceMap);
    await updateDoc(docRef, {
      attendance: attendanceMap,
      studentIds,
      totalStudents: studentIds.length,
      lastUpdatedRole: role,
      updatedBy,
      updatedAt: serverTimestamp()
    });
  },

  /**
   * Submits the attendance (calculates counts and changes status to SUBMITTED).
   */
  submitAttendance: async (
    classId: string,
    date: string,
    attendanceMap: Record<string, DailyAttendanceRecord>,
    updatedBy: string,
    role: Role,
    settings?: Pick<AttendanceSettings, 'allowPastEditDays' | 'allowFutureAttendance'>
  ): Promise<void> => {
    if (!attendanceService.canEditAttendance(date, role, settings)) {
      throw new Error("You do not have permission to edit attendance for this date.");
    }

    const docId = attendanceService.getDocId(classId, date);
    const docRef = doc(db, COLLECTION, docId);

    const snap = await getDoc(docRef);
    if (snap.exists() && snap.data().locked) {
      throw new Error("Attendance is locked and cannot be modified.");
    }
    const submitMadrassaId = snap.exists() ? (snap.data().madrassaId as string | undefined) : undefined;
    if (submitMadrassaId) {
      await attendanceService.assertAttendanceNotBlocked(submitMadrassaId, classId, date);
    }

    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;

    Object.values(attendanceMap).forEach((record) => {
      if (record.status === "PRESENT") presentCount++;
      else if (record.status === "ABSENT") absentCount++;
      else if (record.status === "LEAVE") leaveCount++;
    });

    const studentIds = Object.keys(attendanceMap);
    await updateDoc(docRef, {
      attendance: attendanceMap,
      studentIds,
      totalStudents: studentIds.length,
      presentCount,
      absentCount,
      leaveCount,
      status: "SUBMITTED",
      lastUpdatedRole: role,
      updatedBy,
      updatedAt: serverTimestamp()
    });
  },

  /**
   * Principal only: Locks the attendance document to prevent further edits.
   */
  lockAttendance: async (classId: string, date: string, updatedBy: string, role: Role): Promise<void> => {
    if (role !== 'SUPER_ADMIN' && role !== 'MANAGEMENT' && role !== 'PRINCIPAL') {
      throw new Error("Only principals and administrators can lock attendance.");
    }

    const docId = attendanceService.getDocId(classId, date);
    const docRef = doc(db, COLLECTION, docId);
    await updateDoc(docRef, {
      locked: true,
      status: "LOCKED",
      lastUpdatedRole: role,
      updatedBy,
      updatedAt: serverTimestamp()
    });
  },

  /**
   * Principal only: Unlocks the attendance document.
   */
  unlockAttendance: async (classId: string, date: string, updatedBy: string, role: Role): Promise<void> => {
    if (role !== 'SUPER_ADMIN' && role !== 'MANAGEMENT' && role !== 'PRINCIPAL') {
      throw new Error("Only principals and administrators can unlock attendance.");
    }

    const docId = attendanceService.getDocId(classId, date);
    const docRef = doc(db, COLLECTION, docId);
    await updateDoc(docRef, {
      locked: false,
      status: "SUBMITTED",
      lastUpdatedRole: role,
      updatedBy,
      updatedAt: serverTimestamp()
    });
  },

  /**
   * Fetches attendance documents for a class. Optional pagination.
   */
  listAttendance: async (
    madrassaId: string,
    academicYearId?: string,
    classId?: string,
    month?: number,
    year?: number,
    pageSize: number = 100,
    lastDoc?: QueryDocumentSnapshot
  ): Promise<{ attendanceList: Attendance[], lastDoc: QueryDocumentSnapshot | null }> => {
    try {
      const constraints: any[] = [
        where("madrassaId", "==", madrassaId)
      ];

      if (classId) {
        constraints.push(where("classId", "==", classId));
      }

      const q = query(
        collection(db, COLLECTION),
        ...constraints
      );

      const snap = await getDocs(q);
      let docs = snap.docs.map(d => d.data() as Attendance);

      if (academicYearId) {
        docs = docs.filter(d => !d.academicYearId || d.academicYearId === academicYearId);
      }

      if (month !== undefined) {
        docs = docs.filter(d => {
          if (d.month !== undefined) return Number(d.month) === Number(month);
          if (d.date) {
            const m = parseInt(d.date.split('-')[1] || '0', 10);
            return m === Number(month);
          }
          return false;
        });
      }

      if (year !== undefined) {
        docs = docs.filter(d => {
          if (d.year !== undefined) return Number(d.year) === Number(year);
          if (d.date) {
            const y = parseInt(d.date.split('-')[0] || '0', 10);
            return y === Number(year);
          }
          return false;
        });
      }

      // Sort by date descending
      docs.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

      return { attendanceList: docs.slice(0, pageSize), lastDoc: null };
    } catch (error) {
      console.error("Failed to list attendance:", error);
      throw error;
    }
  },

  /**
   * Fetches attendance documents for a class within a custom date range.
   */
  listAttendanceByDateRange: async (
    madrassaId: string,
    academicYearId: string | undefined,
    classId: string,
    startDate: string,
    endDate: string
  ): Promise<{ attendanceList: Attendance[] }> => {
    try {
      const q = query(
        collection(db, COLLECTION),
        where("madrassaId", "==", madrassaId),
        where("classId", "==", classId)
      );

      const snap = await getDocs(q);
      let docs = snap.docs.map(d => d.data() as Attendance);

      if (academicYearId) {
        docs = docs.filter(d => !d.academicYearId || d.academicYearId === academicYearId);
      }

      docs = docs.filter(d => d.date >= startDate && d.date <= endDate);
      docs.sort((a, b) => (a.date || "").localeCompare(b.date || ""));

      return { attendanceList: docs };
    } catch (error) {
      console.error("Failed to list attendance by date range:", error);
      throw error;
    }
  }
};
