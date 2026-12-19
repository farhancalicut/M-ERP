"use client";

import { useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FeePayment } from "@/types/schema";
import { format } from "date-fns";
import { Download, X, ChevronLeft, ChevronRight, Layers, Loader2, MessageCircle } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import {
  buildFeeReceiptMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";
// jsPDF and autoTable are NOT imported here at module level.
// They are loaded dynamically inside generateReceiptPdf() so they never
// appear in the initial bundle. This saves ~3 MB from every page that
// imports ReceiptModal.
import { toast } from "sonner";

interface ReceiptModalProps {
  payment: FeePayment | FeePayment[] | null;
  studentName?: string | undefined;
  parentMobile?: string | undefined;
  onClose: () => void;
}

export function formatFeeTitle(payment: FeePayment | any): string {
  if (payment.feeName && payment.feeName.trim()) {
    return payment.feeName;
  }
  if (payment.remarks && payment.remarks.trim()) {
    return payment.remarks;
  }
  const cat = payment.feeCategoryId || "";
  if (cat === "ADMISSION_FEE_GEN") return "Admission Fee";
  if (cat === "DONATION") return "Donation";
  if (cat === "EXPENSE") return "Expense";
  if (cat.includes("_")) {
    return cat.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c: string) => c.toUpperCase());
  }
  return cat || "Fee";
}

