"use client";

import { useState, useMemo, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { FeeCategory, AssignedFee, FeePayment } from "@/types/schema";
import { PaymentMethod } from "@/types/enums";
import { paymentService } from "@/features/fees/services/paymentService";
import { waiverService } from "@/features/fees/services/waiverService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import {
  Loader2,
  Banknote,
  Landmark,
  Smartphone,
  CreditCard,
  AlertCircle,
  MinusCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers
} from "lucide-react";
import { format } from "date-fns";
import dynamic from "next/dynamic";

const ReceiptModal = dynamic(
  () => import("./ReceiptModal").then(m => ({ default: m.ReceiptModal })),
  { ssr: false }
);

interface QuickCollectSheetProps {
  isOpen: boolean;
  onClose: () => void;
  student: { id: string; name: string; parentId: string; admissionNo?: string };
  category: FeeCategory;
  assignedFees: AssignedFee[]; // All fees for this student under this category
  academicYearId: string;
  madrassaId: string;
  onSuccess: () => void;
}

const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: any }[] = [
  { id: "CASH", label: "Cash", icon: Banknote },
  { id: "BANK", label: "Bank", icon: Landmark },
  { id: "UPI", label: "UPI", icon: Smartphone },
  { id: "OTHER", label: "Cheque / Other", icon: CreditCard },
];

