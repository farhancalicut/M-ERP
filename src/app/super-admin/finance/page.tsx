"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Wallet,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  TrendingUp,
  Building2,
  CreditCard,
  Loader2,
  Ban,
} from "lucide-react";
import { toast } from "sonner";

import { billingService } from "@/features/super-admin/services/billingService";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { AddPlatformPaymentDialog } from "@/features/super-admin/components/AddPlatformPaymentDialog";
import { RecordPaymentDialog } from "@/features/super-admin/components/RecordPaymentDialog";
import {
  Madrassa,
  PlatformInvoice,
  PlatformInvoiceStatus,
  PlatformSubscriptionPlan,
} from "@/types/schema";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StatusFilter = "ALL" | PlatformInvoiceStatus;

const STATUS_BADGE: Record<
  PlatformInvoiceStatus,
  { label: string; className: string; icon: React.ElementType }
> = {
  PAID: {
    label: "Paid",
    className:
      "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-[#ABC270]/40",
    icon: CheckCircle2,
  },
  PENDING: {
    label: "Pending",
    className:
      "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border-[#FEC868]/40",
    icon: Clock,
  },
  OVERDUE: {
    label: "Overdue",
    className:
      "bg-[#FDA769]/25 text-[#473C33] dark:text-[#FDA769] border-[#FDA769]/40",
    icon: AlertCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-muted text-muted-foreground border-border",
    icon: XCircle,
  },
};

