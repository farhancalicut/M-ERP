// exportService.ts
// All heavy libraries (xlsx, jspdf, jspdf-autotable) are loaded with dynamic
// import() INSIDE each function. This means they are NEVER included in the
// initial JavaScript bundle — they only download the moment a user actually
// clicks "Export Excel" or "Download PDF". This saves ~4.4 MB from every page.

import { format } from "date-fns";
import type { jsPDF as JsPDFInstance } from "jspdf";
import type { Styles } from "jspdf-autotable";

export interface PdfMadrassaInfo {
  name?: string | undefined;
  code?: string | undefined;
  board?: string | undefined;
  addressLine1?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  pincode?: string | undefined;
  contactNumber?: string | undefined;
  email?: string | undefined;
}

export interface PdfMetadataItem {
  label: string;
  value: string;
}

export interface PdfSummaryItem {
  label: string;
  value: string;
}

export interface PdfColumn<TRow = Record<string, unknown>> {
  header: string;
  dataKey: string;
  align?: "left" | "center" | "right" | undefined;
  cellWidth?: number | undefined;
  formatValue?: ((row: TRow) => string) | undefined;
}

export interface PdfReportOptions {
  title: string;
  subtitle?: string | undefined;
  filename: string;
  madrassa?: PdfMadrassaInfo | null | undefined;
  academicYearName?: string | undefined;
  reportingPeriod?: string | undefined;
  generatedBy?: string | undefined;
  metadata?: PdfMetadataItem[] | undefined;
  summary?: PdfSummaryItem[] | undefined;
  note?: string | undefined;
  columns: PdfColumn[];
  rows: string[][];
  orientation?: "portrait" | "landscape" | "auto" | undefined;
  dense?: boolean | undefined;
  footerSummaryRow?: string[] | undefined;
}

export interface ExportToPdfExtraOptions {
  subtitle?: string | undefined;
  madrassa?: PdfMadrassaInfo | null | undefined;
  academicYearName?: string | undefined;
  reportingPeriod?: string | undefined;
  generatedBy?: string | undefined;
  metadata?: PdfMetadataItem[] | undefined;
  summary?: PdfSummaryItem[] | undefined;
  note?: string | undefined;
  orientation?: "portrait" | "landscape" | "auto" | undefined;
  dense?: boolean | undefined;
  footerSummaryRow?: string[] | undefined;
}

/**
 * Normalizes text for jsPDF built-in Helvetica font (WinAnsi encoding)
 * so symbols like Indian Rupee (₹) and smart punctuation never render garbled.
 */
export function sanitizePdfText(input: unknown): string {
  if (input === null || input === undefined) return "-";
  const str = String(input).trim();
  if (!str) return "-";
  return str
    .replace(/\u20B9\s*/g, "Rs. ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ");
}

/**
 * Formats raw cell values (including Firestore Timestamps and Dates) into readable strings.
 */
export function formatReportValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";

  if (typeof value === "object") {
    if (value instanceof Date) {
      return isNaN(value.getTime()) ? "-" : format(value, "dd MMM yyyy");
    }
    const maybeTs = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === "function") {
      const date = maybeTs.toDate();
      return isNaN(date.getTime()) ? "-" : format(date, "dd MMM yyyy");
    }
    if (typeof maybeTs.seconds === "number") {
      const date = new Date(maybeTs.seconds * 1000);
      return isNaN(date.getTime()) ? "-" : format(date, "dd MMM yyyy");
    }
  }

  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }

  return sanitizePdfText(value);
}

/**
 * Creates a clean, filesystem-safe PDF filename ending in .pdf.
 */
