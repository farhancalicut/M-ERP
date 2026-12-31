"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Parent, Student } from "../types";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  MoreHorizontal,
  Edit,
  Trash,
  Phone,
  User,
  Download,
  FileText,
  Loader2,
  Copy,
  Check,
  KeyRound,
  MessageCircle,
  MapPin,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  MobileViewToggle,
  useMobileViewPreference,
} from "@/components/shared/MobileViewToggle";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";
import {
  ParentCredentialSummary,
  parentService,
} from "@/features/students/services/parentService";
import {
  buildLoginCredentialsMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";

interface GetParentColumnsOptions {
  studentMap: Record<string, Student>;
  classMap: Record<string, string>;
  credMap: Record<string, ParentCredentialSummary>;
  madrassaName?: string | undefined;
  revealedTempPasswords: Record<string, string>;
  copiedKey: string | null;
  busyRowId: string | null;
  onCopy: (key: string, text: string, label?: string) => void;
  onGenerateTempPassword: (parentId: string, cred: ParentCredentialSummary) => void;
  onDelete?: ((id: string) => void) | undefined;
}

function formatStudentWithClass(
  student: Student,
  classMap: Record<string, string>
): string {
  const name = student.name || student.studentId || "Student";
  const clsName =
    student.className || (student.classId ? classMap[student.classId] : undefined);
  return clsName ? `${name} (${clsName})` : name;
}

function getActiveParentStudents(
  parent: Parent,
  studentMap: Record<string, Student>
): Student[] {
  const seen = new Set<string>();
  const active: Student[] = [];
  for (const id of parent.studentIds || []) {
    if (seen.has(id)) continue;
    seen.add(id);
    const s = studentMap[id];
    if (s && s.status !== "DELETED") {
      active.push(s);
    }
  }
  return active;
}

export const getParentColumns = ({
  studentMap,
  classMap,
  credMap,
  madrassaName,
  revealedTempPasswords,
  copiedKey,
  busyRowId,
  onCopy,
  onGenerateTempPassword,
  onDelete,
}: GetParentColumnsOptions): ColumnDef<Parent>[] => [
  {
    accessorKey: "fatherName",
    header: "Father's Name",
    cell: ({ row }) => {
      const p = row.original;
      const cred = credMap[p.parentId];
      return (
        <div className="space-y-0.5">
          <span className="font-bold text-foreground text-sm block">
            {p.fatherName || "N/A"}
          </span>
          <div className="flex flex-wrap gap-1">
            {cred?.isPending && (
              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] px-1.5 py-0">
                Pending Login
              </Badge>
            )}
            {p.status && p.status !== "ACTIVE" && (
              <Badge className="bg-muted text-muted-foreground border-0 text-[10px] px-1.5 py-0">
                {p.status}
              </Badge>
            )}
          </div>
        </div>
      );
    },
  },
  {
    id: "loginId",
    header: "Login ID / Email",
    cell: ({ row }) => {
      const p = row.original;
      const cred = credMap[p.parentId];
      const loginId = cred?.loginId || p.email || "";
      if (!loginId) {
        return <span className="text-xs text-muted-foreground">Not linked</span>;
      }
      return (
        <div className="flex items-center gap-1.5 max-w-[220px]">
          <span className="font-mono text-xs bg-muted/60 border border-border/60 rounded-md px-2 py-1 truncate">
            {loginId}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => onCopy(`email-${p.parentId}`, loginId, "Login ID")}
            title="Copy Login ID"
          >
            {copiedKey === `email-${p.parentId}` ? (
              <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      );
    },
  },
  {
    id: "passwordAccess",
    header: "Password / Access",
    cell: ({ row }) => {
      const p = row.original;
      const cred = credMap[p.parentId];
      if (!cred) {
        return <span className="text-xs text-muted-foreground">-</span>;
      }

      const isBusy = busyRowId === p.parentId;
      const tempPass = revealedTempPasswords[p.parentId];

      if (cred.isPending) {
        if (tempPass) {
          return (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/40 rounded-md px-2 py-1">
                {tempPass}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={() =>
                  onCopy(
                    `creds-${p.parentId}`,
                    `Login ID: ${cred.loginId}\nTemp Password: ${tempPass}`,
                    "Login & Password"
                  )
                }
                title="Copy Login ID & Temp Password"
              >
                {copiedKey === `creds-${p.parentId}` ? (
                  <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
              {formatWhatsAppPhone(p.mobile) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0 text-[#25D366] hover:text-[#20BD5A] hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                  onClick={() => {
                    const childNames = getActiveParentStudents(p, studentMap)
                      .map((s) => s.name)
                      .filter(Boolean)
                      .join(", ");
                    const msg = buildLoginCredentialsMessage({
                      ...(madrassaName ? { madrassaName } : {}),
                      recipientName: p.fatherName || p.motherName,
                      ...(childNames ? { studentNames: childNames } : {}),
                      loginId: cred.loginId,
                      tempPassword: tempPass,
                      roleLabel: "Parent",
                    });
                    openWhatsAppChat(p.mobile, msg);
                  }}
                  title="Send Login via WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          );
        }

        return (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => onGenerateTempPassword(p.parentId, cred)}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold"
            title="Generate & display a new temporary password for first login"
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <KeyRound className="h-3.5 w-3.5 mr-1 text-amber-600" />
            )}
            New Temp Pass
          </Button>
        );
      }

      return (
        <Badge className="bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-[11px]">
          Activated
        </Badge>
      );
    },
  },
  {
    accessorKey: "mobile",
    header: "Mobile",
    cell: ({ row }) => (
      <span className="font-mono text-xs font-semibold text-foreground">
        {row.original.mobile || "—"}
      </span>
    ),
  },
  {
    id: "children",
    header: "Children",
    cell: ({ row }) => {
      const activeStudents = getActiveParentStudents(row.original, studentMap);
      if (activeStudents.length === 0) {
        return <span className="text-xs text-muted-foreground">—</span>;
      }
      return (
        <div className="flex flex-wrap gap-1.5">
          {activeStudents.map((student) => {
            const label = formatStudentWithClass(student, classMap);
            return (
              <Badge
                key={student.studentId}
                className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-2 py-0.5 rounded-lg"
              >
                {label}
              </Badge>
            );
          })}
        </div>
      );
    },
  },
  {
    accessorKey: "address",
    header: "Address",
    cell: ({ row }) => {
      const addr = row.original.address?.trim();
      return addr ? (
        <span
          className="text-xs text-foreground/90 line-clamp-2 max-w-[220px] block leading-relaxed"
          title={addr}
        >
          {addr}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      );
    },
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
    },
  },
];

