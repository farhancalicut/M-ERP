import { collection, getDocs, query, where } from "firebase/firestore";
import { differenceInDays, format } from "date-fns";
import { toValidDate } from "@/utils/date";
import { db } from "@/lib/firebase/firestore";
import { classService } from "@/features/academic/services/classService";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { calendarService } from "@/features/calendar/services/calendarService";
import { resolveDayHolidayStatus } from "@/features/calendar/utils/holidayUtils";
import { marksService } from "@/features/exams/services/marksService";
import { CalendarEvent, Exam, LeaveRequest, Madrassa, Mark, User } from "@/types/schema";

export type ActionAlertSeverity = "HIGH" | "MEDIUM";

export interface RoleActionAlert {
  id: string;
  title: string;
  description: string;
  href: string;
  ctaLabel: string;
  severity: ActionAlertSeverity;
  category: "LEAVE" | "ATTENDANCE" | "EXAMS" | "SUBSCRIPTION" | "SETUP";
  count?: number;
}

export const actionAlertsService = {
  async getPendingActions(
    userData: User,
    madrassa: Madrassa | null,
    academicYearId?: string
  ): Promise<RoleActionAlert[]> {
    const role = userData.role;
    const madrassaId = userData.madrassaId;
    if (!madrassaId) return [];

    if (role === "MANAGEMENT") {
      return this.getManagementActions(madrassaId, madrassa);
    }
    if (role === "PRINCIPAL") {
      return this.getPrincipalActions(madrassaId, academicYearId);
    }
    if (role === "TEACHER") {
      return this.getTeacherActions(userData, academicYearId);
    }
    return [];
  },

  async getManagementActions(
    madrassaId: string,
    madrassa: Madrassa | null
  ): Promise<RoleActionAlert[]> {
    const alerts: RoleActionAlert[] = [];

    try {
      const leaveQ = query(
        collection(db, "leaveRequests"),
        where("madrassaId", "==", madrassaId),
        where("status", "==", "PENDING")
      );
      const leaveSnap = await getDocs(leaveQ);
      const pendingLeaves = leaveSnap.docs.map((d) => d.data() as LeaveRequest);
      const staffLeaves = pendingLeaves.filter((l) => l.type === "STAFF");
      const studentLeaves = pendingLeaves.filter((l) => l.type === "STUDENT");

      if (staffLeaves.length > 0) {
        alerts.push({
          id: "mgmt-staff-leaves",
          title: `${staffLeaves.length} Staff Leave ${staffLeaves.length === 1 ? "Request" : "Requests"} Pending`,
          description: `From ${staffLeaves.slice(0, 2).map((l) => l.requesterName).join(", ")}${staffLeaves.length > 2 ? ` and ${staffLeaves.length - 2} more` : ""}.`,
          href: "/leave",
          ctaLabel: "Review Leaves",
          severity: "HIGH",
          category: "LEAVE",
          count: staffLeaves.length,
        });
      }

      if (studentLeaves.length > 0) {
        alerts.push({
          id: "mgmt-student-leaves",
          title: `${studentLeaves.length} Student Leave ${studentLeaves.length === 1 ? "Request" : "Requests"} Pending`,
          description: "Waiting for review in Leave Management.",
          href: "/leave",
          ctaLabel: "View Leaves",
          severity: "MEDIUM",
          category: "LEAVE",
          count: studentLeaves.length,
        });
      }
    } catch (err) {
      console.error("Failed to check management leave alerts:", err);
    }

    const expiryDate = toValidDate(madrassa?.subscriptionExpiry);
    if (expiryDate) {
      const daysRemaining = differenceInDays(expiryDate, new Date());
      if (daysRemaining < 0) {
        alerts.push({
          id: "mgmt-sub-expired",
          title: "Subscription Expired (Grace Period)",
          description: `Expired ${Math.abs(daysRemaining)} ${Math.abs(daysRemaining) === 1 ? "day" : "days"} ago. Renew soon to prevent lock.`,
          href: "/settings/subscription",
          ctaLabel: "Renew Now",
          severity: "HIGH",
          category: "SUBSCRIPTION",
        });
      } else if (daysRemaining <= 14) {
        alerts.push({
          id: "mgmt-sub-expiring",
          title: `Subscription Expiring in ${daysRemaining} ${daysRemaining === 1 ? "Day" : "Days"}`,
          description: "Review your subscription plan and renew before expiry.",
          href: "/settings/subscription",
          ctaLabel: "Manage Plan",
          severity: "MEDIUM",
          category: "SUBSCRIPTION",
        });
      }
    }

    if (madrassa && madrassa.isSetupComplete === false) {
      alerts.push({
        id: "mgmt-setup-incomplete",
        title: "Institution Setup Incomplete",
        description: "Complete your general settings and academic configuration.",
        href: "/settings/general",
        ctaLabel: "Complete Setup",
        severity: "MEDIUM",
        category: "SETUP",
      });
    }

    return alerts;
  },

  async getPrincipalActions(
    madrassaId: string,
    academicYearId?: string
  ): Promise<RoleActionAlert[]> {
    const alerts: RoleActionAlert[] = [];
    const todayDate = format(new Date(), "yyyy-MM-dd");

    const tasks = await Promise.allSettled([
      // 1. Pending leaves
      getDocs(
        query(
          collection(db, "leaveRequests"),
          where("madrassaId", "==", madrassaId),
          where("status", "==", "PENDING")
        )
      ),
      // 2. Active classes
      classService.getClasses(madrassaId, "ACTIVE", undefined, 100),
      // 3. Today's attendance docs
      getDocs(
        query(
          collection(db, "attendance"),
          where("madrassaId", "==", madrassaId),
          where("date", "==", todayDate)
        )
      ),
      // 4. Submitted marks waiting lock/review (if academicYearId available)
      academicYearId
        ? getDocs(
            query(
              collection(db, "marks"),
              where("madrassaId", "==", madrassaId),
              where("academicYearId", "==", academicYearId),
              where("status", "==", "SUBMITTED")
            )
          )
        : Promise.resolve(null),
      // 5. Calendar events (holidays / working day overrides)
      calendarService.getEvents(madrassaId),
      // 6. Attendance settings (weekly off days)
      attendanceSettingsService.getAttendanceSettings(madrassaId),
    ]);

    const [leaveRes, classRes, attRes, marksRes, calendarRes, attSettingsRes] = tasks;

    if (leaveRes.status === "fulfilled") {
      const pendingLeaves = leaveRes.value.docs.map((d) => d.data() as LeaveRequest);
      const staffLeaves = pendingLeaves.filter((l) => l.type === "STAFF");
      const studentLeaves = pendingLeaves.filter((l) => l.type === "STUDENT");

      if (staffLeaves.length > 0) {
        alerts.push({
          id: "prin-staff-leaves",
          title: `${staffLeaves.length} Staff Leave ${staffLeaves.length === 1 ? "Request" : "Requests"} Pending`,
          description: `From ${staffLeaves.slice(0, 2).map((l) => l.requesterName).join(", ")}${staffLeaves.length > 2 ? ` +${staffLeaves.length - 2} more` : ""}.`,
          href: "/leave",
          ctaLabel: "Review Leaves",
          severity: "HIGH",
          category: "LEAVE",
          count: staffLeaves.length,
        });
      }

      if (studentLeaves.length > 0) {
        alerts.push({
          id: "prin-student-leaves",
          title: `${studentLeaves.length} Student Leave ${studentLeaves.length === 1 ? "Request" : "Requests"} Pending`,
          description: "Pending leave requests awaiting approval.",
          href: "/leave",
          ctaLabel: "View Leaves",
          severity: "MEDIUM",
          category: "LEAVE",
          count: studentLeaves.length,
        });
      }
    }

    if (classRes.status === "fulfilled" && attRes.status === "fulfilled") {
      const activeClasses = classRes.value.classes || [];
      const calendarEvents =
        calendarRes.status === "fulfilled" ? calendarRes.value : ([] as CalendarEvent[]);
      const weekendDays =
        attSettingsRes.status === "fulfilled" && attSettingsRes.value?.weekendDays
          ? attSettingsRes.value.weekendDays
          : [0, 6];

      const workingClasses = activeClasses.filter((c) => {
        if (!c.id) return false;
        const holidayStatus = resolveDayHolidayStatus({
          dateStr: todayDate,
          classId: c.id,
          events: calendarEvents,
          weekendDays,
        });
        return !holidayStatus.isAttendanceBlocked && holidayStatus.status !== "WEEKLY_HOLIDAY";
      });

      const submittedClassIds = new Set<string>();
      attRes.value.docs.forEach((d) => {
        const data = d.data() as any;
        if (data.status === "SUBMITTED" || data.status === "LOCKED") {
          submittedClassIds.add(data.classId);
        }
      });

      const pendingClasses = workingClasses.filter(
        (c) => c.id && !submittedClassIds.has(c.id)
      );
      if (pendingClasses.length > 0) {
        alerts.push({
          id: "prin-attendance-pending",
          title: `Today's Attendance Pending (${pendingClasses.length}/${workingClasses.length} Classes)`,
          description: `Not yet submitted for ${pendingClasses.slice(0, 3).map((c) => c.name).join(", ")}${pendingClasses.length > 3 ? ` +${pendingClasses.length - 3} more` : ""}.`,
          href: "/attendance",
          ctaLabel: "Check Attendance",
          severity: "MEDIUM",
          category: "ATTENDANCE",
          count: pendingClasses.length,
        });
      }
    }

    if (marksRes.status === "fulfilled" && marksRes.value) {
      const unlockedSubmitted = marksRes.value.docs
        .map((d) => d.data() as Mark)
        .filter((m) => !m.locked);
      if (unlockedSubmitted.length > 0) {
        alerts.push({
          id: "prin-marks-lock",
          title: `${unlockedSubmitted.length} Submitted Mark ${unlockedSubmitted.length === 1 ? "Sheet" : "Sheets"} Ready to Review`,
          description: "Teachers have submitted marks that are awaiting lock/result publishing.",
          href: "/marks",
          ctaLabel: "Review Marks",
          severity: "MEDIUM",
          category: "EXAMS",
          count: unlockedSubmitted.length,
        });
      }
    }

    return alerts;
  },

  async getTeacherActions(
    userData: User,
    academicYearId?: string
  ): Promise<RoleActionAlert[]> {
    const alerts: RoleActionAlert[] = [];
    const madrassaId = userData.madrassaId;
    const assignedClassIds = userData.assignedClassIds || [];
    const myUid = userData.uid || userData.id || "";
    const todayDate = format(new Date(), "yyyy-MM-dd");

    const [allClassesRes, calendarEvents, attSettings] = await Promise.all([
      classService.getClasses(madrassaId, "ACTIVE", undefined, 200).catch(() => ({ classes: [] })),
      calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
      attendanceSettingsService.getAttendanceSettings(madrassaId).catch(() => null),
    ]);

    const assignedSet = new Set(assignedClassIds);
    const activeClasses = (allClassesRes.classes || []).filter(
      (c) =>
        c.id &&
        (assignedSet.has(c.id) || (Boolean(myUid) && c.classTeacherId === myUid))
    );
    if (activeClasses.length === 0) return [];

    const activeClassIds = activeClasses.map((c) => c.id!).filter(Boolean);
    const weekendDays = attSettings?.weekendDays ?? [0, 6];

    // 1. Check Today's Attendance only for non-holiday working assigned classes
    const workingAssignedClasses = activeClasses.filter((cls) => {
      const holidayStatus = resolveDayHolidayStatus({
        dateStr: todayDate,
        classId: cls.id!,
        events: calendarEvents,
        weekendDays,
      });
      return !holidayStatus.isAttendanceBlocked && holidayStatus.status !== "WEEKLY_HOLIDAY";
    });

    const attChecks = await Promise.all(
      workingAssignedClasses.map(async (cls) => {
        try {
          const att = await attendanceService.getAttendance(madrassaId, cls.id!, todayDate);
          const done = att && (att.status === "SUBMITTED" || att.status === "LOCKED");
          return done ? null : cls;
        } catch {
          return null;
        }
      })
    );
    const pendingAttClasses = attChecks.filter((c): c is NonNullable<typeof c> => !!c);
    if (pendingAttClasses.length > 0) {
      const targetHref =
        pendingAttClasses.length === 1
          ? `/attendance/${pendingAttClasses[0]!.id}?date=${todayDate}`
          : "/attendance";
      alerts.push({
        id: "tchr-attendance-pending",
        title: `Today's Attendance Pending (${pendingAttClasses.length} ${pendingAttClasses.length === 1 ? "Class" : "Classes"})`,
        description: `Please mark attendance for ${pendingAttClasses.map((c) => c.name).join(", ")}.`,
        href: targetHref,
        ctaLabel: "Mark Attendance",
        severity: "HIGH",
        category: "ATTENDANCE",
        count: pendingAttClasses.length,
      });
    }

    // 2. Check Pending Student Leaves for teacher's assigned classes
    try {
      const leaveQ = query(
        collection(db, "leaveRequests"),
        where("madrassaId", "==", madrassaId),
        where("type", "==", "STUDENT"),
        where("status", "==", "PENDING")
      );
      const leaveSnap = await getDocs(leaveQ);
      const assignedSet = new Set(activeClassIds.length > 0 ? activeClassIds : assignedClassIds);
      const studentLeaves = leaveSnap.docs
        .map((d) => d.data() as LeaveRequest)
        .filter((l) => l.classId && assignedSet.has(l.classId));

      if (studentLeaves.length > 0) {
        alerts.push({
          id: "tchr-student-leaves",
          title: `${studentLeaves.length} Student Leave ${studentLeaves.length === 1 ? "Request" : "Requests"} Need Review`,
          description: `From ${studentLeaves.slice(0, 2).map((l) => l.requesterName).join(", ")}${studentLeaves.length > 2 ? ` +${studentLeaves.length - 2} more` : ""}.`,
          href: "/teacher/leave",
          ctaLabel: "Review Leaves",
          severity: "HIGH",
          category: "LEAVE",
          count: studentLeaves.length,
        });
      }
    } catch (err) {
      console.error("Failed to check teacher student leaves:", err);
    }

    // 3. Check Active Exams requiring marks entry
    if (academicYearId && activeClassIds.length > 0) {
      try {
        const examsQ = query(
          collection(db, "exams"),
          where("madrassaId", "==", madrassaId),
          where("academicYearId", "==", academicYearId),
          where("status", "==", "ACTIVE")
        );
        const examsSnap = await getDocs(examsQ);
        const activeExams = examsSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Exam));

        for (const exam of activeExams) {
          const matchingClassIds = (exam.classIds || []).filter((cid) => activeClassIds.includes(cid));
          if (matchingClassIds.length === 0 || !exam.id) continue;

          const markDocs = await Promise.all(
            matchingClassIds.map((cid) => marksService.getMarks(exam.id!, cid).catch(() => null))
          );
          const pendingCount = markDocs.filter((m) => !m || (!m.submitted && !m.locked)).length;
          if (pendingCount > 0) {
            alerts.push({
              id: `tchr-marks-${exam.id}`,
              title: `Marks Entry Pending: ${exam.name}`,
              description: `${pendingCount} ${pendingCount === 1 ? "class" : "classes"} still waiting for marks submission.`,
              href: `/marks/${exam.id}`,
              ctaLabel: "Enter Marks",
              severity: "MEDIUM",
              category: "EXAMS",
              count: pendingCount,
            });
          }
        }
      } catch (err) {
        console.error("Failed to check teacher exam marks:", err);
      }
    }

    return alerts;
  },
};
