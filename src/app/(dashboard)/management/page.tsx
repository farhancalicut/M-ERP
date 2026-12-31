"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { differenceInDays, format, parseISO } from "date-fns";
import { toValidDate } from "@/utils/date";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BellRing,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  HeartHandshake,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { useAuthStore } from "@/stores/authStore";
import { StatCard } from "@/components/dashboard/StatCard";
import { PendingLeavesWidget } from "@/features/leave/components/PendingLeavesWidget";
import { NoticeBoardWidget } from "@/features/notifications/components/NoticeBoardWidget";
import {
  managementOverviewService,
  ManagementOverviewData,
} from "@/features/dashboard/services/managementOverviewService";
import { getHijriDate } from "@/features/calendar/utils/hijri";
import { CalendarEventCategory } from "@/types/enums";
import { formatCurrency } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const CATEGORY_DOT_COLORS: Record<CalendarEventCategory, string> = {
  MADRASSA_EVENT: "bg-[#ABC270]",
  ISLAMIC_DAY: "bg-emerald-500",
  HOLIDAY: "bg-rose-500",
  SPECIAL_HOLIDAY: "bg-red-600",
  WORKING_DAY: "bg-teal-600",
  EXAMINATION: "bg-orange-500",
  CELEBRATION: "bg-amber-500",
  MEETING: "bg-sky-500",
  OTHER: "bg-slate-500",
};

const CATEGORY_LABELS: Record<CalendarEventCategory, string> = {
  MADRASSA_EVENT: "Event",
  ISLAMIC_DAY: "Islamic Day",
  HOLIDAY: "Holiday",
  SPECIAL_HOLIDAY: "Special Holiday",
  WORKING_DAY: "Working Day",
  EXAMINATION: "Exam",
  CELEBRATION: "Programme",
  MEETING: "Meeting",
  OTHER: "Important",
};