export type ParentSortOption =
  | "STUDENT_ASC"
  | "CLASS_ASC"
  | "NEWEST"
  | "OLDEST"
  | "PENDING_FIRST";

export const PARENT_SORT_OPTIONS: { value: ParentSortOption; label: string }[] = [
  { value: "STUDENT_ASC", label: "Student Name (A-Z)" },
  { value: "CLASS_ASC", label: "Class (Ascending)" },
  { value: "NEWEST", label: "Newest First" },
  { value: "OLDEST", label: "Oldest First" },
  { value: "PENDING_FIRST", label: "Pending Login First" },
];

export function ParentTable({
  data,
  students = [],
  classMap = {},
  credMap = {},
  sortBy,
  onSortChange,
  onDelete,
}: {
  data: Parent[];
  students?: Student[];
  classMap?: Record<string, string>;
  credMap?: Record<string, ParentCredentialSummary>;
  sortBy?: ParentSortOption;
  onSortChange?: (value: ParentSortOption) => void;
  onDelete?: (id: string) => void;
}) {
  const { madrassa, currentAcademicYear, userData } = useAuthStore();
  const [mobilePdfLoading, setMobilePdfLoading] = useState(false);
  const [mobileView, handleMobileViewChange] = useMobileViewPreference("parents_mobile_view");
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});
  const [revealedTempPasswords, setRevealedTempPasswords] = useState<Record<string, string>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const toggleMobileExpand = (parentId: string) => {
    setExpandedMobileIds((prev) => ({ ...prev, [parentId]: !prev[parentId] }));
  };

  const studentMap = useMemo(() => {
    return students.reduce((acc, s) => ({ ...acc, [s.studentId]: s }), {} as Record<string, Student>);
  }, [students]);

  const handleCopy = async (key: string, text: string, label = "Value") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied: ${text}`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleGenerateTempPassword = async (
    parentId: string,
    cred: ParentCredentialSummary
  ) => {
    const actorUid = userData?.uid || userData?.id || "MANAGEMENT";
    setBusyRowId(parentId);
    try {
      const tempPass = await parentService.regeneratePendingParentPassword(
        cred.docId,
        actorUid
      );
      setRevealedTempPasswords((prev) => ({ ...prev, [parentId]: tempPass }));
      toast.success("New temporary password generated. Click Copy to share it.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate password");
    } finally {
      setBusyRowId(null);
    }
  };

  const columns = useMemo(
    () =>
      getParentColumns({
        studentMap,
        classMap,
        credMap,
        madrassaName: madrassa?.name,
        revealedTempPasswords,
        copiedKey,
        busyRowId,
        onCopy: handleCopy,
        onGenerateTempPassword: handleGenerateTempPassword,
        onDelete,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [studentMap, classMap, credMap, madrassa?.name, revealedTempPasswords, copiedKey, busyRowId, onDelete]
  );

  const formatChildrenList = (p: Parent) =>
    getActiveParentStudents(p, studentMap)
      .map((s) => formatStudentWithClass(s, classMap))
      .join(", ") || "-";

  const exportData = useMemo(() => {
    return data.map((p, index) => ({
      "Si No": index + 1,
      "Father Name": p.fatherName || "-",
      "Mother Name": p.motherName || "-",
      "Students (with Class)": formatChildrenList(p),
      "Phone Number": p.mobile || "-",
      Address: p.address || "-",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, studentMap, classMap]);

  const handleDownloadPdf = async (rows: Parent[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No parent records available to download.");
      return;
    }
    try {
      const numberedRows = rows.map((p, index) => ({ ...p, __siNo: index + 1 }));
      const pdfColumns: PdfColumn<Parent & { __siNo: number }>[] = [
        { header: "Si No", dataKey: "__siNo", align: "center", cellWidth: 14, formatValue: (p) => String(p.__siNo) },
        { header: "Father Name", dataKey: "fatherName", formatValue: (p) => p.fatherName || "-" },
        { header: "Mother Name", dataKey: "motherName", formatValue: (p) => p.motherName || "-" },
        {
          header: "Students (with Class)",
          dataKey: "studentIds",
          formatValue: (p) => formatChildrenList(p),
        },
        { header: "Phone Number", dataKey: "mobile", formatValue: (p) => p.mobile || "-" },
        { header: "Address", dataKey: "address", formatValue: (p) => p.address || "-" },
      ];
      const saved = await exportService.exportToPdf(
        numberedRows,
        pdfColumns,
        "Parents & Guardians Directory",
        "Parents_Directory",
        {
          subtitle: "Registered parent & guardian records",
          madrassa: madrassa || undefined,
          academicYearName: currentAcademicYear?.name,
          generatedBy: userData?.displayName,
          orientation: "landscape",
        }
      );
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
        <div className="flex sm:hidden items-center justify-between gap-1.5 mb-3">
          {sortBy && onSortChange ? (
            <Select value={sortBy} onValueChange={(v) => onSortChange(v as ParentSortOption)}>
              <SelectTrigger className="h-8 flex-1 min-w-0 rounded-lg border-border bg-card text-xs px-2.5">
                <div className="flex items-center gap-1.5 truncate">
                  <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <SelectValue placeholder="Sort" />
                </div>
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {PARENT_SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-1.5 shrink-0">
            <MobileViewToggle value={mobileView} onChange={handleMobileViewChange} />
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
      {/* Mobile Parent View (hidden on desktop) */}
      <div className="sm:hidden mb-4">
        {data.length === 0 ? (
          <div className="py-12 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
            <p className="font-bold text-base text-foreground">No parents found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria.</p>
          </div>
        ) : mobileView === "list" ? (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            {data.map((parent) => {
              const activeStudents = getActiveParentStudents(parent, studentMap);
              const isActive = parent.status === "ACTIVE";
              const cred = credMap[parent.parentId];
              const tempPass = revealedTempPasswords[parent.parentId];
              const isBusy = busyRowId === parent.parentId;
              const loginId = cred?.loginId || parent.email || "";
              const isExpanded = !!expandedMobileIds[parent.parentId];

              return (
                <div key={parent.parentId} className="px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleMobileExpand(parent.parentId)}
                      className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                    >
                      <div className="h-8 w-8 rounded-lg bg-[#ABC270]/20 flex items-center justify-center text-[#473C33] dark:text-[#ABC270] font-bold text-xs shrink-0">
                        {parent.fatherName ? (
                          parent.fatherName.substring(0, 2).toUpperCase()
                        ) : (
                          <User className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-sm text-foreground truncate">
                            {parent.fatherName || "Guardian"}
                          </span>
                          <Badge
                            className={`text-[9px] font-semibold border-0 px-1.5 py-0 shrink-0 ${
                              cred?.isPending
                                ? "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                : isActive
                                ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {cred?.isPending ? "Pending" : parent.status || "ACTIVE"}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground mt-0.5 min-w-0">
                          {activeStudents.length > 0 ? (
                            <span className="truncate font-medium text-foreground/80">
                              {activeStudents.map((s) => formatStudentWithClass(s, classMap)).join(", ")}
                            </span>
                          ) : (
                            <span>No students</span>
                          )}
                          {parent.mobile && (
                            <span className="font-mono shrink-0">• {parent.mobile}</span>
                          )}
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-2.5 pt-2.5 border-t border-border/60 space-y-2 text-xs">
                      {parent.motherName && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Mother:</span>
                          <span className="font-medium text-foreground">{parent.motherName}</span>
                        </div>
                      )}
                      {parent.mobile && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">Mobile:</span>
                          <span className="font-mono font-medium text-foreground">{parent.mobile}</span>
                        </div>
                      )}
                      {parent.address?.trim() && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-muted-foreground shrink-0">Address:</span>
                          <span className="text-right text-foreground/90 break-words">
                            {parent.address.trim()}
                          </span>
                        </div>
                      )}
                      {loginId && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground shrink-0">Login ID:</span>
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-mono truncate font-medium">{loginId}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(`ml-email-${parent.parentId}`, loginId, "Login ID")}
                              className="p-1 rounded hover:bg-muted shrink-0"
                            >
                              {copiedKey === `ml-email-${parent.parentId}` ? (
                                <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                      {cred && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground shrink-0">Password:</span>
                          {cred.isPending ? (
                            tempPass ? (
                              <div className="flex items-center gap-1">
                                <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                                  {tempPass}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      `ml-creds-${parent.parentId}`,
                                      `Login ID: ${cred.loginId}\nTemp Password: ${tempPass}`,
                                      "Login & Password"
                                    )
                                  }
                                  className="p-1 rounded hover:bg-muted"
                                >
                                  {copiedKey === `ml-creds-${parent.parentId}` ? (
                                    <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                  )}
                                </button>
                                {formatWhatsAppPhone(parent.mobile) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const childNames = activeStudents
                                        .map((s) => s.name)
                                        .filter(Boolean)
                                        .join(", ");
                                      const msg = buildLoginCredentialsMessage({
                                        ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
                                        recipientName: parent.fatherName || parent.motherName,
                                        ...(childNames ? { studentNames: childNames } : {}),
                                        loginId: cred.loginId,
                                        tempPassword: tempPass,
                                        roleLabel: "Parent",
                                      });
                                      openWhatsAppChat(parent.mobile, msg);
                                    }}
                                    className="p-1 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#25D366]"
                                    title="Send via WhatsApp"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => handleGenerateTempPassword(parent.parentId, cred)}
                                className="h-7 px-2 text-[11px]"
                              >
                                New Temp Pass
                              </Button>
                            )
                          ) : (
                            <Badge className="bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-[11px]">
                              Activated
                            </Badge>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="h-7 px-2.5 text-xs font-semibold rounded-lg"
                        >
                          <Link href={`/parents/${parent.parentId}/edit`}>
                            <Edit className="w-3 h-3 mr-1" /> Edit
                          </Link>
                        </Button>
                        {onDelete && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => onDelete(parent.parentId)}
                            className="h-7 px-2 rounded-lg text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                            title="Delete Parent Account"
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
            {data.map((parent) => {
            const activeStudents = getActiveParentStudents(parent, studentMap);
            const isActive = parent.status === "ACTIVE";
            const cred = credMap[parent.parentId];
            const tempPass = revealedTempPasswords[parent.parentId];
            const isBusy = busyRowId === parent.parentId;
            const loginId = cred?.loginId || parent.email || "";

            return (
              <div
                key={parent.parentId}
                className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#ABC270]/20 flex items-center justify-center text-[#473C33] dark:text-[#ABC270] font-bold text-sm shrink-0">
                      {parent.fatherName ? (
                        parent.fatherName.substring(0, 2).toUpperCase()
                      ) : (
                        <User className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-base text-foreground leading-snug">
                        {parent.fatherName || "Guardian"}
                      </h4>
                      {parent.motherName && (
                        <p className="text-xs text-muted-foreground font-medium mt-0.5">
                          Mother: {parent.motherName}
                        </p>
                      )}
                    </div>
                  </div>

                  <Badge
                    className={`text-[11px] font-semibold border-0 ${
                      isActive
                        ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {cred?.isPending ? "Pending" : parent.status || "ACTIVE"}
                  </Badge>
                </div>

                {parent.mobile && (
                  <div className="flex items-center gap-2 text-xs font-mono font-medium text-foreground bg-muted/30 px-3 py-1.5 rounded-xl border border-border/60">
                    <Phone className="h-3.5 w-3.5 text-[#ABC270]" />
                    <span>{parent.mobile}</span>
                  </div>
                )}

                {parent.address?.trim() && (
                  <div className="flex items-start gap-2 text-xs text-foreground/85 bg-muted/20 px-3 py-1.5 rounded-xl border border-border/50">
                    <MapPin className="h-3.5 w-3.5 text-[#ABC270] shrink-0 mt-0.5" />
                    <span className="leading-relaxed break-words">{parent.address.trim()}</span>
                  </div>
                )}

                {loginId && (
                  <div className="rounded-xl bg-muted/40 border border-border/50 p-2.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground shrink-0">Login ID:</span>
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-mono truncate font-medium">{loginId}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`m-email-${parent.parentId}`, loginId, "Login ID")}
                          className="p-1 rounded hover:bg-muted shrink-0"
                        >
                          {copiedKey === `m-email-${parent.parentId}` ? (
                            <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </div>

                    {cred && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground shrink-0">Password:</span>
                        {cred.isPending ? (
                          tempPass ? (
                            <div className="flex items-center gap-1">
                              <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                                {tempPass}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    `m-creds-${parent.parentId}`,
                                    `Login ID: ${cred.loginId}\nTemp Password: ${tempPass}`,
                                    "Login & Password"
                                  )
                                }
                                className="p-1 rounded hover:bg-muted"
                              >
                                {copiedKey === `m-creds-${parent.parentId}` ? (
                                  <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                )}
                              </button>
                              {formatWhatsAppPhone(parent.mobile) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const childNames = activeStudents
                                      .map((s) => s.name)
                                      .filter(Boolean)
                                      .join(", ");
                                    const msg = buildLoginCredentialsMessage({
                                      ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
                                      recipientName: parent.fatherName || parent.motherName,
                                      ...(childNames ? { studentNames: childNames } : {}),
                                      loginId: cred.loginId,
                                      tempPassword: tempPass,
                                      roleLabel: "Parent",
                                    });
                                    openWhatsAppChat(parent.mobile, msg);
                                  }}
                                  className="p-1 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[#25D366]"
                                  title="Send via WhatsApp"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleGenerateTempPassword(parent.parentId, cred)}
                              className="h-7 px-2 text-[11px]"
                            >
                              New Temp Pass
                            </Button>
                          )
                        ) : (
                          <Badge className="bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-[11px]">
                            Activated
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-muted-foreground font-medium">Children:</span>
                    {activeStudents.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      activeStudents.map((student) => (
                        <Badge
                          key={student.studentId}
                          className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-[11px] font-semibold px-2 py-0.5 rounded-lg"
                        >
                          {formatStudentWithClass(student, classMap)}
                        </Badge>
                      ))
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="h-8 px-3 text-xs font-semibold rounded-xl border-border hover:bg-muted"
                    >
                      <Link href={`/parents/${parent.parentId}/edit`}>
                        <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                      </Link>
                    </Button>
                    {onDelete && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onDelete(parent.parentId)}
                        className="h-8 px-2.5 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                        title="Delete Parent Account"
                      >
                        <Trash className="w-3.5 h-3.5" />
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
          exportFilename="Parents_Directory"
          exportData={exportData}
          onDownloadPdf={handleDownloadPdf}
        />
      </div>
    </div>
  );
}