export async function generateReceiptPdf(
  payments: FeePayment[],
  studentName?: string,
  institutionName: string = "Institution"
) {
  // Load jsPDF and autoTable only when this function is actually called
  // (i.e. when user clicks "Download PDF") — not at page load time.
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  // A5 portrait format: 148mm wide x 210mm high
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a5",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 148
  const pageHeight = doc.internal.pageSize.getHeight(); // 210

  payments.forEach((payment, idx) => {
    if (idx > 0) {
      doc.addPage();
    }

    const txType = (payment as any).transactionType || "FEE";
    const typeLabel =
      txType === "EXPENSE" ? "EXPENSE VOUCHER" : txType === "DONATION" ? "DONATION RECEIPT" : "FEE RECEIPT";

    const payDate = payment.paymentDate?.toDate
      ? format(payment.paymentDate.toDate(), "dd MMMM yyyy")
      : "-";

    const receiptNo = payment.receiptNo || payment.paymentNo || payment.id || "RCT-000000";
    const feeTitle = formatFeeTitle(payment);

    // 1. Header Banner (Deep Teal Background)
    doc.setFillColor(15, 118, 110); // #0f766e
    doc.rect(0, 0, pageWidth, 36, "F");

    // Header Accent Line
    doc.setFillColor(13, 148, 136); // #0d9488
    doc.rect(0, 34, pageWidth, 2, "F");

    // Institution Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(institutionName, 12, 15);

    // Subtitle / Voucher Type
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(204, 251, 241); // teal-100
    doc.text(typeLabel, 12, 22);

    // Receipt Number Pill (top-right)
    doc.setFillColor(13, 94, 88);
    doc.roundedRect(pageWidth - 52, 9, 40, 8.5, 2, 2, "F");
    doc.setFont("courier", "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(receiptNo, pageWidth - 32, 15, { align: "center" });

    // Date right below receipt number
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(204, 251, 241);
    doc.text(payDate, pageWidth - 12, 24, { align: "right" });

    // 2. Receipt Details Card
    const currentY = 44;
    const hasStudent = !!studentName;
    const cardHeight = hasStudent ? 32 : 24;

    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(12, currentY, pageWidth - 24, cardHeight, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139); // slate-500

    let textY = currentY + 6.5;
    if (hasStudent) {
      doc.text("Student Name:", 16, textY);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(studentName, 42, textY);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      textY += 6.5;
    }

    doc.text("Payment Date:", 16, textY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(payDate, 42, textY);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Method:", pageWidth - 55, textY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text((payment.paymentMethod || "").replace("_", " "), pageWidth - 16, textY, { align: "right" });

    textY += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Status:", 16, textY);
    doc.setFont("helvetica", "bold");
    if (payment.status === "VOID") {
      doc.setTextColor(220, 38, 38);
      doc.text("VOIDED", 42, textY);
    } else {
      doc.setTextColor(22, 163, 74);
      doc.text("PAID", 42, textY);
    }

    // 3. Line Items Table using autoTable
    const tableStartY = currentY + cardHeight + 6;

    const tableRows = [
      [
        "1",
        feeTitle + (payment.remarks && payment.remarks !== feeTitle ? `\nRemarks: ${payment.remarks}` : ""),
        (payment.paymentMethod || "").replace("_", " "),
        `Rs. ${payment.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
      ],
    ];

    autoTable(doc, {
      startY: tableStartY,
      margin: { left: 12, right: 12 },
      head: [["#", "Description / Month", "Method", "Amount"]],
      body: tableRows,
      theme: "plain",
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
        fontStyle: "bold",
        fontSize: 8.5,
        cellPadding: 3,
      },
      styles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
        cellPadding: 3.5,
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: "auto" },
        2: { cellWidth: 26, halign: "center" },
        3: { cellWidth: 32, halign: "right", fontStyle: "bold" },
      },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || tableStartY + 25;

    // 4. Amount Summary Box
    const boxY = finalY + 6;
    doc.setFillColor(240, 253, 250); // teal-50
    doc.setDrawColor(204, 251, 241); // teal-100
    doc.roundedRect(12, boxY, pageWidth - 24, 18, 2.5, 2.5, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 118, 110);
    doc.text("AMOUNT PAID", 20, boxY + 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(15, 118, 110);
    doc.text(
      `Rs. ${payment.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
      pageWidth - 20,
      boxY + 11.5,
      { align: "right" }
    );

    // 5. Footer & Authenticity Notice
    const footerY = pageHeight - 20;
    doc.setDrawColor(226, 232, 240);
    doc.line(12, footerY - 4, pageWidth - 12, footerY - 4);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text(
      "This is a computer-generated receipt. No signature required.",
      pageWidth / 2,
      footerY,
      { align: "center" }
    );

    const timeStr = format(new Date(), "dd/MM/yyyy hh:mm a");
    doc.text(
      `Issued by ${institutionName} · Downloaded on ${timeStr}`,
      pageWidth / 2,
      footerY + 4.5,
      { align: "center" }
    );

    if (payments.length > 1) {
      doc.text(`Page ${idx + 1} of ${payments.length}`, pageWidth / 2, footerY + 9, { align: "center" });
    }
  });

  const firstNo = payments[0]?.paymentNo || payments[0]?.receiptNo || "receipt";
  const filename = payments.length > 1 ? `Receipts_${firstNo}.pdf` : `Receipt_${firstNo}.pdf`;
  doc.save(filename);
}

export function ReceiptModal({ payment, studentName, parentMobile, onClose }: ReceiptModalProps) {
  const { madrassa, userData } = useAuthStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [resolvedParentMobile, setResolvedParentMobile] = useState<string | undefined>(parentMobile);
  const parentPhoneCacheRef = useRef<Map<string, string>>(new Map());

  const paymentList: FeePayment[] = payment ? (Array.isArray(payment) ? payment : [payment]) : [];
  const activeIdx = paymentList.length > 0 ? Math.min(Math.max(0, currentIndex), paymentList.length - 1) : 0;
  const activePayment = paymentList[activeIdx];
  const activeParentId = activePayment?.parentId;
  const activeTxType = (activePayment as unknown as { transactionType?: string } | undefined)?.transactionType || "FEE";

  useEffect(() => {
    if (parentMobile) {
      setResolvedParentMobile(parentMobile);
      return;
    }
    if (
      !activePayment ||
      userData?.role === "PARENT" ||
      activeTxType !== "FEE" ||
      !activeParentId ||
      activeParentId === "N/A"
    ) {
      setResolvedParentMobile(undefined);
      return;
    }

    const cached = parentPhoneCacheRef.current.get(activeParentId);
    if (cached !== undefined) {
      setResolvedParentMobile(cached || undefined);
      return;
    }

    let cancelled = false;
    getDoc(doc(db, "parents", activeParentId))
      .then((snap) => {
        const mob = snap.exists() ? String(snap.data()?.mobile || "") : "";
        parentPhoneCacheRef.current.set(activeParentId, mob);
        if (!cancelled) setResolvedParentMobile(mob || undefined);
      })
      .catch(() => {
        if (!cancelled) setResolvedParentMobile(undefined);
      });

    return () => {
      cancelled = true;
    };
  }, [parentMobile, activePayment, activeParentId, activeTxType, userData?.role]);

  if (!payment || paymentList.length === 0 || !activePayment) return null;

  const currentPayment = activePayment;
  const hasMultiple = paymentList.length > 1;

  const totalCollectedAll = paymentList.reduce((sum, p) => sum + (p.amount || 0), 0);

  const txType = (currentPayment as any).transactionType || "FEE";
  const typeLabel =
    txType === "EXPENSE" ? "Expense Record" : txType === "DONATION" ? "Donation Receipt" : "Fee Receipt";

  const payDate = currentPayment.paymentDate?.toDate
    ? format(currentPayment.paymentDate.toDate(), "dd MMMM yyyy")
    : "-";

  const institutionName = madrassa?.name || "Institution";
  const displayFeeName = formatFeeTitle(currentPayment);
  const effectivePhone = parentMobile || resolvedParentMobile;
  const canShareWhatsApp =
    userData?.role !== "PARENT" &&
    txType === "FEE" &&
    Boolean(formatWhatsAppPhone(effectivePhone));

  const handleShareWhatsApp = () => {
    if (!effectivePhone) return;
    const msg = buildFeeReceiptMessage({
      madrassaName: institutionName,
      ...(studentName ? { studentName } : {}),
      receiptNo: currentPayment.receiptNo || currentPayment.paymentNo || currentPayment.id || "Receipt",
      feeTitle: displayFeeName,
      amount: currentPayment.amount,
      dateText: payDate,
      ...(currentPayment.paymentMethod ? { paymentMethod: currentPayment.paymentMethod } : {}),
      ...(currentPayment.status ? { status: currentPayment.status } : {}),
    });
    if (!openWhatsAppChat(effectivePhone, msg)) {
      toast.error("No valid parent WhatsApp number available");
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloading(true);
      await generateReceiptPdf(paymentList, studentName, institutionName);
      toast.success(
        hasMultiple
          ? `Downloaded ${paymentList.length} receipts PDF`
          : `Receipt ${currentPayment.receiptNo || currentPayment.paymentNo} downloaded`
      );
    } catch (err: any) {
      console.error("PDF generation failed:", err);
      toast.error("Failed to generate PDF receipt. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!payment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[460px] p-0 overflow-hidden">
        <div className="bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
          {/* Multiple receipts switcher */}
          {hasMultiple && (
            <div className="bg-slate-100 dark:bg-slate-800 px-4 py-2.5 border-b flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Layers className="h-4 w-4 text-teal-600" />
                <span>
                  Receipt {activeIdx + 1} of {paymentList.length}
                </span>
                <span className="text-muted-foreground font-normal">
                  (Total: Rs.{totalCollectedAll.toLocaleString("en-IN")})
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={activeIdx === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={activeIdx === paymentList.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(paymentList.length - 1, i + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Header */}
          <div className="bg-[#473C33] text-white p-5 border-b border-[#ABC270]/30">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-lg font-bold tracking-tight">{typeLabel}</h2>
                <p className="text-[#FEC868] text-xs mt-0.5 font-medium">{institutionName}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#FEC868] px-2.5 py-1 rounded-lg border border-[#ABC270]/30 inline-block">
                  {currentPayment.receiptNo || currentPayment.paymentNo}
                </p>
                <p className="text-[#F5F3EF]/70 text-[11px] mt-1 font-medium">{payDate}</p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 space-y-3 bg-card">
            {studentName && txType === "FEE" && (
              <div className="flex justify-between items-center py-2 border-b border-border text-sm">
                <span className="text-muted-foreground font-medium">Student</span>
                <span className="font-semibold text-foreground">{studentName}</span>
              </div>
            )}
            {txType === "DONATION" && currentPayment.remarks && (
              <div className="flex justify-between items-center py-2 border-b border-border text-sm">
                <span className="text-muted-foreground font-medium">Donor / Notes</span>
                <span className="font-semibold text-foreground text-right max-w-[220px]">{currentPayment.remarks}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-2 border-b border-border text-sm">
              <span className="text-muted-foreground font-medium">
                {txType === "EXPENSE" ? "Description" : "Fee / Month"}
              </span>
              <span className="font-semibold text-foreground text-right max-w-[220px]">{displayFeeName}</span>
            </div>
            {(currentPayment as any).feeName && currentPayment.remarks && (
              <div className="flex justify-between items-center py-2 border-b border-border text-sm">
                <span className="text-muted-foreground font-medium">Remarks</span>
                <span className="text-xs font-normal text-muted-foreground text-right max-w-[220px]">
                  {currentPayment.remarks}
                </span>
              </div>
            )}
            <div className="flex justify-between items-center py-2 border-b border-border text-sm">
              <span className="text-muted-foreground font-medium">Payment Method</span>
              <span className="font-semibold text-foreground">{(currentPayment.paymentMethod || "").replace("_", " ")}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-border text-sm">
              <span className="text-muted-foreground font-medium">Status</span>
              <span
                className={`font-bold text-xs px-2.5 py-0.5 rounded-full ${
                  currentPayment.status === "VOID"
                    ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                    : "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                }`}
              >
                {currentPayment.status === "ACTIVE" ? "PAID" : currentPayment.status}
              </span>
            </div>

            {/* Amount */}
            <div className="mt-4 bg-[#ABC270]/15 border border-[#ABC270]/30 rounded-xl p-4 flex justify-between items-center">
              <span className="text-xs font-bold text-[#473C33] dark:text-[#ABC270] uppercase tracking-wider">
                Amount Paid
              </span>
              <span className="text-2xl font-black text-[#473C33] dark:text-[#ABC270]">
                Rs.{currentPayment.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <p className="text-[11px] text-center text-muted-foreground pt-1">
              This is a computer-generated receipt. No signature required.
            </p>
          </div>

          {/* Footer - Only Close and Direct Download PDF (No print button) */}
          <div className="flex flex-wrap gap-2 px-5 pb-5 justify-end border-t border-border pt-3 bg-muted/20">
            <Button variant="outline" onClick={onClose} size="sm" className="rounded-xl border-border">
              <X className="h-4 w-4 mr-1" /> Close
            </Button>
            {canShareWhatsApp && (
              <Button
                type="button"
                size="sm"
                onClick={handleShareWhatsApp}
                className="bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold rounded-xl shadow-xs"
              >
                <MessageCircle className="h-4 w-4 mr-1.5" />
                WhatsApp
              </Button>
            )}
            <Button
              onClick={handleDownloadPdf}
              disabled={downloading}
              size="sm"
              className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl shadow-xs"
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-1.5" />
              )}
              {hasMultiple ? "Download All (PDF)" : "Download PDF"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
