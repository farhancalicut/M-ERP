"use client";

import * as React from "react";
import { Table } from "@tanstack/react-table";
import { X, Download, Printer, FileText, Loader2 } from "lucide-react";
// exportUtils is NOT imported statically here — it's loaded dynamically
// only when the user clicks "Export", so xlsx never enters the initial bundle.
import { Button } from "../ui/button";
import { Input } from "../ui/input";

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  searchKey?: string | undefined;
  searchPlaceholder?: string | undefined;
  exportFilename?: string | undefined;
  exportData?: any[] | undefined;
  onDownloadPdf?: ((filteredRows: TData[]) => Promise<void> | void) | undefined;
  hidePrint?: boolean | undefined;
}

export function DataTableToolbar<TData>({
  table,
  searchKey,
  searchPlaceholder = "Search...",
  exportFilename,
  exportData,
  onDownloadPdf,
  hidePrint = false,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0;
  const [downloadingPdf, setDownloadingPdf] = React.useState(false);

  const handleDownloadPdf = async () => {
    if (!onDownloadPdf || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      const filteredRows = table.getFilteredRowModel().rows.map((row) => row.original);
      await onDownloadPdf(filteredRows);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
      <div className="flex flex-1 items-center space-x-2">
        {searchKey && (
          <Input
            placeholder={searchPlaceholder}
            value={(table.getColumn(searchKey)?.getFilterValue() as string) ?? ""}
            onChange={(event) =>
              table.getColumn(searchKey)?.setFilterValue(event.target.value)
            }
            className="h-8 w-full sm:w-[200px] lg:w-[250px]"
          />
        )}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3"
          >
            Reset
            <X className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {exportFilename && (
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-8 print:hidden"
              onClick={async () => {
                const dataToExport =
                  exportData && exportData.length > 0
                    ? exportData
                    : table.getFilteredRowModel().rows.map((row) => row.original);
                // Load exportUtils dynamically — only downloads xlsx when user clicks Export
                const { exportUtils } = await import("@/lib/exportUtils");
                exportUtils.exportToCSV(dataToExport, exportFilename!);
              }}
            >
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>

            {onDownloadPdf ? (
              <Button
                variant="outline"
                size="sm"
                className="h-8 print:hidden"
                disabled={downloadingPdf || table.getFilteredRowModel().rows.length === 0}
                onClick={handleDownloadPdf}
              >
                {downloadingPdf ? (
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
            ) : (
              !hidePrint && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 print:hidden"
                  onClick={() => window.print()}
                >
                  <Printer className="mr-2 h-4 w-4" />
                  Print
                </Button>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
