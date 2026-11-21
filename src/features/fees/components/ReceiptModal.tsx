"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FeePayment } from "@/types/schema";
import { format } from "date-fns";
import { Printer, Download, X, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";

interface ReceiptModalProps {
  payment: FeePayment | FeePayment[] | null;
  studentName?: string;
  onClose: () => void;
}

export function ReceiptModal({ payment, studentName, onClose }: ReceiptModalProps) {
  const { userData, madrassa } = useAuthStore();
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!payment) return null;

  const paymentList: FeePayment[] = Array.isArray(payment) ? payment : [payment];
  if (paymentList.length === 0) return null;

  // Bound index safely
  const activeIdx = Math.min(Math.max(0, currentIndex), paymentList.length - 1);
  const currentPayment = paymentList[activeIdx]!;
  const hasMultiple = paymentList.length > 1;

  const totalCollectedAll = paymentList.reduce((sum, p) => sum + (p.amount || 0), 0);

  const txType = (currentPayment as any).transactionType || "FEE";
  const typeLabel =
    txType === "EXPENSE" ? "Expense Record" : txType === "DONATION" ? "Donation Receipt" : "Fee Receipt";

  const payDate = currentPayment.paymentDate?.toDate
    ? format(currentPayment.paymentDate.toDate(), "dd MMMM yyyy")
    : "-";

  const institutionName = madrassa?.name || "Institution";

  const displayFeeName =
    (currentPayment as any).feeName || currentPayment.remarks || currentPayment.feeCategoryId || "—";

  // Build printable HTML (supports single or multi-receipts)
  const receiptHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8" />
      <title>${typeLabel} - ${currentPayment.paymentNo || currentPayment.receiptNo}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a1a; background: #fff; }
        .receipt { max-width: 520px; margin: 24px auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; page-break-after: always; }
        .header { background: linear-gradient(135deg, #0f766e, #0d9488); color: #fff; padding: 20px; display: flex; justify-content: space-between; align-items: flex-start; }
        .header h2 { font-size: 18px; font-weight: 700; }
        .header p { font-size: 12px; color: #ccfbf1; margin-top: 4px; }
        .receipt-no { background: rgba(0,0,0,0.25); padding: 4px 10px; border-radius: 6px; font-family: monospace; font-size: 13px; font-weight: 700; }
        .body { padding: 20px; }
        .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f0f0f0; font-size: 13px; }
        .row span:first-child { color: #6b7280; }
        .row span:last-child { font-weight: 600; text-align: right; }
        .amount-box { margin-top: 14px; background: #f0fdfa; border-radius: 10px; padding: 14px; display: flex; justify-content: space-between; align-items: center; }
        .amount-box span:first-child { font-size: 12px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.05em; }
        .amount-box span:last-child { font-size: 24px; font-weight: 800; color: #0f766e; }
        .note { margin-top: 14px; font-size: 11px; text-align: center; color: #9ca3af; }
        .status { display: inline-block; padding: 2px 8px; border-radius: 20px; font-size: 11px; font-weight: 700; }
        .status-valid { background: #dcfce7; color: #16a34a; }
        .status-void { background: #fee2e2; color: #dc2626; }
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .receipt { margin: 0 auto 20px auto; border: 1px solid #ccc; }
        }
      </style>
    </head>
    <body>
      ${paymentList
        .map(
          (p) => `
        <div class="receipt">
          <div class="header">
            <div>
              <h2>${p.transactionType === "EXPENSE" ? "Expense Record" : p.transactionType === "DONATION" ? "Donation Receipt" : "Fee Receipt"}</h2>
              <p>${institutionName}</p>
            </div>
            <div style="text-align:right">
              <span class="receipt-no">${p.paymentNo || p.receiptNo || p.id}</span>
              <p style="font-size:11px;color:#a7f3d0;margin-top:6px">${
                p.paymentDate?.toDate ? format(p.paymentDate.toDate(), "dd MMMM yyyy") : "-"
              }</p>
            </div>
          </div>
          <div class="body">
            ${studentName ? `<div class="row"><span>Student</span><span>${studentName}</span></div>` : ""}
            <div class="row"><span>Fee / Month</span><span>${(p as any).feeName || p.remarks || p.feeCategoryId || "—"}</span></div>
            ${(p as any).feeName && p.remarks ? `<div class="row"><span>Remarks</span><span>${p.remarks}</span></div>` : ""}
            <div class="row"><span>Payment Method</span><span>${(p.paymentMethod || "").replace("_", " ")}</span></div>
            <div class="row"><span>Date</span><span>${p.paymentDate?.toDate ? format(p.paymentDate.toDate(), "dd MMM yyyy") : "-"}</span></div>
            <div class="row"><span>Status</span><span class="status ${p.status === "VOID" ? "status-void" : "status-valid"}">${p.status}</span></div>
            <div class="amount-box">
              <span>Amount Paid</span>
              <span>Rs.${p.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
            </div>
            <p class="note">This is a computer-generated receipt. No signature required.</p>
          </div>
        </div>
      `
        )
        .join("")}
      <script>window.onload = function() { window.print(); }<\/script>
    </body>
    </html>
  `;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    const win = window.open("", "_blank", "width=640,height=720");
    if (!win) return;
    win.document.write(receiptHtml);
    win.document.close();
  };

  return (
    <Dialog open={!!payment} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px] p-0">
        {/* Print Styles */}
        <style>{`
          @media print {
            body > *:not(.print-receipt) { display: none !important; }
            .print-receipt { display: block !important; }
            .no-print { display: none !important; }
          }
        `}</style>

        <div className="print-receipt bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
          {/* Multiple receipts switcher */}
          {hasMultiple && (
            <div className="no-print bg-slate-100 dark:bg-slate-800 px-4 py-2.5 border-b flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Layers className="h-4 w-4 text-teal-600" />
                <span>Receipt {activeIdx + 1} of {paymentList.length}</span>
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
          <div className="bg-gradient-to-r from-teal-700 to-teal-600 text-white p-6">
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-bold">{typeLabel}</h2>
                <p className="text-teal-100 text-sm mt-0.5">{institutionName}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold bg-teal-800/50 px-3 py-1 rounded">
                  {currentPayment.receiptNo || currentPayment.paymentNo}
                </p>
                <p className="text-teal-200 text-xs mt-1">{payDate}</p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 space-y-3">
            {studentName && txType === "FEE" && (
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-sm text-muted-foreground font-medium">Student</span>
                <span className="font-semibold">{studentName}</span>
              </div>
            )}
            {txType === "DONATION" && currentPayment.remarks && (
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-sm text-muted-foreground font-medium">Donor / Notes</span>
                <span className="font-semibold text-right max-w-[220px]">{currentPayment.remarks}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-sm text-muted-foreground font-medium">
                {txType === "EXPENSE" ? "Description" : "Fee / Month"}
              </span>
              <span className="font-semibold text-right max-w-[220px]">
                {displayFeeName}
              </span>
            </div>
            {(currentPayment as any).feeName && currentPayment.remarks && (
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-sm text-muted-foreground font-medium">Remarks</span>
                <span className="text-sm font-normal text-right max-w-[220px]">{currentPayment.remarks}</span>
              </div>
            )}
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-sm text-muted-foreground font-medium">Payment Method</span>
              <span className="font-semibold">{currentPayment.paymentMethod?.replace("_", " ")}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b">
              <span className="text-sm text-muted-foreground font-medium">Status</span>
              <span
                className={`font-bold text-sm px-2 py-0.5 rounded-full ${
                  currentPayment.status === "VOID" ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
                }`}
              >
                {currentPayment.status}
              </span>
            </div>

            {/* Amount */}
            <div className="mt-4 bg-muted/50 rounded-xl p-4 flex justify-between items-center">
              <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Amount Paid</span>
              <span className="text-3xl font-bold text-teal-700 dark:text-teal-400">
                Rs.{currentPayment.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </span>
            </div>

            <p className="text-xs text-center text-muted-foreground pt-2">
              This is a computer-generated receipt. No signature required.
            </p>
          </div>

          {/* Footer */}
          <div className="no-print flex gap-2 px-6 pb-6 justify-end">
            <Button variant="outline" onClick={onClose} size="sm">
              <X className="h-4 w-4 mr-1" /> Close
            </Button>
            <Button variant="outline" onClick={handlePrint} size="sm">
              <Printer className="h-4 w-4 mr-1" /> {hasMultiple ? "Print All" : "Print"}
            </Button>
            <Button onClick={handleDownloadPdf} size="sm" className="bg-teal-700 hover:bg-teal-800 text-white">
              <Download className="h-4 w-4 mr-1" /> {hasMultiple ? "Download All (PDF)" : "Download PDF"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
