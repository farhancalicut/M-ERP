import {
  collection,
  getCountFromServer,
  getDocs,
  query,
  Timestamp,
  where,
} from "firebase/firestore";
import { format } from "date-fns";
import { db } from "@/lib/firebase/firestore";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { paymentService } from "@/features/fees/services/paymentService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { calendarService } from "@/features/calendar/services/calendarService";
import { Attendance, CalendarEvent, FeePayment } from "@/types/schema";

export interface ManagementCounters {
  totalStudents: number;
  totalParents: number;
  totalTeachers: number;
  totalAlumni: number;
  totalClasses: number;
  totalSubjects: number;
}

export interface ManagementFinanceSummary {
  todayFeeCollection: number;
  monthFeeCollection: number;
  monthDonations: number;
  monthExpenses: number;
  monthNetCashflow: number;
  pendingVerificationsCount: number;
  ytdTotalBilled: number;
  ytdTotalCollected: number;
  ytdPendingDues: number;
  ytdCollectionRate: number;
  defaulterStudentCount: number;
}

export interface ManagementAttendanceSummary {
  classesMarkedToday: number;
  totalClasses: number;
  presentToday: number;
  absentToday: number;
  leaveToday: number;
  totalMarkedStudents: number;
  attendanceRate: number;
}

export interface RecentTransactionItem {
  id: string;
  receiptNo: string;
  amount: number;
  paymentMethod: string;
  status: string;
  transactionType: "FEE" | "DONATION" | "EXPENSE";
  remarks: string;
  dateMs: number;
}

export interface ManagementOverviewData {
  counters: ManagementCounters;
  finance: ManagementFinanceSummary;
  attendance: ManagementAttendanceSummary;
  recentTransactions: RecentTransactionItem[];
  upcomingEvents: CalendarEvent[];
  fetchedAt: string;
}

