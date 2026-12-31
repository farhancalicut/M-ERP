"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { Student } from "../types";
import { Class } from "@/types/schema";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Edit, Eye, Trash, Download, FileText, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import {
  MobileViewToggle,
  useMobileViewPreference,
} from "@/components/shared/MobileViewToggle";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import { exportService, formatReportValue, PdfColumn } from "@/features/reports/services/exportService";
import { isValidRollNumber } from "../utils/rollNumberUtils";

export const getStudentColumns = (classMap: Record<string, string> = {}, onDelete?: (id: string) => void): ColumnDef<Student>[] => [
  {
    accessorKey: "photoUrl",
    header: "Photo",
    cell: ({ row }) => (
      <Avatar className="h-9 w-9 border border-border">
        <AvatarImage src={row.original.photoUrl} alt={row.original.name} />
        <AvatarFallback className="text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
          {row.original.name.substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
    ),
  },
  {
    accessorKey: "rollNumber",
    header: "Roll No",
    cell: ({ row }) =>
      isValidRollNumber(row.original.rollNumber) ? (
        <Badge className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0">
          #{row.original.rollNumber}
        </Badge>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "admissionNo",
    header: "Adm No",
    cell: ({ row }) => <span className="font-mono text-xs font-semibold text-muted-foreground">{row.original.admissionNo || "—"}</span>
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-bold text-foreground text-sm">{row.original.name}</span>
        {row.original.profileCompleted === false && (
          <Badge variant="outline" className="text-[10px] font-medium text-amber-700 border-amber-300 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/30">
            Profile Pending
          </Badge>
        )}
      </div>
    )
  },
  {
    accessorKey: "classId",
    header: "Class",
    cell: ({ row }) => {
      const id = row.original.classId;
      return <Badge variant="outline" className="font-medium text-xs rounded-xl border-border">{classMap[id] || id}</Badge>;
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
            isActive 
              ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' 
              : 'bg-muted text-muted-foreground'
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
      const student = row.original;
      return (
        <div className="flex items-center gap-1.5 justify-end">
          <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs font-semibold rounded-xl border-border hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270] hidden sm:inline-flex">
            <Link href={`/students/${student.studentId}`}>
              <Eye className="w-3.5 h-3.5 mr-1" /> View
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem asChild className="sm:hidden">
                <Link href={`/students/${student.studentId}`}>
                  <Eye className="mr-2 h-4 w-4" /> View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/students/${student.studentId}/edit`}>
                  <Edit className="mr-2 h-4 w-4" /> Edit
                </Link>
              </DropdownMenuItem>
              {onDelete && (
                <DropdownMenuItem 
                  className="text-destructive focus:text-destructive cursor-pointer"
                  onClick={() => onDelete(student.studentId)}
                >
                  <Trash className="mr-2 h-4 w-4" /> Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    }
  }
];

export function StudentTable({ data, classes = [], onDelete }: { data: Student[], classes?: Class[], onDelete?: (id: string) => void }) {
  const { madrassa, currentAcademicYear, userData } = useAuthStore();
  const [mobilePdfLoading, setMobilePdfLoading] = useState(false);
  const [mobileView, setMobileView] = useMobileViewPreference("students_mobile_view");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  const classMap = useMemo(() => {
    return classes.reduce((acc, c) => ({ ...acc, [c.id!]: c.name }), {} as Record<string, string>);
  }, [classes]);
  
  const columns = useMemo(() => getStudentColumns(classMap, onDelete), [classMap, onDelete]);

  const exportData = useMemo(() => {
    return data.map(s => ({
      'Roll No': isValidRollNumber(s.rollNumber) ? s.rollNumber : '',
      'Register Number': s.admissionNo || '',
      'Name': s.name || '',
      'Gender': s.gender || '',
      'Date of Birth': formatReportValue(s.dob),
      'Class': s.classId ? (classMap[s.classId] || s.classId) : '',
      'Status': s.status || 'ACTIVE'
    }));
  }, [data, classMap]);

  const handleDownloadPdf = async (rows: Student[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No student records available to download.");
      return;
    }
    try {
      const pdfColumns: PdfColumn<Student>[] = [
        { header: "Roll No", dataKey: "rollNumber", align: "center", cellWidth: 16, formatValue: (s) => (isValidRollNumber(s.rollNumber) ? String(s.rollNumber) : "-") },
        { header: "Adm No", dataKey: "admissionNo", formatValue: (s) => s.admissionNo || "-" },
        { header: "Student Name", dataKey: "name", formatValue: (s) => s.name || "-" },
        { header: "Gender", dataKey: "gender", formatValue: (s) => s.gender || "-" },
        { header: "Date of Birth", dataKey: "dob", formatValue: (s) => formatReportValue(s.dob) },
        { header: "Class", dataKey: "classId", formatValue: (s) => (s.classId ? classMap[s.classId] || s.classId : "-") },
        { header: "Status", dataKey: "status", align: "center", formatValue: (s) => s.status || "ACTIVE" },
      ];
      const saved = await exportService.exportToPdf(rows, pdfColumns, "Students Directory", "Students_Directory", {
        subtitle: "Registered student roster",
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
    await exportUtils.exportToCSV(exportData, "Students_Report");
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
      {/* Mobile Toolbar + Cards/List */}
      {data.length > 0 && (
        <div className="flex sm:hidden items-center justify-between gap-2 mb-3">
          <span className="text-xs font-medium text-muted-foreground">
            {data.length} student{data.length === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <MobileViewToggle value={mobileView} onChange={setMobileView} />
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              onClick={handleMobileCsv}
              title="Export CSV"
              aria-label="Export CSV"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg"
              disabled={mobilePdfLoading}
              onClick={handleMobilePdf}
              title="Download PDF"
              aria-label="Download PDF"
            >
              {mobilePdfLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      )}
      {/* Mobile Student View (visible on smaller screens) */}
      <div className="sm:hidden mb-4">
        {data.length === 0 ? (
          <div className="py-12 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
            <p className="font-bold text-base text-foreground">No students found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria.</p>
          </div>
        ) : mobileView === "list" ? (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            {data.map((student) => {
              const isActive = student.status === "ACTIVE";
              const isExpanded = !!expandedIds[student.studentId];
              const clsLabel = student.classId ? (classMap[student.classId] || student.classId) : "Unassigned";

              return (
                <div key={student.studentId} className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(student.studentId)}
                    className="w-full flex items-center gap-2.5 text-left"
                  >
                    <Avatar className="h-8 w-8 border border-border shrink-0">
                      <AvatarImage src={student.photoUrl} alt={student.name} />
                      <AvatarFallback className="text-[11px] font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
                        {student.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-foreground truncate">
                          {student.name}
                        </span>
                        {!isActive && (
                          <Badge className="text-[9px] border-0 px-1.5 py-0 bg-muted text-muted-foreground shrink-0">
                            {student.status}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5 truncate">
                        {isValidRollNumber(student.rollNumber) && (
                          <span className="font-mono font-semibold text-[#5A7224] dark:text-[#ABC270]">
                            #{student.rollNumber}
                          </span>
                        )}
                        <span className="font-medium text-foreground/80">{clsLabel}</span>
                        {student.admissionNo && (
                          <span className="font-mono truncate">• {student.admissionNo}</span>
                        )}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 pt-2.5 border-t border-border/60 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Status:</span>
                        <Badge
                          className={`text-[10px] font-semibold border-0 ${
                            isActive
                              ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {student.status || "ACTIVE"}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <Button variant="outline" size="sm" asChild className="h-7 px-2.5 text-xs font-semibold rounded-lg">
                          <Link href={`/students/${student.studentId}`}>
                            <Eye className="w-3 h-3 mr-1" /> View
                          </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild className="h-7 px-2.5 text-xs font-semibold rounded-lg">
                          <Link href={`/students/${student.studentId}/edit`}>
                            <Edit className="w-3 h-3 mr-1" /> Edit
                          </Link>
                        </Button>
                        {onDelete && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onDelete(student.studentId)}
                            className="h-7 px-2 rounded-lg text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                            title="Delete Student"
                          >
                            <Trash className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {data.map((student) => {
            const isActive = student.status === "ACTIVE";
            return (
              <div key={student.studentId} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-11 w-11 border border-border">
                      <AvatarImage src={student.photoUrl} alt={student.name} />
                      <AvatarFallback className="text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
                        {student.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h4 className="font-bold text-base text-foreground leading-snug">{student.name}</h4>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {isValidRollNumber(student.rollNumber) && (
                          <span className="font-mono text-[11px] font-bold px-1.5 py-0 rounded bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]">
                            Roll #{student.rollNumber}
                          </span>
                        )}
                        <p className="font-mono text-xs text-muted-foreground">{student.admissionNo || "—"}</p>
                      </div>
                    </div>
                  </div>
                  <Badge 
                    className={`text-[11px] font-semibold border-0 ${
                      isActive 
                        ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' 
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {student.status || "ACTIVE"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground font-medium">Class:</span>
                    <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border">
                      {student.classId ? (classMap[student.classId] || student.classId) : "Unassigned"}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" asChild className="h-9 px-3 text-xs font-bold rounded-xl border-border hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]">
                      <Link href={`/students/${student.studentId}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" /> View Profile
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" asChild className="h-9 w-9 p-0 rounded-xl hover:bg-muted">
                      <Link href={`/students/${student.studentId}/edit`}>
                        <Edit className="w-4 h-4 text-muted-foreground" />
                      </Link>
                    </Button>
                    {onDelete && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(student.studentId)}
                        className="h-9 w-9 p-0 rounded-xl text-destructive hover:text-destructive hover:bg-destructive/10"
                        title="Delete Student"
                      >
                        <Trash className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* Desktop DataTable (hidden on mobile) */}
      <div className="hidden sm:block">
        <DataTable 
          columns={columns} 
          data={data}
          exportFilename="Students_Report"
          exportData={exportData}
          onDownloadPdf={handleDownloadPdf}
        />
      </div>
    </div>
  );
}