export default function SuperAdminFinancePage() {
  const { userData } = useAuthStore();
  const [payments, setPayments] = useState<PlatformInvoice[]>([]);
  const [madrassas, setMadrassas] = useState<Madrassa[]>([]);
  const [plans, setPlans] = useState<PlatformSubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<PlatformInvoice | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [invoicesData, madrassasData, plansData] = await Promise.all([
          billingService.getAllInvoices(),
          madrassaService.getAllMadrassas(),
          madrassaService.getSubscriptionPlans(),
        ]);
        setPayments(invoicesData);
        setMadrassas(madrassasData);
        setPlans(plansData);
      } catch (error) {
        console.error("Failed to load platform finance data:", error);
        toast.error("Failed to load finance records");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const madrassaMap = useMemo(() => {
    const map = new Map<string, Madrassa>();
    madrassas.forEach((m) => {
      if (m.id) map.set(m.id, m);
      if (m.code) map.set(m.code, m);
    });
    return map;
  }, [madrassas]);

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let totalCollected = 0;
    let paidCount = 0;
    let totalPending = 0;
    let pendingCount = 0;
    let thisMonthRevenue = 0;
    let onboardingRevenue = 0;
    let onboardingCount = 0;

    payments.forEach((p) => {
      if (p.status === "PAID") {
        totalCollected += p.amount || 0;
        paidCount += 1;

        const paidDate = (p.paidAt as any)?.toDate?.() || (p.createdAt as any)?.toDate?.();
        if (
          paidDate &&
          paidDate.getMonth() === currentMonth &&
          paidDate.getFullYear() === currentYear
        ) {
          thisMonthRevenue += p.amount || 0;
        }

        if (p.type === "ONBOARDING") {
          onboardingRevenue += p.amount || 0;
          onboardingCount += 1;
        }
      } else if (p.status === "PENDING" || p.status === "OVERDUE") {
        totalPending += p.amount || 0;
        pendingCount += 1;
      }
    });

    return {
      totalCollected,
      paidCount,
      totalPending,
      pendingCount,
      thisMonthRevenue,
      onboardingRevenue,
      onboardingCount,
    };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      const m = madrassaMap.get(p.madrassaId);
      const name = (m?.name || p.madrassaName || "").toLowerCase();
      const code = (m?.code || p.madrassaCode || p.madrassaId || "").toLowerCase();
      return (
        p.invoiceNumber.toLowerCase().includes(q) ||
        p.billingPeriod.toLowerCase().includes(q) ||
        name.includes(q) ||
        code.includes(q) ||
        (p.planName || "").toLowerCase().includes(q) ||
        (p.referenceNo || "").toLowerCase().includes(q) ||
        (p.notes || "").toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, searchQuery, madrassaMap]);

  const handlePaymentAdded = (newPayment: PlatformInvoice) => {
    setPayments((prev) => [newPayment, ...prev]);
  };

  const handlePaymentRecorded = (updated: PlatformInvoice) => {
    setPayments((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleCancelInvoice = async (invoice: PlatformInvoice) => {
    if (!invoice.id) return;
    setCancellingId(invoice.id);
    try {
      await billingService.deleteInvoice(invoice.id);
      setPayments((prev) =>
        prev.map((p) => (p.id === invoice.id ? { ...p, status: "CANCELLED" } : p))
      );
      toast.success(`Invoice ${invoice.invoiceNumber} cancelled`);
    } catch (error: any) {
      toast.error(error.message || "Failed to cancel invoice");
    } finally {
      setCancellingId(null);
    }
  };

  const formatDate = (ts: any) => {
    try {
      const d = ts?.toDate?.();
      return d ? format(d, "dd MMM yyyy") : "—";
    } catch {
      return "—";
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-card px-4 py-3.5 sm:px-5 sm:py-4 rounded-xl border border-[#E3DED4] dark:border-border/60 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">
              Platform Finance
            </h1>
            <Badge
              variant="outline"
              className="hidden sm:inline-flex bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-[#ABC270]/40 px-2 py-0 text-[11px] font-semibold"
            >
              Super Admin
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Track madrassa onboarding payments, renewals, and pending platform invoices.
          </p>
        </div>
        <Button
          onClick={() => setIsAddOpen(true)}
          size="sm"
          className="gap-1.5 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-lg h-9 px-3.5 shadow-xs self-stretch sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Payment
        </Button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Total Collected
            </p>
            <div className="p-2 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#ABC270] mt-1">
            {loading ? "..." : `₹${stats.totalCollected.toLocaleString()}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">
            {stats.paidCount} paid {stats.paidCount === 1 ? "payment" : "payments"}
          </p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Pending Due
            </p>
            <div className="p-2 rounded-xl bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868]">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#FEC868] mt-1">
            {loading ? "..." : `₹${stats.totalPending.toLocaleString()}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">
            {stats.pendingCount} pending {stats.pendingCount === 1 ? "invoice" : "invoices"}
          </p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              This Month
            </p>
            <div className="p-2 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#F5F3EF] mt-1">
            {loading ? "..." : `₹${stats.thisMonthRevenue.toLocaleString()}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">
            {format(new Date(), "MMMM yyyy")}
          </p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between pb-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Onboarding
            </p>
            <div className="p-2 rounded-xl bg-[#FDA769]/20 text-[#FDA769]">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#473C33] dark:text-[#F5F3EF] mt-1">
            {loading ? "..." : `₹${stats.onboardingRevenue.toLocaleString()}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5 font-medium">
            {stats.onboardingCount} madrassa{" "}
            {stats.onboardingCount === 1 ? "onboarding" : "onboardings"}
          </p>
        </div>
      </div>

      {/* Ledger Card */}
      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-[#E3DED4] dark:border-border/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "PAID", "PENDING", "OVERDUE", "CANCELLED"] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                  statusFilter === st
                    ? "bg-[#ABC270] text-[#473C33]"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {st === "ALL" ? "All" : STATUS_BADGE[st].label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search madrassa, invoice, ref..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 rounded-xl border-[#E3DED4] dark:border-border/60 text-sm focus-visible:ring-[#ABC270]"
            />
          </div>
        </div>

        {/* Mobile List */}
        <div className="p-4 space-y-3 sm:hidden">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-28 bg-muted/40 rounded-xl animate-pulse" />
            ))
          ) : filteredPayments.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <CreditCard className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">No payment records found.</p>
            </div>
          ) : (
            filteredPayments.map((inv) => {
              const m = madrassaMap.get(inv.madrassaId);
              const badgeCfg = STATUS_BADGE[inv.status] || STATUS_BADGE.PENDING;
              const StatusIcon = badgeCfg.icon;
              const madrassaName = m?.name || inv.madrassaName || "Unknown Madrassa";
              const madrassaCode = m?.code || inv.madrassaCode || inv.madrassaId;

              return (
                <div
                  key={inv.id}
                  className="p-4 rounded-xl border border-[#E3DED4] dark:border-border/60 bg-card space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">
                        {madrassaName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {inv.invoiceNumber} · {madrassaCode}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0",
                        badgeCfg.className
                      )}
                    >
                      <StatusIcon className="h-3 w-3" />
                      {badgeCfg.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs border-t border-border/50 pt-2.5">
                    <div className="text-muted-foreground">
                      <p>{inv.billingPeriod}</p>
                      <p className="mt-0.5">
                        {inv.status === "PAID"
                          ? `Paid ${formatDate(inv.paidAt || inv.createdAt)}${
                              inv.paymentMethod ? ` · ${inv.paymentMethod}` : ""
                            }`
                          : `Due ${formatDate(inv.dueDate)}`}
                      </p>
                    </div>
                    <p className="text-base font-extrabold text-[#473C33] dark:text-[#F5F3EF]">
                      ₹{inv.amount.toLocaleString()}
                    </p>
                  </div>

                  {(inv.status === "PENDING" || inv.status === "OVERDUE") && (
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 h-8 text-xs text-green-700 border-green-200 hover:bg-green-50"
                        onClick={() => setPayingInvoice(inv)}
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        Record Payment
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs text-red-600 hover:bg-red-50"
                        disabled={cancellingId === inv.id}
                        onClick={() => handleCancelInvoice(inv)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                <th className="px-5 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Invoice / Type
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Madrassa
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Period & Notes
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Method
                </th>
                <th className="px-4 py-3.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Amount (₹)
                </th>
                <th className="px-4 py-3.5 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center text-muted-foreground">
                    <Wallet className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">
                      {searchQuery || statusFilter !== "ALL"
                        ? "No payments match your filter."
                        : "No payments recorded yet. Add a madrassa or click Add Payment."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((inv) => {
                  const m = madrassaMap.get(inv.madrassaId);
                  const badgeCfg = STATUS_BADGE[inv.status] || STATUS_BADGE.PENDING;
                  const StatusIcon = badgeCfg.icon;
                  const madrassaName = m?.name || inv.madrassaName || "Unknown Madrassa";
                  const madrassaCode = m?.code || inv.madrassaCode || inv.madrassaId;
                  const planName = inv.planName || m?.subscriptionPlan;

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#473C33] dark:text-[#F5F3EF]">
                          {inv.invoiceNumber}
                        </p>
                        {inv.type && (
                          <span className="inline-block mt-0.5 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {inv.type}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <Link
                          href={`/super-admin/madrassas/${inv.madrassaId}`}
                          className="font-semibold text-[#473C33] dark:text-[#F5F3EF] hover:underline"
                        >
                          {madrassaName}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {madrassaCode}
                          {planName ? ` · ${planName}` : ""}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 max-w-[220px]">
                        <p className="font-medium truncate">{inv.billingPeriod}</p>
                        {inv.notes && (
                          <p className="text-xs text-muted-foreground truncate" title={inv.notes}>
                            {inv.notes}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-muted-foreground text-xs">
                        {inv.status === "PAID" ? (
                          <div>
                            <p className="font-medium text-foreground">
                              {formatDate(inv.paidAt || inv.createdAt)}
                            </p>
                            <p>Paid on</p>
                          </div>
                        ) : (
                          <div>
                            <p className="font-medium text-foreground">
                              {formatDate(inv.dueDate)}
                            </p>
                            <p>Due date</p>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        {inv.paymentMethod ? (
                          <div>
                            <span className="font-semibold">{inv.paymentMethod}</span>
                            {inv.referenceNo && (
                              <p className="text-muted-foreground truncate max-w-[120px]">
                                Ref: {inv.referenceNo}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right font-bold text-[#473C33] dark:text-[#F5F3EF]">
                        ₹{inv.amount.toLocaleString()}
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border",
                            badgeCfg.className
                          )}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {badgeCfg.label}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        {inv.status === "PENDING" || inv.status === "OVERDUE" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/40 border-green-200 dark:border-green-800"
                              onClick={() => setPayingInvoice(inv)}
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Mark Paid
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-red-600"
                              title="Cancel invoice"
                              disabled={cancellingId === inv.id}
                              onClick={() => handleCancelInvoice(inv)}
                            >
                              {cancellingId === inv.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Ban className="h-3.5 w-3.5" />
                              )}
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {inv.status === "PAID" ? "Settled" : "Cancelled"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AddPlatformPaymentDialog
        madrassas={madrassas}
        plans={plans}
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={handlePaymentAdded}
        currentUserId={userData?.id || userData?.uid || ""}
      />

      <RecordPaymentDialog
        invoice={payingInvoice}
        isOpen={!!payingInvoice}
        onClose={() => setPayingInvoice(null)}
        onSuccess={handlePaymentRecorded}
        currentUserId={userData?.id || userData?.uid || ""}
      />
    </div>
  );
}