export default function ManagementDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { userData, madrassa, currentAcademicYear } = useAuthStore();
  const [forceRefreshing, setForceRefreshing] = useState(false);

  const madrassaId = userData?.madrassaId;
  const academicYearId = currentAcademicYear?.id;

  const queryKey = useMemo(
    () => ["managementDashboardOverview", madrassaId, academicYearId],
    [madrassaId, academicYearId]
  );

  const {
    data: overview,
    isLoading,
    isFetching,
  } = useQuery<ManagementOverviewData>({
    queryKey,
    queryFn: () => managementOverviewService.getOverview(madrassaId!, academicYearId, false),
    enabled: !!madrassaId,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const handleRefresh = async () => {
    if (!madrassaId || forceRefreshing) return;
    setForceRefreshing(true);
    try {
      const fresh = await managementOverviewService.getOverview(
        madrassaId,
        academicYearId,
        true
      );
      queryClient.setQueryData(queryKey, fresh);
    } catch (error) {
      console.error("Failed to refresh management dashboard:", error);
    } finally {
      setForceRefreshing(false);
    }
  };

  const loading = isLoading || forceRefreshing;
  const counters = overview?.counters;
  const finance = overview?.finance;
  const attendance = overview?.attendance;
  const recentTransactions = overview?.recentTransactions || [];
  const upcomingEvents = overview?.upcomingEvents || [];

  const todayGregorian = format(new Date(), "EEEE, dd/MM/yyyy");
  const todayHijri = useMemo(() => getHijriDate(new Date()).formatted, []);

  const subscriptionAlert = useMemo(() => {
    const expiryDate = toValidDate(madrassa?.subscriptionExpiry);
    if (!expiryDate) return null;
    const daysRemaining = differenceInDays(expiryDate, new Date());
    if (daysRemaining < 0) {
      return {
        label: `Plan expired ${Math.abs(daysRemaining)}d ago`,
        urgent: true,
      };
    }
    if (daysRemaining <= 14) {
      return {
        label: `Plan renews in ${daysRemaining}d`,
        urgent: daysRemaining <= 5,
      };
    }
    return null;
  }, [madrassa?.subscriptionExpiry]);

  const attendanceCompletionPct =
    attendance && attendance.totalClasses > 0
      ? Math.min(100, Math.round((attendance.classesMarkedToday / attendance.totalClasses) * 100))
      : 0;

  const managementHubLinks = [
    {
      label: "Add Student",
      sub: "New admission",
      icon: UserPlus,
      href: "/students/new",
      tone: "bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]",
    },
    {
      label: "Collect Fees",
      sub: "Fee & dues",
      icon: CreditCard,
      href: "/finance",
      tone: "bg-[#FEC868]/25 text-[#855B00] dark:text-[#FEC868]",
    },
    {
      label: "Staff & Payroll",
      sub: "Manage teachers",
      icon: Users,
      href: "/staff",
      tone: "bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]",
    },
    {
      label: "Send Notice",
      sub: "Broadcast alert",
      icon: BellRing,
      href: "/notices",
      tone: "bg-[#FDA769]/20 text-[#9A420C] dark:text-[#FDA769]",
    },
    {
      label: "Calendar",
      sub: "Events & holidays",
      icon: CalendarDays,
      href: "/calendar",
      tone: "bg-[#FEC868]/25 text-[#855B00] dark:text-[#FEC868]",
    },
    {
      label: "PDF Reports",
      sub: "Attendance & fees",
      icon: BarChart3,
      href: "/reports",
      tone: "bg-muted text-foreground",
    },
  ];

  return (
    <RoleGuard allowedRoles={["SUPER_ADMIN", "MANAGEMENT"]}>
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        {/* Executive Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-card px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl border border-border shadow-xs">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Welcome back, {userData?.displayName || "Admin"}
              </h1>
              <Badge
                variant="outline"
                className="bg-primary/10 text-primary border-primary/20 px-2 py-0 text-[11px] font-semibold"
              >
                <ShieldCheck className="w-3 h-3 mr-1" />
                Management
              </Badge>
              {currentAcademicYear?.name && (
                <Badge
                  variant="secondary"
                  className="px-2 py-0 text-[11px] font-semibold bg-muted text-muted-foreground"
                >
                  AY {currentAcademicYear.name}
                </Badge>
              )}
              {subscriptionAlert && (
                <Link href="/settings/subscription">
                  <Badge
                    className={cn(
                      "px-2 py-0 text-[11px] font-semibold border-0 cursor-pointer",
                      subscriptionAlert.urgent
                        ? "bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-950/50 dark:text-red-300"
                        : "bg-[#FEC868]/30 text-[#473C33] hover:bg-[#FEC868]/45 dark:text-[#FEC868]"
                    )}
                  >
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    {subscriptionAlert.label}
                  </Badge>
                </Link>
              )}
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {madrassa?.name ? `${madrassa.name} • ` : ""}
              {todayGregorian} • {todayHijri}
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch md:self-auto">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="flex-1 md:flex-initial rounded-xl h-8 px-3 text-xs font-semibold border-border"
            >
              <Link href="/reports">
                <FileText className="h-3.5 w-3.5 mr-1.5" />
                Reports
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={loading || isFetching}
              className="flex-1 md:flex-initial border-border hover:bg-muted text-foreground transition-all gap-1.5 rounded-xl h-8 px-3 text-xs font-semibold"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", (loading || isFetching) && "animate-spin")}
              />
              <span>Refresh</span>
            </Button>
          </div>
        </div>

        {/* Top Executive KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          <div onClick={() => router.push("/students")} className="cursor-pointer">
            <StatCard
              title="TOTAL STUDENTS"
              value={loading ? "..." : counters?.totalStudents ?? 0}
              icon={Users}
              colorTheme="teal"
              trend={{ label: `${counters?.totalClasses ?? 0} Classes` }}
              description={`${counters?.totalParents ?? 0} registered parents`}
            />
          </div>

          <div onClick={() => router.push("/staff")} className="cursor-pointer">
            <StatCard
              title="TOTAL STAFF"
              value={loading ? "..." : counters?.totalTeachers ?? 0}
              icon={UserCheck}
              colorTheme="mint"
              trend={{ label: `${counters?.totalSubjects ?? 0} Subjects` }}
              description="Active teachers & principal"
            />
          </div>

          <div onClick={() => router.push("/finance")} className="cursor-pointer">
            <StatCard
              title="MONTH COLLECTION"
              value={loading ? "..." : formatCurrency(finance?.monthFeeCollection ?? 0)}
              icon={Wallet}
              colorTheme="tan"
              trend={{
                label: loading
                  ? "..."
                  : `Today: ${formatCurrency(finance?.todayFeeCollection ?? 0)}`,
              }}
              description="Fee payments this month"
            />
          </div>

          <div onClick={() => router.push("/finance")} className="cursor-pointer">
            <StatCard
              title="PENDING FEE DUES"
              value={loading ? "..." : formatCurrency(finance?.ytdPendingDues ?? 0)}
              icon={IndianRupee}
              colorTheme={(finance?.ytdPendingDues ?? 0) > 0 ? "red" : "mint"}
              trend={{
                label: loading ? "..." : `${finance?.ytdCollectionRate ?? 0}% Collected`,
                isPositive: (finance?.ytdCollectionRate ?? 0) >= 75,
              }}
              description={`${finance?.defaulterStudentCount ?? 0} students with due balance`}
            />
          </div>
        </div>

        {/* Middle Operational Grid: Financial Overview + Today's Pulse & Hub */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Finance & Cashflow Card */}
          <Card className="lg:col-span-7 rounded-2xl border-border bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-3.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#ABC270]" />
                  Financial Health & Cashflow
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground font-medium">
                  {format(new Date(), "MMMM yyyy")} cashflow & academic year fee recovery
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="text-xs font-semibold rounded-xl border-border h-8 px-3 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]"
              >
                <Link href="/finance">
                  Open Finance <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </CardHeader>

            <CardContent className="p-5 space-y-5">
              {/* Academic Year Fee Progress */}
              <div className="p-4 rounded-xl border border-border bg-muted/25 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Academic Year Fee Recovery
                  </span>
                  <span className="text-xs font-bold text-[#5A7224] dark:text-[#ABC270]">
                    {loading ? "..." : `${finance?.ytdCollectionRate ?? 0}% Collected`}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#ABC270] transition-all duration-500"
                    style={{ width: `${finance?.ytdCollectionRate ?? 0}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Total Billed</p>
                    <p className="font-bold text-foreground">
                      {loading ? "..." : formatCurrency(finance?.ytdTotalBilled ?? 0)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Collected</p>
                    <p className="font-bold text-[#5A7224] dark:text-[#ABC270]">
                      {loading ? "..." : formatCurrency(finance?.ytdTotalCollected ?? 0)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Outstanding</p>
                    <p className="font-bold text-[#9A420C] dark:text-[#FDA769]">
                      {loading ? "..." : formatCurrency(finance?.ytdPendingDues ?? 0)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Monthly Cashflow Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Fee Income
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-foreground mt-1 truncate">
                    {loading ? "..." : formatCurrency(finance?.monthFeeCollection ?? 0)}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <HeartHandshake className="w-3 h-3 text-[#ABC270]" />
                    Donations
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-foreground mt-1 truncate">
                    {loading ? "..." : formatCurrency(finance?.monthDonations ?? 0)}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-border bg-card">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Expenses
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-[#9A420C] dark:text-[#FDA769] mt-1 truncate">
                    {loading ? "..." : formatCurrency(finance?.monthExpenses ?? 0)}
                  </p>
                </div>

                <div className="p-3 rounded-xl border border-border bg-muted/30">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Net Balance
                  </p>
                  <p
                    className={cn(
                      "text-sm sm:text-base font-extrabold mt-1 truncate",
                      (finance?.monthNetCashflow ?? 0) >= 0
                        ? "text-[#5A7224] dark:text-[#ABC270]"
                        : "text-red-600 dark:text-red-400"
                    )}
                  >
                    {loading ? "..." : formatCurrency(finance?.monthNetCashflow ?? 0)}
                  </p>
                </div>
              </div>

              {/* Pending Verifications Alert */}
              {!loading && (finance?.pendingVerificationsCount ?? 0) > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#FEC868]/20 border border-[#FEC868]/40 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#473C33] dark:text-[#FEC868]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {finance?.pendingVerificationsCount} payment{" "}
                      {finance?.pendingVerificationsCount === 1 ? "entry" : "entries"} pending
                      verification
                    </span>
                  </div>
                  <Link
                    href="/finance"
                    className="font-bold underline underline-offset-2 text-[#473C33] dark:text-[#FEC868]"
                  >
                    Review in Finance
                  </Link>
                </div>
              )}

              {/* Recent Transactions */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Recent Transactions
                  </h3>
                  <Link
                    href="/finance"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {loading ? (
                  <div className="py-6 text-center text-xs text-muted-foreground animate-pulse">
                    Loading recent financial activity...
                  </div>
                ) : recentTransactions.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground border border-dashed rounded-xl">
                    No financial transactions recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border/60 border border-border rounded-xl overflow-hidden">
                    {recentTransactions.map((tx) => {
                      const isExpense = tx.transactionType === "EXPENSE";
                      const dateLabel = tx.dateMs
                        ? format(new Date(tx.dateMs), "dd/MM/yyyy")
                        : "-";
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-card hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={cn(
                                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                                isExpense
                                  ? "bg-[#FDA769]/20 text-[#9A420C] dark:text-[#FDA769]"
                                  : "bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]"
                              )}
                            >
                              {isExpense ? (
                                <ArrowUpRight className="w-4 h-4" />
                              ) : (
                                <ArrowDownRight className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">
                                {tx.remarks}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {tx.receiptNo} • {tx.paymentMethod} • {dateLabel}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p
                              className={cn(
                                "text-xs sm:text-sm font-bold",
                                isExpense
                                  ? "text-[#9A420C] dark:text-[#FDA769]"
                                  : "text-[#5A7224] dark:text-[#ABC270]"
                              )}
                            >
                              {isExpense ? "-" : "+"}
                              {formatCurrency(tx.amount)}
                            </p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {tx.status}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Right Column: Today's Attendance Pulse + Management Hub */}
          <div className="lg:col-span-5 space-y-5">
            {/* Today's Institution Attendance Pulse */}
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[#ABC270]" />
                    Today&apos;s Attendance Pulse
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground font-medium">
                    Daily submission across active classes
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="text-xs font-semibold rounded-xl border-border h-8 px-3"
                >
                  <Link href="/reports">PDF Report</Link>
                </Button>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Classes Submitted Today
                    </span>
                    <span className="font-bold text-foreground">
                      {loading
                        ? "..."
                        : `${attendance?.classesMarkedToday ?? 0} / ${attendance?.totalClasses ?? 0} Classes (${attendanceCompletionPct}%)`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#ABC270] transition-all duration-500"
                      style={{ width: `${attendanceCompletionPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2.5 rounded-xl border border-border bg-[#ABC270]/10">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Present</p>
                    <p className="text-base font-extrabold text-[#5A7224] dark:text-[#ABC270] mt-0.5">
                      {loading ? "..." : attendance?.presentToday ?? 0}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl border border-border bg-[#FDA769]/10">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Absent</p>
                    <p className="text-base font-extrabold text-[#9A420C] dark:text-[#FDA769] mt-0.5">
                      {loading ? "..." : attendance?.absentToday ?? 0}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl border border-border bg-[#FEC868]/15">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Leave</p>
                    <p className="text-base font-extrabold text-[#855B00] dark:text-[#FEC868] mt-0.5">
                      {loading ? "..." : attendance?.leaveToday ?? 0}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl border border-border bg-muted/30">
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Rate</p>
                    <p className="text-base font-extrabold text-foreground mt-0.5">
                      {loading ? "..." : `${attendance?.attendanceRate ?? 0}%`}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Management Hub */}
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-border/60">
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#FEC868]" />
                  Management Hub
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground font-medium">
                  Quick access to core administrative operations
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 grid grid-cols-2 gap-3">
                {managementHubLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 p-3 border border-border rounded-xl hover:border-[#ABC270]/60 hover:bg-[#ABC270]/10 transition-all group bg-card"
                  >
                    <div
                      className={cn(
                        "w-9 h-9 shrink-0 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform",
                        item.tone
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-foreground truncate">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">{item.sub}</p>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Bottom Split: Pending Leaves + Upcoming Events + Notice Board */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Action Required: Pending Leaves */}
          <div className="w-full">
            <PendingLeavesWidget />
          </div>

          {/* Upcoming Madrassa Calendar Events */}
          <Card className="rounded-2xl border-border bg-card shadow-xs h-full flex flex-col overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3 border-b border-border/60">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-[#ABC270]" />
                  Upcoming Events
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground font-medium">
                  Next scheduled madrassa dates
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="text-xs font-semibold rounded-xl border-border h-8 px-3 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]"
              >
                <Link href="/calendar">Calendar</Link>
              </Button>
            </CardHeader>

            <CardContent className="p-5 flex-1">
              {loading ? (
                <div className="py-10 text-center text-xs text-muted-foreground animate-pulse">
                  Loading upcoming events...
                </div>
              ) : upcomingEvents.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground rounded-xl border border-dashed border-border/80 space-y-2">
                  <p>No upcoming events scheduled.</p>
                  <Button variant="outline" size="sm" asChild className="rounded-xl text-xs h-8">
                    <Link href="/calendar">Add Calendar Event</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingEvents.map((ev) => {
                    let dateRange = ev.startDate;
                    try {
                      const startFmt = format(parseISO(ev.startDate), "dd/MM/yyyy");
                      const endFmt =
                        ev.endDate && ev.endDate !== ev.startDate
                          ? ` - ${format(parseISO(ev.endDate), "dd/MM/yyyy")}`
                          : "";
                      dateRange = `${startFmt}${endFmt}`;
                    } catch {
                      dateRange = ev.startDate;
                    }

                    return (
                      <div
                        key={ev.id}
                        className="flex items-start gap-3 border-b border-border/60 pb-3 last:border-0 last:pb-0"
                      >
                        <div className="px-2.5 py-1.5 rounded-xl bg-muted/60 border border-border text-center shrink-0 min-w-[64px]">
                          <p className="text-[11px] font-bold text-foreground leading-tight">
                            {dateRange}
                          </p>
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full shrink-0",
                                CATEGORY_DOT_COLORS[ev.category] || "bg-slate-400"
                              )}
                            />
                            <p className="text-sm font-bold text-foreground truncate">{ev.title}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              variant="secondary"
                              className="text-[10px] font-semibold px-1.5 py-0"
                            >
                              {CATEGORY_LABELS[ev.category] || ev.category}
                            </Badge>
                            {ev.description && (
                              <p className="text-xs text-muted-foreground truncate">
                                {ev.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Notice Board Widget wrapped cleanly */}
          <Card className="rounded-2xl border-border bg-card shadow-xs h-full flex flex-col overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3 border-b border-border/60">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <BellRing className="w-5 h-5 text-[#FEC868]" />
                  Notice Board
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground font-medium">
                  Recent institution notices
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="text-xs font-semibold rounded-xl border-border h-8 px-3 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]"
              >
                <Link href="/notices">Post Notice</Link>
              </Button>
            </CardHeader>
            <CardContent className="p-5 max-h-[360px] overflow-y-auto">
              {userData?.madrassaId && (
                <NoticeBoardWidget madrassaId={userData.madrassaId} role={userData.role} />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </RoleGuard>
  );
}
