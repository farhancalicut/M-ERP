"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { billingService } from "@/features/super-admin/services/billingService";
import {
  Madrassa,
  PaymentMethod,
  PlatformInvoice,
  PlatformPaymentType,
  PlatformSubscriptionPlan,
} from "@/types/schema";
import { Timestamp } from "firebase/firestore";

const paymentSchema = z.object({
  madrassaId: z.string().min(1, "Please select a Madrassa"),
  type: z.enum(["ONBOARDING", "RENEWAL", "CUSTOM"]).default("RENEWAL"),
  amount: z.coerce.number().min(1, "Amount must be greater than 0"),
  billingPeriod: z.string().min(1, "Billing period is required"),
  status: z.enum(["PAID", "PENDING"]).default("PAID"),
  paymentMethod: z.enum(["CASH", "BANK", "UPI", "OTHER"]).default("UPI"),
  referenceNo: z.string().optional(),
  notes: z.string().optional(),
  dueDays: z.coerce.number().min(1).default(14),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

interface AddPlatformPaymentDialogProps {
  madrassas: Madrassa[];
  plans: PlatformSubscriptionPlan[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newPayment: PlatformInvoice) => void;
  currentUserId: string;
}

export function AddPlatformPaymentDialog({
  madrassas,
  plans,
  isOpen,
  onClose,
  onSuccess,
  currentUserId,
}: AddPlatformPaymentDialogProps) {
  const [loading, setLoading] = useState(false);
  const currentMonth = new Date().toLocaleString("en-US", { month: "long", year: "numeric" });

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema) as any,
    defaultValues: {
      madrassaId: "",
      type: "RENEWAL",
      amount: 1000,
      billingPeriod: currentMonth,
      status: "PAID",
      paymentMethod: "UPI",
      referenceNo: "",
      notes: "",
      dueDays: 14,
    },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset({
        madrassaId: "",
        type: "RENEWAL",
        amount: 1000,
        billingPeriod: currentMonth,
        status: "PAID",
        paymentMethod: "UPI",
        referenceNo: "",
        notes: "",
        dueDays: 14,
      });
    }
  }, [isOpen, currentMonth, form]);

  const handleMadrassaChange = (madrassaId: string) => {
    form.setValue("madrassaId", madrassaId);
    const selectedMadrassa = madrassas.find((m) => (m.id || m.code) === madrassaId);
    if (selectedMadrassa) {
      const matchedPlan = plans.find(
        (p) => p.name.toLowerCase() === selectedMadrassa.subscriptionPlan?.toLowerCase()
      );
      if (matchedPlan && matchedPlan.amount > 0) {
        form.setValue("amount", matchedPlan.amount);
      }
    }
  };

  const onSubmit = async (data: PaymentFormData) => {
    setLoading(true);
    try {
      const selectedMadrassa = madrassas.find((m) => (m.id || m.code) === data.madrassaId);
      const now = new Date();
      const dueDate = new Date(now);
      if (data.status === "PENDING") {
        dueDate.setDate(dueDate.getDate() + (data.dueDays || 14));
      }

      const codePrefix = selectedMadrassa?.code || "PAY";
      const invoiceNumber = `INV-${codePrefix}-${Date.now().toString().slice(-4)}`;

      const created = await billingService.createInvoice(
        {
          invoiceNumber,
          madrassaId: data.madrassaId,
          ...(selectedMadrassa?.name ? { madrassaName: selectedMadrassa.name } : {}),
          ...(selectedMadrassa?.code ? { madrassaCode: selectedMadrassa.code } : {}),
          ...(selectedMadrassa?.subscriptionPlan ? { planName: selectedMadrassa.subscriptionPlan } : {}),
          type: data.type as PlatformPaymentType,
          amount: data.amount,
          billingPeriod: data.billingPeriod,
          dueDate: Timestamp.fromDate(dueDate),
          ...(data.status === "PAID" ? { paymentMethod: data.paymentMethod as PaymentMethod } : {}),
          ...(data.referenceNo?.trim() ? { referenceNo: data.referenceNo.trim() } : {}),
          ...(data.notes?.trim() ? { notes: data.notes.trim() } : {}),
        },
        currentUserId,
        data.status
      );

      toast.success(
        data.status === "PAID" ? "Payment added to Finance" : "Pending invoice created"
      );
      onSuccess(created);
      onClose();
    } catch (error: any) {
      toast.error(error.message || "Failed to add payment");
    } finally {
      setLoading(false);
    }
  };

  const watchedStatus = form.watch("status");

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add Platform Payment</DialogTitle>
          <DialogDescription>
            Record a subscription payment or generate a pending invoice for a madrassa.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Madrassa</Label>
            <Select
              value={form.watch("madrassaId")}
              onValueChange={handleMadrassaChange}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a Madrassa" />
              </SelectTrigger>
              <SelectContent>
                {madrassas.map((m) => (
                  <SelectItem key={m.id || m.code} value={m.id || m.code}>
                    {m.name} ({m.code}) — {m.subscriptionPlan}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.madrassaId && (
              <p className="text-xs text-red-500">{form.formState.errors.madrassaId.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Payment Type</Label>
              <Select
                value={form.watch("type")}
                onValueChange={(val) => form.setValue("type", val as PlatformPaymentType)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ONBOARDING">Onboarding</SelectItem>
                  <SelectItem value="RENEWAL">Renewal</SelectItem>
                  <SelectItem value="CUSTOM">Custom / Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Amount (₹)</Label>
              <Input type="number" min={1} {...form.register("amount")} />
              {form.formState.errors.amount && (
                <p className="text-xs text-red-500">{form.formState.errors.amount.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Billing Period</Label>
              <Input placeholder="e.g. December 2026" {...form.register("billingPeriod")} />
              {form.formState.errors.billingPeriod && (
                <p className="text-xs text-red-500">{form.formState.errors.billingPeriod.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={watchedStatus}
                onValueChange={(val) => form.setValue("status", val as "PAID" | "PENDING")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAID">Paid</SelectItem>
                  <SelectItem value="PENDING">Pending Invoice</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {watchedStatus === "PAID" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select
                  value={form.watch("paymentMethod")}
                  onValueChange={(val) => form.setValue("paymentMethod", val as PaymentMethod)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select method" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UPI">UPI</SelectItem>
                    <SelectItem value="BANK">Bank Transfer</SelectItem>
                    <SelectItem value="CASH">Cash</SelectItem>
                    <SelectItem value="OTHER">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Reference # (Optional)</Label>
                <Input placeholder="e.g. UTR / Receipt #" {...form.register("referenceNo")} />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Due In (Days)</Label>
              <Input type="number" min={1} {...form.register("dueDays")} />
            </div>
          )}

          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Input placeholder="e.g. Annual subscription renewal" {...form.register("notes")} />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {watchedStatus === "PAID" ? "Record Payment" : "Create Invoice"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