export const managementOverviewService = {
  async getOverview(
    madrassaId: string,
    academicYearId?: string,
    forceRefresh = false
  ): Promise<ManagementOverviewData> {
    const now = new Date();
    const todayStr = format(now, "yyyy-MM-dd");
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthPaymentsQuery = query(
      collection(db, "feePayments"),
      where("madrassaId", "==", madrassaId),
      where("status", "==", "ACTIVE"),
      where("paymentDate", ">=", Timestamp.fromDate(startOfMonth))
    );

    const pendingCountQuery = query(
      collection(db, "feePayments"),
      where("madrassaId", "==", madrassaId),
      where("status", "==", "PENDING")
    );

    const todayAttendanceQuery = query(
      collection(db, "attendance"),
      where("madrassaId", "==", madrassaId),
      where("date", "==", todayStr)
    );

    const [
      countersRes,
      monthPaymentsRes,
      pendingCountRes,
      recentPaymentsRes,
      studentFeesRes,
      todayAttendanceRes,
      eventsRes,
    ] = await Promise.allSettled([
      dashboardService.getManagementDashboardStats(madrassaId, forceRefresh),
      getDocs(monthPaymentsQuery),
      getCountFromServer(pendingCountQuery),
      paymentService.getPayments(madrassaId, {}, 6),
      academicYearId
        ? studentFeeService.getAllStudentFees(madrassaId, academicYearId)
        : Promise.resolve([]),
      getDocs(todayAttendanceQuery),
      calendarService.getEvents(madrassaId),
    ]);

    const rawCounters =
      countersRes.status === "fulfilled" && countersRes.value ? countersRes.value : {};
    const counters: ManagementCounters = {
      totalStudents: Number(rawCounters.totalStudents || 0),
      totalParents: Number(rawCounters.totalParents || 0),
      totalTeachers: Number(rawCounters.totalTeachers || 0),
      totalAlumni: Number(rawCounters.totalAlumni || 0),
      totalClasses: Number(rawCounters.totalClasses || 0),
      totalSubjects: Number(rawCounters.totalSubjects || 0),
    };

    // Monthly cashflow breakdown from ACTIVE feePayments in current month
    let todayFeeCollection = 0;
    let monthFeeCollection = 0;
    let monthDonations = 0;
    let monthExpenses = 0;

    if (monthPaymentsRes.status === "fulfilled") {
      monthPaymentsRes.value.docs.forEach((docSnap) => {
        const p = docSnap.data() as FeePayment & { transactionType?: string };
        const txType = p.transactionType || "FEE";
        const amount = Number(p.amount || 0);
        const payDate = p.paymentDate?.toDate ? p.paymentDate.toDate() : null;

        if (txType === "EXPENSE") {
          monthExpenses += amount;
        } else if (txType === "DONATION") {
          monthDonations += amount;
        } else {
          monthFeeCollection += amount;
          if (payDate && payDate >= startOfToday) {
            todayFeeCollection += amount;
          }
        }
      });
    }

    const pendingVerificationsCount =
      pendingCountRes.status === "fulfilled" ? pendingCountRes.value.data().count : 0;

    // Academic year fee summary
    let ytdTotalBilled = 0;
    let ytdTotalCollected = 0;
    let ytdPendingDues = 0;
    let defaulterStudentCount = 0;

    if (studentFeesRes.status === "fulfilled") {
      studentFeesRes.value.forEach((sf) => {
        const total = Number(sf.totalAmount || 0);
        const paid = Number(sf.paidAmount || 0);
        const due = Number(sf.dueAmount || 0);
        ytdTotalBilled += total;
        ytdTotalCollected += paid;
        ytdPendingDues += due;
        if (due > 0) defaulterStudentCount += 1;
      });
    }

    const ytdCollectionRate =
      ytdTotalBilled > 0 ? Math.min(100, Math.round((ytdTotalCollected / ytdTotalBilled) * 100)) : 0;

    // Recent transactions (up to 5)
    const recentTransactions: RecentTransactionItem[] =
      recentPaymentsRes.status === "fulfilled"
        ? recentPaymentsRes.value.payments.slice(0, 5).map((p) => {
            const extended = p as FeePayment & { transactionType?: string };
            const rawType = extended.transactionType;
            const transactionType: "FEE" | "DONATION" | "EXPENSE" =
              rawType === "EXPENSE"
                ? "EXPENSE"
                : rawType === "DONATION"
                  ? "DONATION"
                  : "FEE";
            const dateMs = p.paymentDate?.toMillis ? p.paymentDate.toMillis() : 0;
            return {
              id: p.id || p.paymentNo || String(dateMs),
              receiptNo: p.receiptNo || p.paymentNo || "-",
              amount: Number(p.amount || 0),
              paymentMethod: p.paymentMethod || "CASH",
              status: p.status || "ACTIVE",
              transactionType,
              remarks:
                p.remarks ||
                (transactionType === "FEE"
                  ? "Student Fee Payment"
                  : transactionType === "DONATION"
                    ? "Donation Received"
                    : "Institutional Expense"),
              dateMs,
            };
          })
        : [];

    // Today's attendance summary
    let classesMarkedToday = 0;
    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    let totalMarkedStudents = 0;

    if (todayAttendanceRes.status === "fulfilled") {
      todayAttendanceRes.value.docs.forEach((docSnap) => {
        const att = docSnap.data() as Attendance;
        if (att.status !== "SUBMITTED" && att.status !== "LOCKED") return;
        classesMarkedToday += 1;
        presentToday += Number(att.presentCount || 0);
        absentToday += Number(att.absentCount || 0);
        leaveToday += Number(att.leaveCount || 0);
        totalMarkedStudents += Number(att.totalStudents || 0);
      });
    }

    const attendanceRate =
      totalMarkedStudents > 0 ? Math.round((presentToday / totalMarkedStudents) * 100) : 0;

    // Upcoming calendar events
    const upcomingEvents: CalendarEvent[] =
      eventsRes.status === "fulfilled"
        ? eventsRes.value
            .filter((ev) => (ev.endDate || ev.startDate) >= todayStr)
            .slice(0, 4)
        : [];

    return {
      counters,
      finance: {
        todayFeeCollection,
        monthFeeCollection,
        monthDonations,
        monthExpenses,
        monthNetCashflow: monthFeeCollection + monthDonations - monthExpenses,
        pendingVerificationsCount,
        ytdTotalBilled,
        ytdTotalCollected,
        ytdPendingDues,
        ytdCollectionRate,
        defaulterStudentCount,
      },
      attendance: {
        classesMarkedToday,
        totalClasses: counters.totalClasses,
        presentToday,
        absentToday,
        leaveToday,
        totalMarkedStudents,
        attendanceRate,
      },
      recentTransactions,
      upcomingEvents,
      fetchedAt: now.toISOString(),
    };
  },
};
