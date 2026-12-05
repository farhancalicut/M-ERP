"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import {
  exportService,
  ExportToPdfExtraOptions,
  PdfColumn,
  formatReportValue,
} from "../services/exportService";

interface ExportButtonsProps<TRow extends object = Record<string, unknown>> {
  data: TRow[];
  columns: PdfColumn<TRow>[];
  filename: string;
  title: string;
  pdfOptions?: ExportToPdfExtraOptions | undefined;
}

export function ExportButtons<TRow extends object = Record<string, unknown>>({
  data,
  columns,
  filename,
  title,
  pdfOptions,
}: ExportButtonsProps<TRow>) {
  const { madrassa, currentAcademicYear, userData } = useAuthStore();
  const [loadingExcel, setLoadingExcel] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const handleExportExcel = async () => {
    try {
      setLoadingExcel(true);
      const exportData = data.map((item) => {
        const record = item as Record<string, unknown>;
        const row: Record<string, unknown> = {};
        columns.forEach((col) => {
          row[col.header] = col.formatValue
            ? col.formatValue(item)
            : formatReportValue(record[col.dataKey]);
        });
        return row;
      });
      await exportService.exportToExcel(exportData, filename);
      toast.success("Excel report downloaded");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to export Excel report");
    } finally {
      setLoadingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setLoadingPdf(true);
      const savedFilename = await exportService.exportToPdf(data, columns, title, filename, {
        ...pdfOptions,
        madrassa: pdfOptions?.madrassa ?? madrassa ?? undefined,
        academicYearName: pdfOptions?.academicYearName ?? currentAcademicYear?.name,
        generatedBy: pdfOptions?.generatedBy ?? userData?.displayName,
      });
      toast.success(`Downloaded ${savedFilename}`);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to generate PDF report");
    } finally {
      setLoadingPdf(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={handleExportExcel}
        disabled={loadingExcel || data.length === 0}
      >
        {loadingExcel ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="mr-2 h-4 w-4" />
        )}
        Excel
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={handleExportPdf}
        disabled={loadingPdf || data.length === 0}
      >
        {loadingPdf ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Generating PDF...
          </>
        ) : (
          <>
            <FileText className="mr-2 h-4 w-4" />
            Download PDF
          </>
        )}
      </Button>
    </div>
  );
}
