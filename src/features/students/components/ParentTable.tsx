"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Parent, Student } from "../types";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Edit, Trash, Phone, User, Download, FileText, Loader2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";

export const getParentColumns = (studentMap: Record<string, Student> = {}, onDelete?: (id: string) => void): ColumnDef<Parent>[] => [
  {
    accessorKey: "fatherName",
    header: "Father's Name",
    cell: ({ row }) => <span className="font-bold text-foreground text-sm">{row.original.fatherName || 'N/A'}</span>
  },
  {
    accessorKey: "motherName",
    header: "Mother's Name",
    cell: ({ row }) => <span className="text-muted-foreground text-sm font-medium">{row.original.motherName || 'N/A'}</span>
  },
  {
    accessorKey: "mobile",
    header: "Mobile",
    cell: ({ row }) => <span className="font-mono text-xs font-semibold text-foreground">{row.original.mobile || '—'}</span>
  },
  {
    id: "children",
    header: "Children",
    cell: ({ row }) => {
      const studentIds = row.original.studentIds || [];
      return (
        <div className="flex flex-wrap gap-1.5">
          {studentIds.map(id => {
            const studentName = studentMap[id]?.name || "Student";
            return (
              <Badge key={id} className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-2 py-0.5 rounded-lg">
                {studentName}
              </Badge>
            );
          })}
        </div>
      );
    }
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      const isActive = status === 'ACTIVE';
      return (
        <Badge 
          className={`text-xs font-semibold border-0 ${
            isActive ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' : 'bg-muted text-muted-foreground'
          }`}
        >
          {status}
        </Badge>
      );
    }
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const parent = row.original;
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0 rounded-xl hover:bg-muted">
              <span className="sr-only">Open menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl border-border bg-card">
            <DropdownMenuItem asChild>
              <Link href={`/parents/${parent.parentId}/edit`} className="cursor-pointer">
                <Edit className="mr-2 h-4 w-4" /> Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem 
              className="text-destructive focus:text-destructive cursor-pointer"
              onClick={() => onDelete && onDelete(parent.parentId)}
            >
              <Trash className="mr-2 h-4 w-4" /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
  }
];

export function ParentTable({ data, students = [], onDelete }: { data: Parent[], students?: Student[], onDelete?: (id: string) => void }) {
  const { madrassa, currentAcademicYear, userData } = useAuthStore();
  const [mobilePdfLoading, setMobilePdfLoading] = useState(false);

  const studentMap = useMemo(() => {
    return students.reduce((acc, s) => ({ ...acc, [s.studentId]: s }), {} as Record<string, Student>);
  }, [students]);
  
  const columns = useMemo(() => getParentColumns(studentMap, onDelete), [studentMap, onDelete]);

  const exportData = useMemo(() => {
    return data.map((p) => ({
      "Father's Name": p.fatherName || "-",
      "Mother's Name": p.motherName || "-",
      "Mobile": p.mobile || "-",
      "Children": (p.studentIds || []).map((id) => studentMap[id]?.name || id).join(", ") || "-",
      "Status": p.status || "ACTIVE",
    }));
  }, [data, studentMap]);

  const handleDownloadPdf = async (rows: Parent[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No parent records available to download.");
      return;
    }
    try {
      const pdfColumns: PdfColumn<Parent>[] = [
        { header: "Father's Name", dataKey: "fatherName", formatValue: (p) => p.fatherName || "-" },
        { header: "Mother's Name", dataKey: "motherName", formatValue: (p) => p.motherName || "-" },
        { header: "Mobile", dataKey: "mobile", formatValue: (p) => p.mobile || "-" },
        {
          header: "Children",
          dataKey: "studentIds",
          formatValue: (p) =>
            (p.studentIds || []).map((id) => studentMap[id]?.name || id).join(", ") || "-",
        },
        { header: "Status", dataKey: "status", align: "center", formatValue: (p) => p.status || "ACTIVE" },
      ];
      const saved = await exportService.exportToPdf(rows, pdfColumns, "Parents & Guardians Directory", "Parents_Directory", {
        subtitle: "Registered parent & guardian records",
        madrassa: madrassa || undefined,
        academicYearName: currentAcademicYear?.name,
        generatedBy: userData?.displayName,
      });
      toast.success(`Downloaded ${saved}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate PDF");
    }
  };

  const handleMobileCsv = async () => {
    if (exportData.length === 0) return;
    const { exportUtils } = await import("@/lib/exportUtils");
    await exportUtils.exportToCSV(exportData, "Parents_Directory");
  };

  const handleMobilePdf = async () => {
    try {
      setMobilePdfLoading(true);
      await handleDownloadPdf(data);
    } finally {
      setMobilePdfLoading(false);
    }
  };

  return (
    <div>
      {data.length > 0 && (
        <div className="flex sm:hidden justify-end gap-2 mb-3">
          <Button variant="outline" size="sm" className="h-8 text-xs" onClick={handleMobileCsv}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            disabled={mobilePdfLoading}
            onClick={handleMobilePdf}
          >
            {mobilePdfLoading ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="mr-1.5 h-3.5 w-3.5" />
            )}
            Download PDF
          </Button>
        </div>
      )}
      {/* Mobile Parent Cards (hidden on desktop) */}
      <div className="grid grid-cols-1 gap-3 sm:hidden mb-4">
        {data.length === 0 ? (
          <div className="py-12 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
            <p className="font-bold text-base text-foreground">No parents found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria.</p>
          </div>
        ) : (
          data.map((parent) => {
            const studentIds = parent.studentIds || [];
            const isActive = parent.status === "ACTIVE";

            return (
              <div key={parent.parentId} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#ABC270]/20 flex items-center justify-center text-[#473C33] dark:text-[#ABC270] font-bold text-sm shrink-0">
                      {parent.fatherName ? parent.fatherName.substring(0, 2).toUpperCase() : <User className="h-5 w-5" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-base text-foreground leading-snug">{parent.fatherName || "Guardian"}</h4>
                      {parent.motherName && (
                        <p className="text-xs text-muted-foreground font-medium mt-0.5">Mother: {parent.motherName}</p>
                      )}
                    </div>
                  </div>

                  <Badge 
                    className={`text-[11px] font-semibold border-0 ${
                      isActive ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {parent.status || "ACTIVE"}
                  </Badge>
                </div>

                {parent.mobile && (
                  <div className="flex items-center gap-2 text-xs font-mono font-medium text-foreground bg-muted/30 px-3 py-1.5 rounded-xl border border-border/60">
                    <Phone className="h-3.5 w-3.5 text-[#ABC270]" />
                    <span>{parent.mobile}</span>
                  </div>
                )}

                <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-muted-foreground font-medium">Children:</span>
                    {studentIds.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      studentIds.map(id => (
                        <Badge key={id} className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-[11px] font-semibold px-2 py-0.5 rounded-lg">
                          {studentMap[id]?.name || "Student"}
                        </Badge>
                      ))
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs font-semibold rounded-xl border-border hover:bg-muted">
                      <Link href={`/parents/${parent.parentId}/edit`}>
                        <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop DataTable (hidden on mobile) */}
      <div className="hidden sm:block">
        <DataTable 
          columns={columns} 
          data={data}
          exportFilename="Parents_Directory"
          exportData={exportData}
          onDownloadPdf={handleDownloadPdf}
        />
      </div>
    </div>
  );
}
