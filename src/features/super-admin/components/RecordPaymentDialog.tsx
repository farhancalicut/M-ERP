"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { PaymentMethod, PlatformInvoice } from "@/types/schema";

interface RecordPaymentDialogProps {
  invoice: PlatformInvoice | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedInvoice: PlatformInvoice) => void;
  currentUserId: string;
}

export function RecordPaymentDialog({
  invoice,
  isOpen,
  onClose,
  onSuccess,
  currentUserId,
}: RecordPaymentDialogProps) {
  const [loading, setLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("UPI");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen && invoice) {
      setPaymentMethod(invoice.paymentMethod || "UPI");
      setReferenceNo(invoice.referenceNo || "");
      setNotes(invoice.notes || "");
    }
  }, [isOpen, invoice]);

  const handleRecordPayment = async () => {
    if (!invoice?.id) return;
    setLoading(true);
    try {
      const result = await billingService.recordPayment(
        invoice.id,
        {
          paymentMethod,
          referenceNo,
          notes,
        },
        currentUserId
      );
      toast.success("Payment recorded successfully");
      onSuccess({
        ...invoice,
        status: "PAID",
        paidAt: result.paidAt,
        paymentMethod: result.paymentMethod,
        ...(result.referenceNo ? { referenceNo: result.referenceNo } : {}),
        ...(result.notes ? { notes: result.notes } : {}),
      });
      onClose();
    } catch (error: any) {
      toast.error(error.message || "Failed to record payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Mark invoice <strong>{invoice?.invoiceNumber}</strong> as paid and record payment details.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex justify-between items-center bg-muted/50 p-3 rounded-lg border">
            <span className="text-sm font-medium text-muted-foreground">Amount to Collect:</span>
            <span className="font-bold text-lg">₹{invoice?.amount?.toLocaleString()}</span>
          </div>

          <div className="space-y-2">
            <Label>Payment Method</Label>
            <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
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
            <Label>Reference / Transaction ID (Optional)</Label>
            <Input
              placeholder="e.g. UTR / Receipt #"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label>Notes (Optional)</Label>
            <Input
              placeholder="Payment remarks"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleRecordPayment}
            disabled={loading}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirm Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
