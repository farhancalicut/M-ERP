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
  Mail,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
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
  const [loading, setLoading] = useState(true);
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

  const handleSendResetEmail = async (staff: StaffAccountRecord) => {
    setBusyRowId(staff.id);
    try {
      await staffService.sendStaffPasswordReset(staff.email);
      toast.success(`Password reset email sent to ${staff.email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send reset email");
    } finally {
      setBusyRowId(null);
    }
  };

  const columns: ColumnDef<StaffAccountRecord>[] = [
    {
      accessorKey: "displayName",
      header: "Name",
      cell: ({ row }) => {
        const s = row.original;
        return (
          <div className="space-y-0.5">
            <span className="font-medium block">{s.displayName}</span>
            {s.isPending && (
              <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] px-1.5 py-0">
                Pending Login
              </Badge>
            )}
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
            <span className="font-mono text-xs bg-muted/60 border border-border/60 rounded-md px-2 py-1 truncate">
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
                <span className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/40 rounded-md px-2 py-1">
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
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy || !s.email}
            onClick={() => handleSendResetEmail(s)}
            className="h-7 px-2.5 rounded-lg text-xs font-semibold"
            title="Account is already activated. Click to email a password reset link."
          >
            {isBusy ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5 mr-1 text-blue-600" />
            )}
            Send Reset Link
          </Button>
        );
      },
    },
    {
      accessorKey: "contactNumber",
      header: "Phone",
    },
    {
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => (
        <Badge variant="secondary" className="font-semibold">
          {row.original.role}
        </Badge>
      ),
    },
    {
      id: "classes",
      header: "Assigned Classes",
      cell: ({ row }) => {
        const user = row.original;
        if (user.role !== "TEACHER" && user.role !== "PRINCIPAL") {
          return <span className="text-muted-foreground">-</span>;
        }

        if (!user.assignedClassIds || user.assignedClassIds.length === 0) {
          if (user.isPending) return <span className="text-xs text-muted-foreground">Pending setup</span>;
          return (
            <Link href="/settings/classes">
              <Button
                variant="link"
                className="p-0 h-auto text-amber-600 dark:text-amber-400 font-medium"
              >
                Assign Class
              </Button>
            </Link>
          );
        }
        const classNames = user.assignedClassIds
          .map((id) => classes.find((c) => c.id === id)?.name || "Unknown")
          .join(", ");
        return <span className="text-sm">{classNames}</span>;
      },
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
        return <span className="text-sm font-medium">₹{sal.baseSalary.toLocaleString("en-IN")}</span>;
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const staff = row.original;
        if (staff.isPending) {
          return null;
        }
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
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
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const getStaffAssignedClassNames = (staff: StaffAccountRecord) => {
    if ((staff.role !== "TEACHER" && staff.role !== "PRINCIPAL") || !staff.assignedClassIds?.length) return "-";
    return staff.assignedClassIds
      .map((id) => classes.find((c) => c.id === id)?.name || id)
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
  }, [data, classes, salaries]);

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
        <Link href="/staff/new">
          <Button className="font-semibold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] rounded-xl h-10 shadow-xs">
            <Plus className="mr-2 h-4 w-4" />
            Add Staff Member
          </Button>
        </Link>
      </div>

      <div className="bg-card text-card-foreground rounded-xl border shadow-sm p-4">
        {loading ? (
          <PageSkeleton variant="list" />
        ) : (
          <DataTable
            columns={columns}
            data={data}
            searchKey="displayName"
            searchPlaceholder="Search staff by name..."
            exportFilename="Staff_Directory"
            exportData={exportData}
            onDownloadPdf={handleDownloadPdf}
          />
        )}
      </div>
    </div>
  );
}
