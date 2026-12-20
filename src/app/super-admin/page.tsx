"use client";

import { useEffect, useState } from "react";
import {
  Building2, CreditCard, Clock, AlertTriangle, ShieldAlert, Activity,
  FileText, Users, GraduationCap, UserCheck, ChevronRight, Search,
  TrendingUp, CheckCircle2, XCircle, RefreshCw
} from "lucide-react";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { StatCard } from "@/components/dashboard/StatCard";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { Madrassa, AuditLog } from "@/types/schema";
import { format, formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  ACTIVE:    { label: "Active",      color: "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-[#ABC270]/30", icon: CheckCircle2 },
  SUSPENDED: { label: "Suspended",   color: "bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-500/30", icon: XCircle },
  GRACE:     { label: "Grace Period",color: "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border-[#FEC868]/40", icon: Clock },
  INACTIVE:  { label: "Inactive",    color: "bg-muted text-muted-foreground border-border", icon: XCircle },
};

export default function SuperAdminDashboard() {
  const { userData } = useAuthStore();
  const [stats, setStats] = useState({ totalMadrassas: 0, active: 0, gracePeriod: 0, suspended: 0 });
  const [madrassas, setMadrassas] = useState<Madrassa[]>([]);
  const [filtered, setFiltered] = useState<Madrassa[]>([]);
  const [expiring, setExpiring] = useState<Madrassa[]>([]);
  const [activities, setActivities] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsResult, madrassasResult, expiringResult, activityResult] = await Promise.allSettled([
          madrassaService.getPlatformStats(),
          madrassaService.getAllMadrassas(),
          madrassaService.getExpiringMadrassas(),
          madrassaService.getRecentActivity()
        ]);
        if (statsResult.status === 'fulfilled')     setStats(statsResult.value);
        if (madrassasResult.status === 'fulfilled') { setMadrassas(madrassasResult.value); setFiltered(madrassasResult.value); }
        if (expiringResult.status === 'fulfilled')  setExpiring(expiringResult.value);
        if (activityResult.status === 'fulfilled')  setActivities(activityResult.value);
        // Log any individual failures for debugging
        [statsResult, madrassasResult, expiringResult, activityResult].forEach((r, i) => {
          if (r.status === 'rejected') console.error(`Dashboard section ${i} failed:`, r.reason);
        });
      } catch (error) {
        console.error("Failed to load dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setFiltered(madrassas);
    } else {
      const q = search.toLowerCase();
      setFiltered(madrassas.filter(m =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.city?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q)
      ));
    }
  }, [search, madrassas]);

  const totalStudents = madrassas.reduce((s, m) => s + (m.studentCount || 0), 0);
  const totalStaff = madrassas.reduce((s, m) => s + (m.staffCount || 0), 0);
  const totalParents = madrassas.reduce((s, m) => s + (m.parentCount || 0), 0);

  const getActionTheme = (action: string): "teal" | "tan" | "mint" | "gray" | "red" => {
    const a = action.toUpperCase();
    if (a.includes('CREATE') || a.includes('ADD')) return 'mint';
    if (a.includes('DELETE') || a.includes('SUSPEND') || a.includes('REMOVE')) return 'red';
    if (a.includes('UPDATE') || a.includes('EDIT')) return 'tan';
    return 'gray';
  };

  const getActionIcon = (action: string) => {
    const a = action.toUpperCase();
    if (a.includes('CREATE')) return FileText;
    if (a.includes('DELETE')) return ShieldAlert;
    if (a.includes('UPDATE')) return Activity;
    return FileText;
  };

  const getMadrassaStatus = (m: Madrassa): string => {
    if (m.status !== "ACTIVE") return m.status || "INACTIVE";
    if (m.subscriptionExpiry) {
      const expiry = m.subscriptionExpiry.toDate();
      const now = new Date();
      const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(now.getDate() - 7);
      if (expiry < now && expiry >= sevenDaysAgo) return "GRACE";
      if (expiry < now) return "SUSPENDED";
    }
    return "ACTIVE";
  };

  return (
    <div className="space-y-8 pb-10 max-w-7xl mx-auto">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-card px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-[#E3DED4] dark:border-border/60 shadow-xs">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">
              Dashboard
            </h1>
            <Badge variant="outline" className="hidden sm:inline-flex bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-[#ABC270]/40 px-2 py-0 text-[11px] font-semibold">
              Super Admin
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground font-medium">
            Welcome back, <span className="font-semibold text-[#473C33] dark:text-[#F5F3EF]">{userData?.displayName || 'Admin'}</span> • {format(new Date(), 'EEEE, dd/MM/yyyy')}
          </p>
        </div>
        <Button asChild size="sm" className="gap-1.5 shrink-0 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-lg h-8 px-3 text-xs shadow-xs self-stretch sm:self-auto justify-center">
          <Link href="/super-admin/madrassas/new">
            <Building2 className="h-3.5 w-3.5" /> Add Madrassa
          </Link>
        </Button>
      </div>

      {/* Platform Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Madrassas</p>
            <div className="p-2 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#F5F3EF] mt-1">
            {loading ? "..." : stats.totalMadrassas}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">All registered</p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Active Madrassas</p>
            <div className="p-2 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#ABC270] mt-1">
            {loading ? "..." : stats.active}
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">Active & working</p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Grace Period</p>
            <div className="p-2 rounded-xl bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#FEC868] mt-1">
            {loading ? "..." : stats.gracePeriod}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">7-day read-only</p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Suspended</p>
            <div className="p-2 rounded-xl bg-[#FDA769]/20 text-[#FDA769]">
              <ShieldAlert className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#FDA769] mt-1">
            {loading ? "..." : stats.suspended}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">
            {stats.suspended > 0 ? "Action required" : "Zero issues"}
          </p>
        </div>
      </div>

      {/* Platform-wide people stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total Students", value: totalStudents, icon: GraduationCap, color: "text-[#473C33] dark:text-[#ABC270]", bg: "bg-[#ABC270]/20" },
          { label: "Total Staff",    value: totalStaff,    icon: UserCheck,     color: "text-[#473C33] dark:text-[#FEC868]", bg: "bg-[#FEC868]/25" },
          { label: "Total Parents",  value: totalParents,  icon: Users,         color: "text-[#473C33] dark:text-[#FDA769]", bg: "bg-[#FDA769]/20" },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
            <div className={cn("p-3.5 rounded-2xl shrink-0", bg)}>
              <Icon className={cn("h-6 w-6", color)} />
            </div>
            <div>
              <p className="text-2xl font-black text-[#473C33] dark:text-[#F5F3EF]">{loading ? "..." : value.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Madrassa Directory Table */}
      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">Madrassas List</h2>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">All registered madrassas with student and staff count</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, code or city..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-10 rounded-xl border-[#E3DED4] dark:border-border/60 text-sm focus-visible:ring-[#ABC270]"
            />
          </div>
        </div>

        {/* Mobile Directory Cards */}
        <div className="p-4 space-y-3 sm:hidden">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-28 bg-muted/40 rounded-xl animate-pulse" />
            ))
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Building2 className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">{search ? "No madrassas match your search." : "No madrassas added yet."}</p>
            </div>
          ) : (
            filtered.map((m) => {
              const statusKey = getMadrassaStatus(m);
              const cfg = (statusConfig[statusKey] || statusConfig.INACTIVE)!;
              const StatusIcon = cfg.icon;
              const expiry = m.subscriptionExpiry?.toDate();

              return (
                <div key={m.id} className="p-4 rounded-xl border border-[#E3DED4] dark:border-border/60 bg-card space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {m.logoUrl ? (
                        <img src={m.logoUrl} alt={m.name} className="h-9 w-9 rounded-xl object-cover border border-border shrink-0" />
                      ) : (
                        <div className="h-9 w-9 rounded-xl bg-[#ABC270]/20 flex items-center justify-center shrink-0">
                          <span className="text-[#473C33] font-bold text-sm">{m.name.charAt(0)}</span>
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">{m.name}</p>
                        <p className="text-xs text-muted-foreground">{m.code} {m.city ? `• ${m.city}` : ""}</p>
                      </div>
                    </div>
                    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border", cfg.color)}>
                      <StatusIcon className="h-3 w-3" />
                      {cfg.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-border/40 text-center text-xs">
                    <div>
                      <p className="font-bold text-[#473C33] dark:text-[#F5F3EF]">{(m.studentCount ?? 0).toLocaleString()}</p>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Students</p>
                    </div>
                    <div>
                      <p className="font-bold text-[#473C33] dark:text-[#F5F3EF]">{(m.staffCount ?? 0).toLocaleString()}</p>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Staff</p>
                    </div>
                    <div>
                      <p className="font-bold text-[#473C33] dark:text-[#F5F3EF]">{(m.parentCount ?? 0).toLocaleString()}</p>
                      <p className="text-[10px] text-muted-foreground uppercase font-medium">Parents</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <span className="text-muted-foreground font-medium capitalize">{m.subscriptionPlan} Plan</span>
                    <Button variant="outline" size="sm" asChild className="h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]">
                      <Link href={`/super-admin/madrassas/${m.id}`}>
                        Manage <ChevronRight className="h-3.5 w-3.5 ml-1" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm min-w-[750px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                <th className="px-6 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Madrassa</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <span className="flex items-center justify-center gap-1"><GraduationCap className="h-3.5 w-3.5" />Students</span>
                </th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <span className="flex items-center justify-center gap-1"><UserCheck className="h-3.5 w-3.5" />Staff</span>
                </th>
                <th className="px-4 py-3.5 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <span className="flex items-center justify-center gap-1"><Users className="h-3.5 w-3.5" />Parents</span>
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Subscription</th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Expires</th>
                <th className="px-6 py-3.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-6 py-4">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-slate-500 dark:text-slate-400">
                    <Building2 className="h-10 w-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                    <p className="font-medium">{search ? "No madrassas match your search." : "No madrassas added yet."}</p>
                  </td>
                </tr>
              ) : (
                filtered.map((m) => {
                  const statusKey = getMadrassaStatus(m);
                  const cfg = (statusConfig[statusKey] || statusConfig.INACTIVE)!;
                  const StatusIcon = cfg.icon;
                  const expiry = m.subscriptionExpiry?.toDate();

                  return (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {m.logoUrl ? (
                            <img src={m.logoUrl} alt={m.name} className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                          ) : (
                            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                              <span className="text-primary font-bold text-sm">{m.name.charAt(0)}</span>
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-100 leading-tight">{m.name}</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{m.code} · {m.city || m.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border", cfg.color)}>
                          <StatusIcon className="h-3 w-3" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex flex-col items-center">
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-base">{(m.studentCount ?? 0).toLocaleString()}</span>
                          <span className="text-xs text-slate-400">students</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex flex-col items-center">
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-base">{(m.staffCount ?? 0).toLocaleString()}</span>
                          <span className="text-xs text-slate-400">staff</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="flex flex-col items-center">
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-base">{(m.parentCount ?? 0).toLocaleString()}</span>
                          <span className="text-xs text-slate-400">parents</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-slate-600 dark:text-slate-300 font-medium capitalize">{m.subscriptionPlan}</span>
                      </td>
                      <td className="px-4 py-4">
                        {expiry ? (
                          <div>
                            <p className={cn("text-sm font-medium", expiry < new Date() ? "text-red-600 dark:text-red-400" : "text-slate-700 dark:text-slate-300")}>
                              {format(expiry, 'dd/MM/yyyy')}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {expiry < new Date() ? "Expired " : ""}{formatDistanceToNow(expiry, { addSuffix: true })}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button variant="ghost" size="sm" asChild className="h-8 gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Link href={`/super-admin/madrassas/${m.id}`}>
                            Manage <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Grid: Expiring Subscriptions + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Expiring Subscriptions */}
        <div className="lg:col-span-2">
          <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">Expiring Soon</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Subscriptions needing renewal within 7 days</p>
              </div>
              <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]" asChild>
                <Link href="/super-admin/subscriptions">View All</Link>
              </Button>
            </div>
            
            <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
              {loading ? (
                <div className="animate-pulse space-y-3">
                  {[1, 2, 3].map(i => <div key={i} className="h-16 bg-muted/40 rounded-xl" />)}
                </div>
              ) : expiring.length === 0 ? (
                <div className="text-center py-10">
                  <CheckCircle2 className="h-8 w-8 text-[#ABC270] mx-auto mb-2" />
                  <p className="text-muted-foreground font-medium text-sm">No subscriptions expiring in the next 7 days.</p>
                </div>
              ) : (
                expiring.map((m) => (
                  <div key={m.id} className="flex justify-between items-center p-3.5 bg-muted/30 dark:bg-muted/10 rounded-xl border border-[#E3DED4]/60 dark:border-border/40 hover:border-[#ABC270]/60 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="bg-[#FEC868]/25 p-2 rounded-xl text-[#473C33] dark:text-[#FEC868] shrink-0">
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-bold text-[#473C33] dark:text-[#F5F3EF] text-sm">{m.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {m.subscriptionPlan} · Expires {m.subscriptionExpiry ? format(m.subscriptionExpiry.toDate(), 'dd/MM/yyyy') : 'N/A'}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" className="h-8 text-xs shrink-0 rounded-lg bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold" asChild>
                      <Link href={`/super-admin/madrassas/${m.id}`}>Renew</Link>
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-1">
          <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 sm:p-6 shadow-xs h-full max-h-[420px] flex flex-col">
            <div className="flex items-center justify-between mb-5 shrink-0">
              <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">Recent Activity</h2>
            </div>
            
            <div className="flex-1 space-y-4 overflow-y-auto pr-1">
              {loading ? (
                <div className="animate-pulse space-y-4">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-muted/40 shrink-0" />
                      <div className="flex-1 space-y-2 py-1">
                        <div className="h-3 bg-muted/40 rounded w-3/4" />
                        <div className="h-2.5 bg-muted/30 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activities.length === 0 ? (
                <div className="text-center py-10">
                  <Activity className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-muted-foreground font-medium text-xs">No recent activity.</p>
                </div>
              ) : (
                activities.map((log) => {
                  return (
                    <div key={log.id} className="flex gap-3 text-xs">
                      <div className="w-8 h-8 rounded-full bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] flex items-center justify-center shrink-0">
                        <Activity className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[#473C33] dark:text-[#F5F3EF] leading-snug">
                          <span className="font-semibold">{log.action}</span> by {log.userName}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {log.createdAt ? formatDistanceToNow(log.createdAt.toDate(), { addSuffix: true }) : ''}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
