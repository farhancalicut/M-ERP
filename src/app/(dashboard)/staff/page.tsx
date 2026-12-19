"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  MoreHorizontal,
  Edit,
  Eye,
  Copy,
  Check,
  KeyRound,
  Loader2,
  Phone,
  Search,
  Download,
  FileText,
  BookOpen,
  Trash2,
  MessageCircle,
} from "lucide-react";
import {
  buildLoginCredentialsMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Class, SalaryStructure } from "@/types/schema";
import { StaffAccountRecord, staffService } from "@/features/staff/services/staffService";
import { useAuthStore } from "@/stores/authStore";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ConfigureSalaryModal } from "@/features/finance/components/ConfigureSalaryModal";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { toast } from "sonner";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";
import { formatCurrency } from "@/utils/format";
import { classService } from "@/features/academic/services/classService";
import { salaryService } from "@/features/finance/services/salaryService";

export default function StaffPage() {
  const [data, setData] = useState<StaffAccountRecord[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [salaries, setSalaries] = useState<Record<string, SalaryStructure>>({});
  const [revealedTempPasswords, setRevealedTempPasswords] = useState<Record<string, string>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mobileSearch, setMobileSearch] = useState("");
  const [mobilePdfLoading, setMobilePdfLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<StaffAccountRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { userData, madrassa, currentAcademicYear } = useAuthStore();

  const loadData = async () => {
    if (!userData?.madrassaId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [res, clsResponse, sals] = await Promise.all([
        staffService.getAllStaffAccounts(userData.madrassaId),
        classService.getClasses(userData.madrassaId),
        salaryService.getAllSalaryStructures(userData.madrassaId),
      ]);
      setData(res);
      setClasses(clsResponse.classes);

      const salMap: Record<string, SalaryStructure> = {};
      sals.forEach((s) => {
        salMap[s.userId] = s;
      });
      setSalaries(salMap);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId]);

  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id as string, c.name])),
    [classes]
  );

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

  const handleGenerateTempPassword = async (staff: StaffAccountRecord) => {
    const actorUid = userData?.uid || userData?.id || "MANAGEMENT";
    setBusyRowId(staff.id);
    try {
      const tempPass = await staffService.regeneratePendingStaffPassword(staff.id, actorUid);
      setRevealedTempPasswords((prev) => ({ ...prev, [staff.id]: tempPass }));
      toast.success("New temporary password generated. Click Copy to share it.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate password");
    } finally {
      setBusyRowId(null);
    }
  };

  const canDeleteStaff = (staff: StaffAccountRecord) => {
    const myUid = userData?.uid || userData?.id;
    if (!userData?.role) return false;
    if (staff.isPending) {
      return userData.role === "MANAGEMENT" || userData.role === "PRINCIPAL";
    }
    return userData.role === "MANAGEMENT" && staff.id !== myUid;
  };

  const handleConfirmDeleteStaff = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.isPending) {
        await staffService.deletePendingStaff(deleteTarget.id);
      } else {
        await staffService.deleteActivatedStaff(deleteTarget.id);
      }
      toast.success(`${deleteTarget.displayName} account deleted`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete staff account");
    } finally {
      setDeleting(false);
    }
  };

  const renderAssignedClassBadges = (user: StaffAccountRecord) => {
    if (user.role !== "TEACHER" && user.role !== "PRINCIPAL") {
      return <span className="text-muted-foreground">-</span>;
    }

    if (!user.assignedClassIds || user.assignedClassIds.length === 0) {
      if (user.isPending) {
        return <span className="text-xs text-muted-foreground italic">Pending setup</span>;
      }
      return (
        <Link href="/settings/classes">
          <Button
            variant="link"
            className="p-0 h-auto text-xs text-amber-600 dark:text-amber-400 font-semibold"
          >
            Assign Class
          </Button>
        </Link>
      );
    }

    const visibleIds = user.assignedClassIds.slice(0, 2);
    const remaining = user.assignedClassIds.length - visibleIds.length;
    return (
      <div className="flex flex-wrap items-center gap-1">
        {visibleIds.map((id) => (
          <Badge
            key={id}
            variant="secondary"
            className="text-[11px] font-medium px-2 py-0.5 rounded-lg"
          >
            {classMap.get(id) || "Unknown"}
          </Badge>
        ))}
        {remaining > 0 && (
          <Badge variant="outline" className="text-[11px] text-muted-foreground rounded-lg">
            +{remaining}
          </Badge>
        )}
      </div>
    );
  };

  const columns: ColumnDef<StaffAccountRecord>[] = [
    {
      accessorKey: "displayName",
      header: "Name",
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="flex items-center gap-2.5 min-w-[160px]">
            <div className="h-8 w-8 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] font-bold text-xs flex items-center justify-center shrink-0">
              {s.displayName.substring(0, 2).toUpperCase()}
            </div>
            <div className="space-y-0.5 min-w-0">
              <span className="font-semibold text-foreground block whitespace-nowrap">
                {s.displayName}
              </span>
              {s.isPending && (
                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] px-1.5 py-0">
                  Pending Login
                </Badge>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: "email",
      header: "Login Email",
      cell: ({ row }) => {
        const s = row.original;
        if (!s.email) return <span className="text-muted-foreground">-</span>;
        return (
          <div className="flex items-center gap-1.5 max-w-[220px]">
            <span className="font-mono text-xs bg-muted/60 border border-border/60 rounded-lg px-2 py-1 truncate">
              {s.email}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => handleCopy(`email-${s.id}`, s.email, "Login Email")}
              title="Copy Login Email"
            >
              {copiedKey === `email-${s.id}` ? (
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
        const s = row.original;
        const isBusy = busyRowId === s.id;
        const tempPass = revealedTempPasswords[s.id];

        if (s.isPending) {
          if (tempPass) {
            return (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/40 rounded-lg px-2 py-1">
                  {tempPass}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() =>
                    handleCopy(
                      `creds-${s.id}`,
                      `Email: ${s.email}\nTemp Password: ${tempPass}`,
                      "Login & Password"
                    )
                  }
                  title="Copy Email & Temp Password"
                >
                  {copiedKey === `creds-${s.id}` ? (
                    <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
                {formatWhatsAppPhone(s.contactNumber) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-[#25D366] hover:text-[#20BD5A] hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    onClick={() => {
                      const msg = buildLoginCredentialsMessage({
                        ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
                        recipientName: s.displayName,
                        loginId: s.email,
                        tempPassword: tempPass,
                        roleLabel: s.role === "PRINCIPAL" ? "Principal" : "Teacher",
                      });
                      openWhatsAppChat(s.contactNumber, msg);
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
              onClick={() => handleGenerateTempPassword(s)}
              className="h-7 px-2.5 rounded-lg text-xs font-semibold whitespace-nowrap"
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
          <Badge
            variant="secondary"
            className="bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-[11px]"
          >
            Activated
          </Badge>
        );
      },
    },
    {
      accessorKey: "contactNumber",
      header: "Phone",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
          {row.original.contactNumber || "-"}
        </span>
      ),
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => {
        const isPrincipal = row.original.role === "PRINCIPAL";
        return (
          <Badge
            className={`text-[11px] font-semibold border-0 ${
              isPrincipal
                ? "bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868]"
                : "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
            }`}
          >
            {row.original.role}
          </Badge>
        );
      },
    },
    {
      id: "classes",
      header: "Assigned Classes",
      cell: ({ row }) => renderAssignedClassBadges(row.original),
    },
    {
      id: "salary",
      header: "Salary",
      cell: ({ row }) => {
        const user = row.original;
        if (user.isPending) {
          return <span className="text-xs text-muted-foreground">After login</span>;
        }
        const sal = salaries[user.id];

        if (
          !sal ||
          sal.baseSalary === undefined ||
          sal.baseSalary === null ||
          sal.baseSalary === 0
        ) {
          return (
            <ConfigureSalaryModal
              madrassaId={userData!.madrassaId}
              userId={user.id}
              userName={user.displayName}
            />
          );
        }
        return (
          <span className="text-sm font-semibold whitespace-nowrap">
            ₹{sal.baseSalary.toLocaleString("en-IN")}
          </span>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const staff = row.original;
        const allowDelete = canDeleteStaff(staff);

        if (staff.isPending) {
          if (!allowDelete) return null;
          return (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDeleteTarget(staff)}
                className="h-8 px-2.5 rounded-xl text-xs font-semibold text-destructive hover:text-destructive hover:bg-destructive/10"
                title="Delete pending staff account"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Delete
              </Button>
            </div>
          );
        }

        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0 rounded-xl">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <Link href={`/staff/${staff.id}`}>
                  <DropdownMenuItem className="cursor-pointer">
                    <Eye className="mr-2 h-4 w-4" />
                    <span>View Details</span>
                  </DropdownMenuItem>
                </Link>
                <Link href={`/staff/${staff.id}/edit`}>
                  <DropdownMenuItem className="cursor-pointer">
                    <Edit className="mr-2 h-4 w-4" />
                    <span>Edit Staff</span>
                  </DropdownMenuItem>
                </Link>
                {userData?.madrassaId && (
                  <ConfigureSalaryModal
                    madrassaId={userData.madrassaId}
                    userId={staff.id}
                    userName={staff.displayName}
                    asDropdownItem
                  />
                )}
                {allowDelete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setDeleteTarget(staff)}
                      className="cursor-pointer text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      <span>Delete Account</span>
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const getStaffAssignedClassNames = (staff: StaffAccountRecord) => {
    if ((staff.role !== "TEACHER" && staff.role !== "PRINCIPAL") || !staff.assignedClassIds?.length)
      return "-";
    return staff.assignedClassIds
      .map((id) => classMap.get(id) || id)
      .join(", ");
  };

  const getStaffSalaryText = (staff: StaffAccountRecord) => {
    if (staff.isPending) return "Pending Login";
    const sal = salaries[staff.id];
    return sal?.baseSalary ? formatCurrency(sal.baseSalary) : "Not Configured";
  };

  const exportData = useMemo(() => {
    return data.map((s) => ({
      Name: s.displayName || "-",
      Email: s.email || "-",
      Phone: s.contactNumber || "-",
      Role: s.role || "-",
      "Assigned Classes": getStaffAssignedClassNames(s),
      "Base Salary": getStaffSalaryText(s),
      Status: s.status || "ACTIVE",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, classMap, salaries]);

  const filteredMobileData = useMemo(() => {
    const q = mobileSearch.trim().toLowerCase();
    if (!q) return data;
    return data.filter(
      (s) =>
        s.displayName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        (s.contactNumber || "").toLowerCase().includes(q)
    );
  }, [data, mobileSearch]);

  const handleDownloadPdf = async (rows: StaffAccountRecord[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No staff records available to download.");
      return;
    }
    try {
      const pdfColumns: PdfColumn<StaffAccountRecord>[] = [
        { header: "Name", dataKey: "displayName", formatValue: (s) => s.displayName || "-" },
        { header: "Email", dataKey: "email", formatValue: (s) => s.email || "-" },
        { header: "Phone", dataKey: "contactNumber", formatValue: (s) => s.contactNumber || "-" },
        { header: "Role", dataKey: "role", align: "center", formatValue: (s) => s.role || "-" },
        { header: "Assigned Classes", dataKey: "assignedClassIds", formatValue: getStaffAssignedClassNames },
        { header: "Base Salary", dataKey: "salary", align: "right", formatValue: getStaffSalaryText },
        { header: "Status", dataKey: "status", align: "center", formatValue: (s) => s.status || "ACTIVE" },
      ];
      const saved = await exportService.exportToPdf(
        rows,
        pdfColumns,
        "Staff & Teachers Directory",
        "Staff_Directory",
        {
          subtitle: "Faculty and administrative staff records",
          madrassa: madrassa || undefined,
          academicYearName: currentAcademicYear?.name,
          generatedBy: userData?.displayName,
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
    await exportUtils.exportToCSV(exportData, "Staff_Directory");
  };

  const handleMobilePdf = async () => {
    try {
      setMobilePdfLoading(true);
      await handleDownloadPdf(filteredMobileData);
    } finally {
      setMobilePdfLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">
            Staff
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            View and manage teachers, staff, and their login credentials.
          </p>
        </div>
        <Link href="/staff/new" className="w-full sm:w-auto">
          <Button className="w-full sm:w-auto font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] rounded-xl h-10 px-5 shadow-xs">
            <Plus className="mr-2 h-4 w-4 stroke-[2.5]" />
            Add Staff Member
          </Button>
        </Link>
      </div>

      {loading ? (
        <div className="bg-card text-card-foreground rounded-2xl border border-border shadow-xs p-4">
          <PageSkeleton variant="list" />
        </div>
      ) : (
        <>
          {/* Mobile Staff Cards */}
          <div className="space-y-3 sm:hidden">
            <div className="space-y-2.5">
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search staff by name, email, or phone..."
                  value={mobileSearch}
                  onChange={(e) => setMobileSearch(e.target.value)}
                  className="pl-10 h-10 rounded-xl bg-card border-border text-sm"
                />
              </div>

              {data.length > 0 && (
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-xl text-xs font-semibold"
                    onClick={handleMobileCsv}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Export
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 rounded-xl text-xs font-semibold"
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
            </div>

            {filteredMobileData.length === 0 ? (
              <div className="py-12 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border">
                <p className="font-bold text-base text-foreground">No staff members found</p>
                <p className="text-xs mt-1">Try adjusting your search or add a new staff member.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filteredMobileData.map((staff) => {
                  const isPrincipal = staff.role === "PRINCIPAL";
                  const isBusy = busyRowId === staff.id;
                  const tempPass = revealedTempPasswords[staff.id];
                  const sal = salaries[staff.id];

                  return (
                    <div
                      key={staff.id}
                      className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3"
                    >
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="h-10 w-10 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] font-bold text-sm flex items-center justify-center shrink-0">
                            {staff.displayName.substring(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-bold text-base text-foreground truncate">
                              {staff.displayName}
                            </h3>
                            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                              <Badge
                                className={`text-[10px] font-bold border-0 px-2 py-0.5 ${
                                  isPrincipal
                                    ? "bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868]"
                                    : "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                                }`}
                              >
                                {staff.role}
                              </Badge>
                              {staff.isPending && (
                                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] px-2 py-0.5">
                                  Pending Login
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        {!staff.isPending && (
                          <div className="text-right shrink-0">
                            <span className="block text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">
                              Salary
                            </span>
                            {sal?.baseSalary ? (
                              <span className="text-sm font-bold text-foreground">
                                ₹{sal.baseSalary.toLocaleString("en-IN")}
                              </span>
                            ) : (
                              <ConfigureSalaryModal
                                madrassaId={userData!.madrassaId}
                                userId={staff.id}
                                userName={staff.displayName}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Phone */}
                      {staff.contactNumber && staff.contactNumber !== "-" && (
                        <div className="flex items-center gap-2 text-xs font-mono font-medium text-foreground bg-muted/30 px-3 py-1.5 rounded-xl border border-border/60">
                          <Phone className="h-3.5 w-3.5 text-[#ABC270] shrink-0" />
                          <span>{staff.contactNumber}</span>
                        </div>
                      )}

                      {/* Credentials Box */}
                      <div className="rounded-xl bg-muted/40 border border-border/50 p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground shrink-0">Login Email:</span>
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="font-mono truncate font-medium">
                              {staff.email || "-"}
                            </span>
                            {staff.email && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(`m-email-${staff.id}`, staff.email, "Login Email")
                                }
                                className="p-1 rounded hover:bg-muted shrink-0"
                                title="Copy Login Email"
                              >
                                {copiedKey === `m-email-${staff.id}` ? (
                                  <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground shrink-0">Password:</span>
                          {staff.isPending ? (
                            tempPass ? (
                              <div className="flex items-center gap-1">
                                <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                                  {tempPass}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      `m-creds-${staff.id}`,
                                      `Email: ${staff.email}\nTemp Password: ${tempPass}`,
                                      "Login & Password"
                                    )
                                  }
                                  className="p-1 rounded hover:bg-muted"
                                  title="Copy Email & Temp Password"
                                >
                                  {copiedKey === `m-creds-${staff.id}` ? (
                                    <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                  )}
                                </button>
                                {formatWhatsAppPhone(staff.contactNumber) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const msg = buildLoginCredentialsMessage({
                                        ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
                                        recipientName: staff.displayName,
                                        loginId: staff.email,
                                        tempPassword: tempPass,
                                        roleLabel: staff.role === "PRINCIPAL" ? "Principal" : "Teacher",
                                      });
                                      openWhatsAppChat(staff.contactNumber, msg);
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
                                onClick={() => handleGenerateTempPassword(staff)}
                                className="h-7 px-2.5 rounded-lg text-[11px] font-semibold"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                                ) : (
                                  <KeyRound className="h-3 w-3 mr-1 text-amber-600" />
                                )}
                                New Temp Pass
                              </Button>
                            )
                          ) : (
                            <Badge
                              variant="secondary"
                              className="bg-[#ABC270]/15 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-[11px]"
                            >
                              Activated
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Assigned Classes & Actions */}
                      <div className="pt-2 border-t border-border/60 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-muted-foreground font-medium flex items-center gap-1 shrink-0">
                            <BookOpen className="h-3 w-3" /> Classes:
                          </span>
                          <div className="flex justify-end">
                            {renderAssignedClassBadges(staff)}
                          </div>
                        </div>

                        {staff.isPending ? (
                          canDeleteStaff(staff) && (
                            <div className="pt-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDeleteTarget(staff)}
                                className="w-full h-8 rounded-xl text-xs font-semibold text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete Pending Account
                              </Button>
                            </div>
                          )
                        ) : (
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="flex-1 h-8 rounded-xl text-xs font-semibold"
                            >
                              <Link href={`/staff/${staff.id}`}>
                                <Eye className="w-3.5 h-3.5 mr-1.5" /> View
                              </Link>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="flex-1 h-8 rounded-xl text-xs font-semibold"
                            >
                              <Link href={`/staff/${staff.id}/edit`}>
                                <Edit className="w-3.5 h-3.5 mr-1.5" /> Edit
                              </Link>
                            </Button>
                            {canDeleteStaff(staff) && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setDeleteTarget(staff)}
                                className="h-8 px-2.5 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                                title="Delete Account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block bg-card text-card-foreground rounded-2xl border border-border shadow-xs p-4">
            <DataTable
              columns={columns}
              data={data}
              searchKey="displayName"
              searchPlaceholder="Search staff by name..."
              exportFilename="Staff_Directory"
              exportData={exportData}
              onDownloadPdf={handleDownloadPdf}
            />
          </div>
        </>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Account?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.isPending
                ? `This will permanently remove the pending login for ${deleteTarget.displayName} (${deleteTarget.email}).`
                : `This will remove ${deleteTarget?.displayName} (${deleteTarget?.email}) from your staff list, unassign their classes, and block their login immediately. Note: if they already activated, that exact email stays reserved in Firebase Auth unless deleted in Firebase Console.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDeleteStaff();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