export function buildPdfFilename(baseName: string, date = new Date()): string {
  const dateStamp = format(date, "yyyy-MM-dd");
  const cleanBase = baseName
    .replace(/\.pdf$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
  const withDate = cleanBase.includes(dateStamp) ? cleanBase : `${cleanBase || "Report"}_${dateStamp}`;
  return `${withDate}.pdf`;
}

export const exportService = {
  /**
   * Export data to an Excel file.
   */
  async exportToExcel(data: Record<string, unknown>[], filename: string) {
    if (!data || data.length === 0) {
      throw new Error("No data available to export.");
    }
    if (data.length > 2000) {
      throw new Error("Export limit exceeded. Please apply more filters (max 2000 records).");
    }

    const XLSX = await import("xlsx");
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
    XLSX.writeFile(workbook, `${filename.replace(/\.xlsx$/i, "")}.xlsx`);
  },

  /**
   * Generate and download a clean, structured A4 PDF report with institutional header,
   * metadata/filter summary, multi-page table support, and running header/footer page numbers.
   */
  async generateStructuredPdf(options: PdfReportOptions): Promise<string> {
    if (!options.rows || options.rows.length === 0) {
      throw new Error("No report data available to download.");
    }
    if (options.rows.length > 5000) {
      throw new Error("PDF limit exceeded. Please apply narrower filters (max 5000 records).");
    }

    // Yield a macrotask so React paints the loading state before PDF generation begins
    await new Promise((resolve) => setTimeout(resolve, 0));

    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    const resolvedOrientation: "portrait" | "landscape" =
      options.orientation && options.orientation !== "auto"
        ? options.orientation
        : options.columns.length > 8
          ? "landscape"
          : "portrait";

    const doc = new jsPDF({
      orientation: resolvedOrientation,
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = options.dense ? 10 : 13;
    const contentWidth = pageWidth - marginX * 2;
    const generatedAt = format(new Date(), "dd MMM yyyy, hh:mm a");

    // Simple, clean institutional neutral palette (no loud colors)
    const INK_PRIMARY: [number, number, number] = [24, 24, 27];
    const INK_SECONDARY: [number, number, number] = [82, 82, 91];
    const INK_MUTED: [number, number, number] = [113, 113, 122];
    const BORDER_STRONG: [number, number, number] = [161, 161, 170];
    const BORDER_LIGHT: [number, number, number] = [212, 212, 216];
    const BG_SUBTLE: [number, number, number] = [244, 244, 245];
    const BG_BOX: [number, number, number] = [250, 250, 251];

    let cursorY = 12;

    // 1. Institutional Header
    const madrassaName = sanitizePdfText(options.madrassa?.name || "Madrassa Institution");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...INK_PRIMARY);
    const titleLines = doc.splitTextToSize(madrassaName.toUpperCase(), contentWidth);
    doc.text(titleLines, pageWidth / 2, cursorY, { align: "center" });
    cursorY += titleLines.length * 5.5;

    const addressParts = [
      options.madrassa?.addressLine1,
      [options.madrassa?.city, options.madrassa?.state, options.madrassa?.pincode]
        .filter(Boolean)
        .join(", "),
    ].filter(Boolean);
    const contactParts = [
      options.madrassa?.code ? `Inst. Code: ${options.madrassa.code}` : "",
      options.madrassa?.board ? `Board: ${options.madrassa.board}` : "",
      options.madrassa?.contactNumber ? `Phone: ${options.madrassa.contactNumber}` : "",
      options.madrassa?.email ? `Email: ${options.madrassa.email}` : "",
    ].filter(Boolean);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...INK_SECONDARY);

    if (addressParts.length > 0) {
      const addrLines = doc.splitTextToSize(sanitizePdfText(addressParts.join(", ")), contentWidth);
      doc.text(addrLines, pageWidth / 2, cursorY, { align: "center" });
      cursorY += addrLines.length * 3.8;
    }

    if (contactParts.length > 0) {
      const contactLines = doc.splitTextToSize(sanitizePdfText(contactParts.join("  |  ")), contentWidth);
      doc.text(contactLines, pageWidth / 2, cursorY, { align: "center" });
      cursorY += contactLines.length * 3.8;
    }

    cursorY += 1.5;
    doc.setDrawColor(...BORDER_STRONG);
    doc.setLineWidth(0.45);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 6;

    // 2. Report Title & Reporting Period Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...INK_PRIMARY);
    doc.text(sanitizePdfText(options.title).toUpperCase(), marginX, cursorY);

    if (options.reportingPeriod) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...INK_SECONDARY);
      doc.text(sanitizePdfText(`Period: ${options.reportingPeriod}`), pageWidth - marginX, cursorY, {
        align: "right",
      });
    }
    cursorY += 4.5;

    if (options.subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...INK_MUTED);
      doc.text(sanitizePdfText(options.subtitle), marginX, cursorY);
      cursorY += 4.5;
    }

    // 3. Report Metadata / Filters Box
    const metaItems: PdfMetadataItem[] = [
      ...(options.academicYearName
        ? [{ label: "Academic Year", value: sanitizePdfText(options.academicYearName) }]
        : []),
      ...(options.metadata || []).map((m) => ({
        label: sanitizePdfText(m.label),
        value: sanitizePdfText(m.value),
      })),
      { label: "Total Records", value: String(options.rows.length) },
    ];

    if (metaItems.length > 0) {
      const colsPerRow = resolvedOrientation === "landscape" ? 3 : 2;
      const cellW = contentWidth / colsPerRow;
      const rowCount = Math.ceil(metaItems.length / colsPerRow);
      const rowHeight = 5.4;
      const boxHeight = rowCount * rowHeight + 3.5;

      doc.setFillColor(...BG_BOX);
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 1, 1, "FD");

      metaItems.forEach((item, idx) => {
        const colIdx = idx % colsPerRow;
        const rowIdx = Math.floor(idx / colsPerRow);
        const cellX = marginX + colIdx * cellW + 3;
        const cellY = cursorY + 4.8 + rowIdx * rowHeight;

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        doc.setTextColor(...INK_SECONDARY);
        const labelText = `${item.label}: `;
        doc.text(labelText, cellX, cellY);

        const labelWidth = doc.getTextWidth(labelText);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(...INK_PRIMARY);
        const maxValWidth = Math.max(12, cellW - labelWidth - 5);
        const truncated = doc.splitTextToSize(item.value, maxValWidth)[0] || "-";
        doc.text(truncated, cellX + labelWidth, cellY);
      });

      cursorY += boxHeight + 4;
    }

    // 4. Optional Summary KPI Strip
    if (options.summary && options.summary.length > 0) {
      const gap = 3;
      const cardCount = options.summary.length;
      const cardW = (contentWidth - gap * (cardCount - 1)) / cardCount;
      const cardH = 12.5;

      options.summary.forEach((item, idx) => {
        const x = marginX + idx * (cardW + gap);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.25);
        doc.roundedRect(x, cursorY, cardW, cardH, 1, 1, "FD");

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(...INK_MUTED);
        doc.text(sanitizePdfText(item.label).toUpperCase(), x + 3, cursorY + 4.3);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.8);
        doc.setTextColor(...INK_PRIMARY);
        doc.text(sanitizePdfText(item.value), x + 3, cursorY + 9.8);
      });

      cursorY += cardH + 4;
    }

    // 5. Optional Concise Note / Legend
    if (options.note) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(...INK_MUTED);
      const noteLines = doc.splitTextToSize(sanitizePdfText(options.note), contentWidth);
      doc.text(noteLines, marginX, cursorY + 2);
      cursorY += noteLines.length * 3.6 + 2.5;
    }

    // 6. Data Table
    const headers = [options.columns.map((c) => sanitizePdfText(c.header))];
    const columnStyles: Record<number, Partial<Styles>> = {};
    options.columns.forEach((col, index) => {
      columnStyles[index] = {
        ...(col.align ? { halign: col.align } : {}),
        ...(col.cellWidth ? { cellWidth: col.cellWidth } : {}),
      };
    });

    autoTable(doc, {
      head: headers,
      body: options.rows,
      ...(options.footerSummaryRow ? { foot: [options.footerSummaryRow] } : {}),
      startY: cursorY,
      margin: { top: 18, right: marginX, bottom: 16, left: marginX },
      theme: "grid",
      showHead: "everyPage",
      showFoot: "lastPage",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica",
        fontSize: options.dense ? 6.4 : 8.5,
        textColor: [39, 39, 42],
        lineColor: BORDER_LIGHT,
        lineWidth: 0.18,
        cellPadding: options.dense
          ? { top: 1.4, right: 0.5, bottom: 1.4, left: 0.5 }
          : { top: 2.2, right: 2.5, bottom: 2.2, left: 2.5 },
        valign: "middle",
        overflow: "linebreak",
      },
      headStyles: {
        fillColor: BG_SUBTLE,
        textColor: INK_PRIMARY,
        fontStyle: "bold",
        fontSize: options.dense ? 6.4 : 8.5,
        lineColor: BORDER_STRONG,
        lineWidth: 0.25,
      },
      footStyles: {
        fillColor: BG_SUBTLE,
        textColor: INK_PRIMARY,
        fontStyle: "bold",
        fontSize: options.dense ? 6.6 : 8.5,
        lineColor: BORDER_STRONG,
        lineWidth: 0.25,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 251],
      },
      columnStyles,
    });

    // 7. Running Header (Pages 2+) & Footer + Page Numbers (All Pages)
    const totalPages = doc.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber++) {
      doc.setPage(pageNumber);

      if (pageNumber > 1) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...INK_SECONDARY);
        doc.text(madrassaName, marginX, 10);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(...INK_MUTED);
        const rightHeader = options.reportingPeriod
          ? `${sanitizePdfText(options.title)} (${sanitizePdfText(options.reportingPeriod)})`
          : sanitizePdfText(options.title);
        doc.text(rightHeader, pageWidth - marginX, 10, { align: "right" });

        doc.setDrawColor(...BORDER_LIGHT);
        doc.setLineWidth(0.25);
        doc.line(marginX, 13, pageWidth - marginX, 13);
      }

      // Footer line & text
      doc.setDrawColor(...BORDER_LIGHT);
      doc.setLineWidth(0.25);
      doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...INK_MUTED);
      const footerLeft = options.generatedBy
        ? `Generated: ${generatedAt}  |  By: ${sanitizePdfText(options.generatedBy)}`
        : `Generated: ${generatedAt}`;
      doc.text(footerLeft, marginX, pageHeight - 7.5);

      doc.text("Official Madrassa Record", pageWidth / 2, pageHeight - 7.5, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setTextColor(...INK_SECONDARY);
      doc.text(`Page ${pageNumber} of ${totalPages}`, pageWidth - marginX, pageHeight - 7.5, {
        align: "right",
      });
    }

    const safeFilename = buildPdfFilename(options.filename);
    doc.save(safeFilename);
    return safeFilename;
  },

  /**
   * Export tabular report data to a formatted A4 PDF file.
   */
  async exportToPdf<TRow extends object>(
    data: TRow[],
    columns: PdfColumn<TRow>[],
    title: string,
    filename: string,
    extra?: ExportToPdfExtraOptions
  ): Promise<string> {
    if (!data || data.length === 0) {
      throw new Error("No data available to export.");
    }

    const rows = data.map((item) => {
      const record = item as Record<string, unknown>;
      return columns.map((col) =>
        col.formatValue ? sanitizePdfText(col.formatValue(item)) : formatReportValue(record[col.dataKey])
      );
    });

    return this.generateStructuredPdf({
      title,
      filename,
      columns: columns as PdfColumn[],
      rows,
      subtitle: extra?.subtitle,
      madrassa: extra?.madrassa,
      academicYearName: extra?.academicYearName,
      reportingPeriod: extra?.reportingPeriod,
      generatedBy: extra?.generatedBy,
      metadata: extra?.metadata,
      summary: extra?.summary,
      note: extra?.note,
      orientation: extra?.orientation ?? "auto",
      dense: extra?.dense,
      footerSummaryRow: extra?.footerSummaryRow,
    });
  },

  /**
   * Export a single fee payment receipt to PDF.
   */
  async generateReceiptPdf(
    payment: Record<string, unknown> & { createdAt?: { toMillis?: () => number } },
    student: Record<string, unknown> | null | undefined,
    madrassaName: string = "Madrassa"
  ) {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    const doc = new jsPDF() as JsPDFInstance & { lastAutoTable?: { finalY?: number } };

    doc.setFontSize(22);
    doc.setTextColor(13, 148, 136);
    doc.text(sanitizePdfText(madrassaName), 105, 20, { align: "center" });

    doc.setFontSize(14);
    doc.setTextColor(100);
    doc.text("Payment Receipt", 105, 30, { align: "center" });

    doc.setDrawColor(200);
    doc.line(20, 35, 190, 35);

    doc.setFontSize(11);
    doc.setTextColor(0);
    doc.text(`Receipt No: ${String(payment.receiptNo || payment.paymentNo || payment.id || "-")}`, 20, 45);

    const dateStr = payment.createdAt?.toMillis
      ? new Date(payment.createdAt.toMillis()).toLocaleDateString()
      : new Date().toLocaleDateString();
    doc.text(`Date: ${dateStr}`, 140, 45);

    doc.text(`Student Name: ${sanitizePdfText(student?.name || "Unknown")}`, 20, 55);
    doc.text(`Admission No: ${sanitizePdfText(student?.admissionNo || "N/A")}`, 140, 55);
    doc.text(`Class: ${sanitizePdfText(student?.className || student?.classId || "N/A")}`, 20, 62);

    const tableData = [
      [sanitizePdfText(payment.feeName || payment.feeCategoryId || "Fee Payment"), `Rs. ${String(payment.amount ?? 0)}`],
    ];

    autoTable(doc, {
      startY: 75,
      head: [["Fee Description", "Amount Paid"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [13, 148, 136], textColor: 255 },
      styles: { fontSize: 11, cellPadding: 5 },
    });

    const finalY = doc.lastAutoTable?.finalY || 100;

    doc.setFontSize(11);
    doc.text(`Payment Method: ${sanitizePdfText(payment.paymentMethod || "N/A")}`, 20, finalY + 15);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Thank you for the payment.", 105, finalY + 35, { align: "center" });
    doc.text("This is a computer-generated receipt.", 105, finalY + 42, { align: "center" });

    doc.save(`Receipt-${String(payment.paymentNo || payment.id || "receipt")}.pdf`);
  },
};