export function QuickCollectSheet({
  isOpen,
  onClose,
  student,
  category,
  assignedFees,
  academicYearId,
  madrassaId,
  onSuccess,
}: QuickCollectSheetProps) {
  const { userData } = useAuthStore();
  const canWaive = userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  // Sort pending fees chronologically (oldest months first)
  const pendingFees = useMemo(() => {
    return (assignedFees || [])
      .filter((f) => f.status !== "PAID" && f.status !== "CANCELLED" && f.status !== "WAIVED" && f.dueAmount > 0)
      .sort((a, b) => {
        if (a.year !== undefined && b.year !== undefined && a.year !== b.year) return a.year - b.year;
        if (a.month !== undefined && b.month !== undefined && a.month !== b.month) return a.month - b.month;
        return (a.assignedAt?.toMillis?.() || 0) - (b.assignedAt?.toMillis?.() || 0);
      });
  }, [assignedFees]);

  // Cleared fees (already paid or waived)
  const clearedFees = useMemo(() => {
    return (assignedFees || [])
      .filter((f) => f.status === "PAID" || f.status === "WAIVED")
      .sort((a, b) => {
        if (a.year !== undefined && b.year !== undefined && a.year !== b.year) return b.year - a.year;
        if (a.month !== undefined && b.month !== undefined && a.month !== b.month) return b.month - a.month;
        return (b.assignedAt?.toMillis?.() || 0) - (a.assignedAt?.toMillis?.() || 0);
      });
  }, [assignedFees]);

  // Overall totals
  const totalDueAll = useMemo(() => pendingFees.reduce((s, f) => s + f.dueAmount, 0), [pendingFees]);
  const totalPaidAll = useMemo(() => (assignedFees || []).reduce((s, f) => s + (f.paidAmount || 0), 0), [assignedFees]);
  const totalAmountAll = useMemo(() => (assignedFees || []).reduce((s, f) => s + (f.amount || 0), 0), [assignedFees]);

  // Mode: "SINGLE" (pay a specific month) or "MULTIPLE" (pay multiple selected months)
  const [collectionMode, setCollectionMode] = useState<"SINGLE" | "MULTIPLE">("SINGLE");

  // Single mode state
  const [selectedFeeId, setSelectedFeeId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");

  // Multiple mode state
  const [selectedMultiFeeIds, setSelectedMultiFeeIds] = useState<string[]>([]);

  // Common payment state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [paymentDate, setPaymentDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completedPayments, setCompletedPayments] = useState<FeePayment[] | null>(null);
  const [showCleared, setShowCleared] = useState(false);

  // Waiver dialog state
  const [waiverOpen, setWaiverOpen] = useState(false);
  const [waiverFeeId, setWaiverFeeId] = useState<string>("");
  const [waiverAmount, setWaiverAmount] = useState("");
  const [waiverReason, setWaiverReason] = useState("");
  const [waiving, setWaiving] = useState(false);

  // Initialize/reset selections when pendingFees change
  useEffect(() => {
    if (pendingFees.length > 0) {
      const firstFee = pendingFees[0]!;
      setSelectedFeeId(firstFee.id as string);
      setAmount(firstFee.dueAmount.toString());
      setSelectedMultiFeeIds(pendingFees.map((f) => f.id as string));
      setWaiverFeeId(firstFee.id as string);
    } else {
      setSelectedFeeId("");
      setAmount("");
      setSelectedMultiFeeIds([]);
      setWaiverFeeId("");
    }
  }, [pendingFees]);

  // Current selected fee in single mode
  const currentSingleFee = useMemo(() => {
    return pendingFees.find((f) => f.id === selectedFeeId) || pendingFees[0] || null;
  }, [pendingFees, selectedFeeId]);

  // Handle switching selected fee in single mode
  const handleSelectFee = (fee: AssignedFee) => {
    setSelectedFeeId(fee.id as string);
    setAmount(fee.dueAmount.toString());
    setWaiverFeeId(fee.id as string);
  };

  // Helper to format fee month/name
  const getFeeDisplayTitle = (f: AssignedFee) => {
    if (f.month && f.year) {
      const d = new Date(f.year, f.month - 1, 1);
      return `${d.toLocaleString("default", { month: "long", year: "numeric" })}`;
    }
    return f.feeName || "Fee";
  };

  const getFeeShortLabel = (f: AssignedFee) => {
    if (f.month && f.year) {
      const d = new Date(f.year, f.month - 1, 1);
      return `${d.toLocaleString("default", { month: "short", year: "numeric" })}`;
    }
    return f.feeName || "Fee";
  };

  // Single mode partial calculation
  const numAmount = parseFloat(amount) || 0;
  const isPartial = currentSingleFee && numAmount > 0 && numAmount < currentSingleFee.dueAmount;

  // Multiple mode calculations
  const selectedMultiFees = useMemo(() => {
    return pendingFees.filter((f) => selectedMultiFeeIds.includes(f.id as string));
  }, [pendingFees, selectedMultiFeeIds]);

  const totalMultiAmount = useMemo(() => {
    return selectedMultiFees.reduce((s, f) => s + f.dueAmount, 0);
  }, [selectedMultiFees]);

  const toggleMultiFee = (id: string) => {
    setSelectedMultiFeeIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAllMulti = () => {
    if (selectedMultiFeeIds.length === pendingFees.length) {
      setSelectedMultiFeeIds([]);
    } else {
      setSelectedMultiFeeIds(pendingFees.map((f) => f.id as string));
    }
  };

  // Execute collection
  const handleCollect = async () => {
    if (!userData) return;
    const userId = userData.id || userData.uid || "SYSTEM";

    if (collectionMode === "SINGLE") {
      if (!currentSingleFee) {
        toast.error("Please select a month/fee to collect.");
        return;
      }
      if (numAmount <= 0) {
        toast.error("Enter a valid payment amount.");
        return;
      }
      if (numAmount > currentSingleFee.dueAmount) {
        toast.error(`Amount cannot exceed due of Rs.${currentSingleFee.dueAmount.toLocaleString("en-IN")}`);
        return;
      }

      try {
        setSubmitting(true);
        const payment = await paymentService.collectPayment(
          madrassaId,
          student.id,
          student.parentId,
          academicYearId,
          category.id as string,
          currentSingleFee.id as string,
          numAmount,
          paymentMethod,
          userId,
          userData.role,
          remarks || undefined,
          new Date(paymentDate)
        );
        toast.success(`Payment recorded for ${getFeeDisplayTitle(currentSingleFee)}!`);
        setCompletedPayments([payment]);
        onSuccess();
      } catch (err: any) {
        toast.error(err.message || "Failed to record payment.");
      } finally {
        setSubmitting(false);
      }
    } else {
      // MULTIPLE mode
      if (selectedMultiFees.length === 0) {
        toast.error("Please select at least one month to collect.");
        return;
      }

      const allocations = selectedMultiFees.map((f) => ({
        assignedFeeId: f.id as string,
        amount: f.dueAmount,
      }));

      try {
        setSubmitting(true);
        const payments = await paymentService.collectMultiplePayments(
          madrassaId,
          student.id,
          student.parentId,
          academicYearId,
          allocations,
          paymentMethod,
          userId,
          userData.role,
          remarks || undefined,
          new Date(paymentDate)
        );
        toast.success(`Recorded payments for ${payments.length} month(s)! Total: Rs.${totalMultiAmount.toLocaleString("en-IN")}`);
        setCompletedPayments(payments);
        onSuccess();
      } catch (err: any) {
        toast.error(err.message || "Failed to record multi-month payment.");
      } finally {
        setSubmitting(false);
      }
    }
  };

  // Execute waiver
  const targetWaiverFee = useMemo(() => {
    return pendingFees.find((f) => f.id === waiverFeeId) || currentSingleFee || null;
  }, [pendingFees, waiverFeeId, currentSingleFee]);

  const handleWaive = async () => {
    if (!userData || !targetWaiverFee) return;
    if (!waiverReason.trim()) {
      toast.error("Please provide a reason for the waiver.");
      return;
    }
    const amt = waiverAmount ? parseFloat(waiverAmount) : undefined;
    if (amt !== undefined && (isNaN(amt) || amt <= 0 || amt > targetWaiverFee.dueAmount)) {
      toast.error(`Waiver amount must be between Rs.1 and Rs.${targetWaiverFee.dueAmount}`);
      return;
    }
    try {
      setWaiving(true);
      const userId = userData.id || userData.uid || "SYSTEM";
      await waiverService.waiveFee(
        student.id,
        academicYearId,
        targetWaiverFee.id as string,
        userId,
        waiverReason,
        amt
      );
      toast.success(`Fee for ${getFeeDisplayTitle(targetWaiverFee)} waived successfully!`);
      setWaiverOpen(false);
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Failed to waive fee.");
    } finally {
      setWaiving(false);
    }
  };

  return (
    <>
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent className="w-full sm:max-w-[480px] overflow-y-auto">
          <SheetHeader className="pb-3 border-b">
            <SheetTitle>
              <span className="font-bold text-foreground text-lg">{category.name}</span>
              <span className="block text-sm font-normal text-muted-foreground mt-0.5">
                {student.name}
                {student.admissionNo ? ` · Adm #${student.admissionNo}` : ""}
              </span>
            </SheetTitle>
          </SheetHeader>

          <div className="mt-4 space-y-5">
            {/* Overall Category summary */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-card border rounded-lg p-2.5">
                <p className="text-[11px] text-muted-foreground font-medium">Category Total</p>
                <p className="font-bold text-sm mt-0.5">Rs.{totalAmountAll.toLocaleString("en-IN")}</p>
              </div>
              <div className="bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/40 rounded-lg p-2.5">
                <p className="text-[11px] text-green-700 dark:text-green-400 font-medium">Total Paid</p>
                <p className="font-bold text-sm text-green-600 dark:text-green-400 mt-0.5">
                  Rs.{totalPaidAll.toLocaleString("en-IN")}
                </p>
              </div>
              <div className="bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/40 rounded-lg p-2.5">
                <p className="text-[11px] text-red-700 dark:text-red-400 font-medium">Outstanding</p>
                <p className="font-bold text-sm text-red-600 dark:text-red-400 mt-0.5">
                  Rs.{totalDueAll.toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {/* If no pending fees */}
            {pendingFees.length === 0 ? (
              <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 rounded-xl p-5 text-center">
                <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400 mx-auto mb-2" />
                <h4 className="font-bold text-green-800 dark:text-green-300 text-sm">All Fees Cleared</h4>
                <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                  There are no outstanding dues for this category in the current academic year.
                </p>
              </div>
            ) : (
              <>
                {/* Mode Selector (shown if multiple pending months exist) */}
                {pendingFees.length > 1 && (
                  <div className="flex bg-muted p-1 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setCollectionMode("SINGLE")}
                      className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all ${
                        collectionMode === "SINGLE"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Single Month
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionMode("MULTIPLE")}
                      className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                        collectionMode === "MULTIPLE"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5" />
                      Multiple Months ({pendingFees.length})
                    </button>
                  </div>
                )}

                {/* SINGLE MONTH MODE */}
                {collectionMode === "SINGLE" && (
                  <div className="space-y-4">
                    {/* Month selector cards / pills */}
                    <div className="space-y-1.5">
                      <Label className="text-xs text-muted-foreground flex items-center justify-between">
                        <span>Select Month / Fee to Pay</span>
                        <span className="text-[11px] text-primary font-normal">
                          {pendingFees.length} month{pendingFees.length > 1 ? "s" : ""} pending
                        </span>
                      </Label>
                      <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                        {pendingFees.map((fee) => {
                          const isSelected = currentSingleFee?.id === fee.id;
                          return (
                            <button
                              key={fee.id}
                              type="button"
                              onClick={() => handleSelectFee(fee)}
                              className={`p-2.5 rounded-lg border text-left transition-all ${
                                isSelected
                                  ? "border-primary bg-primary/5 ring-1 ring-primary/40 shadow-xs"
                                  : "border-border hover:border-slate-400 bg-card"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-xs text-foreground truncate">
                                  {getFeeShortLabel(fee)}
                                </span>
                                {fee.paidAmount > 0 && (
                                  <Badge className="text-[9px] px-1 py-0 bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border-0">
                                    Partial
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] font-bold text-red-600 dark:text-red-400 mt-1">
                                Rs.{fee.dueAmount.toLocaleString("en-IN")} due
                              </p>
                              {fee.paidAmount > 0 && (
                                <p className="text-[10px] text-muted-foreground">
                                  Paid: Rs.{fee.paidAmount.toLocaleString("en-IN")}
                                </p>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Fee Highlight Banner */}
                    {currentSingleFee && (
                      <div className="bg-slate-50 dark:bg-slate-800/60 border rounded-lg p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 dark:text-slate-100">
                            {getFeeDisplayTitle(currentSingleFee)}
                          </span>
                          <span className="font-mono text-muted-foreground text-[11px]">
                            {currentSingleFee.month ? `Month ${currentSingleFee.month}` : "Fee Record"}
                          </span>
                        </div>
                        <div className="flex justify-between text-muted-foreground pt-1 border-t border-slate-200 dark:border-slate-700">
                          <span>Total: Rs.{currentSingleFee.amount.toLocaleString("en-IN")}</span>
                          <span>Already Paid: Rs.{currentSingleFee.paidAmount.toLocaleString("en-IN")}</span>
                          <span className="font-bold text-red-600 dark:text-red-400">
                            Due: Rs.{currentSingleFee.dueAmount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Amount input */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center">
                        <Label>Amount to Collect (Rs.)</Label>
                        {currentSingleFee && numAmount !== currentSingleFee.dueAmount && (
                          <button
                            type="button"
                            onClick={() => setAmount(currentSingleFee.dueAmount.toString())}
                            className="text-[11px] font-medium text-primary hover:underline"
                          >
                            Set Full Due (Rs.{currentSingleFee.dueAmount})
                          </button>
                        )}
                      </div>
                      <Input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="h-11 font-semibold text-lg"
                        placeholder="Enter amount"
                      />
                      {isPartial && currentSingleFee && (
                        <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          Partial payment: Rs.{(currentSingleFee.dueAmount - numAmount).toFixed(2)} will remain due for {getFeeShortLabel(currentSingleFee)}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* MULTIPLE MONTHS MODE */}
                {collectionMode === "MULTIPLE" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <Label className="text-muted-foreground font-medium">Select Months to Collect</Label>
                      <button
                        type="button"
                        onClick={toggleSelectAllMulti}
                        className="text-primary hover:underline font-semibold"
                      >
                        {selectedMultiFeeIds.length === pendingFees.length ? "Deselect All" : "Select All Pending"}
                      </button>
                    </div>

                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1 border rounded-lg p-2 bg-card">
                      {pendingFees.map((fee) => {
                        const isChecked = selectedMultiFeeIds.includes(fee.id as string);
                        return (
                          <div
                            key={fee.id}
                            onClick={() => toggleMultiFee(fee.id as string)}
                            className={`flex items-center justify-between p-2 rounded-md cursor-pointer transition-all border ${
                              isChecked
                                ? "bg-primary/5 border-primary/30"
                                : "bg-background border-transparent hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() => toggleMultiFee(fee.id as string)}
                                onClick={(e) => e.stopPropagation()}
                              />
                              <div>
                                <p className="font-semibold text-xs text-foreground">
                                  {getFeeDisplayTitle(fee)}
                                </p>
                                {fee.paidAmount > 0 && (
                                  <p className="text-[10px] text-muted-foreground">
                                    Already paid: Rs.{fee.paidAmount.toLocaleString("en-IN")}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="font-bold text-xs text-red-600 dark:text-red-400">
                              Rs.{fee.dueAmount.toLocaleString("en-IN")}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Total selected summary */}
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          {selectedMultiFees.length} Month{selectedMultiFees.length > 1 ? "s" : ""} Selected
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Allocates exact due amount per selected month
                        </p>
                      </div>
                      <p className="text-lg font-bold text-primary">
                        Rs.{totalMultiAmount.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                )}

                {/* Payment Method */}
                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs">Payment Method</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {PAYMENT_METHODS.map((m) => (
                      <div
                        key={m.id}
                        onClick={() => setPaymentMethod(m.id as any)}
                        className={`border rounded-lg p-2 flex flex-col items-center gap-1 cursor-pointer transition-all ${
                          paymentMethod === m.id
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border text-muted-foreground hover:border-muted-foreground"
                        }`}
                      >
                        <m.icon className="w-4 h-4" />
                        <span className="text-[10px] font-bold uppercase">{m.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Date */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Payment Date</Label>
                  <Input
                    type="date"
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="h-10 text-sm"
                  />
                </div>

                {/* Remarks */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Remarks (Optional)</Label>
                  <Textarea
                    placeholder="e.g. Paid by father, ref #, cash memo..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="resize-none h-16 text-sm"
                  />
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    className="w-full h-11 font-semibold text-sm"
                    onClick={handleCollect}
                    disabled={
                      submitting ||
                      (collectionMode === "SINGLE" ? numAmount <= 0 : totalMultiAmount <= 0)
                    }
                  >
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {collectionMode === "SINGLE" ? (
                      <>
                        Collect Rs.{numAmount > 0 ? numAmount.toLocaleString("en-IN") : "—"}
                        {currentSingleFee ? ` (${getFeeShortLabel(currentSingleFee)})` : ""}
                      </>
                    ) : (
                      <>
                        Collect Rs.{totalMultiAmount.toLocaleString("en-IN")} ({selectedMultiFees.length} Months)
                      </>
                    )}
                  </Button>

                  {canWaive && (
                    <Button
                      variant="outline"
                      className="w-full border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
                      onClick={() => {
                        setWaiverAmount("");
                        setWaiverReason("");
                        setWaiverOpen(true);
                      }}
                      disabled={submitting}
                    >
                      <MinusCircle className="mr-2 h-4 w-4" /> Waive Fee / Month
                    </Button>
                  )}
                </div>
              </>
            )}

            {/* Previously Cleared Months Accordion */}
            {clearedFees.length > 0 && (
              <div className="border-t pt-3 mt-4">
                <button
                  type="button"
                  onClick={() => setShowCleared(!showCleared)}
                  className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                    Cleared Months / Fees ({clearedFees.length})
                  </span>
                  {showCleared ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>

                {showCleared && (
                  <div className="mt-2 space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {clearedFees.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between text-xs p-2 rounded-md bg-muted/40 border"
                      >
                        <div>
                          <p className="font-medium text-foreground">{getFeeDisplayTitle(f)}</p>
                          <p className="text-[10px] text-muted-foreground">
                            Paid: Rs.{f.paidAmount.toLocaleString("en-IN")} · Fee: Rs.{f.amount.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <Badge
                          className={`text-[9px] border-0 font-bold ${
                            f.status === "WAIVED"
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300"
                              : "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"
                          }`}
                        >
                          {f.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Waiver Dialog */}
      <Dialog open={waiverOpen} onOpenChange={setWaiverOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MinusCircle className="h-5 w-5 text-amber-500" /> Waive Fee
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Fee selector for waiver */}
            <div className="space-y-1.5">
              <Label className="text-xs">Select Month to Waive</Label>
              <select
                value={waiverFeeId}
                onChange={(e) => setWaiverFeeId(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm font-medium"
              >
                {pendingFees.map((f) => (
                  <option key={f.id} value={f.id as string}>
                    {getFeeDisplayTitle(f)} — Rs.{f.dueAmount.toLocaleString("en-IN")} due
                  </option>
                ))}
              </select>
            </div>

            {targetWaiverFee && (
              <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-sm">
                <p className="font-semibold text-amber-800 dark:text-amber-300">
                  {student.name} · {getFeeDisplayTitle(targetWaiverFee)}
                </p>
                <p className="text-muted-foreground mt-0.5">
                  Outstanding Due: Rs.{targetWaiverFee.dueAmount.toLocaleString("en-IN")}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>
                Waiver Amount (Rs.){" "}
                <span className="text-muted-foreground font-normal">
                  — leave blank to waive full due (Rs.{targetWaiverFee?.dueAmount || 0})
                </span>
              </Label>
              <Input
                type="number"
                placeholder={`${targetWaiverFee?.dueAmount || 0} (full due)`}
                value={waiverAmount}
                onChange={(e) => setWaiverAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>
                Reason <span className="text-red-500">*</span>
              </Label>
              <Textarea
                placeholder="e.g. Financial hardship, scholarship, director approval"
                value={waiverReason}
                onChange={(e) => setWaiverReason(e.target.value)}
                className="resize-none h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWaiverOpen(false)} disabled={waiving}>
              Cancel
            </Button>
            <Button
              onClick={handleWaive}
              disabled={waiving}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              {waiving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Waiver
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt after payment */}
      <ReceiptModal
        payment={completedPayments}
        studentName={student.name}
        onClose={() => setCompletedPayments(null)}
      />
    </>
  );
}
