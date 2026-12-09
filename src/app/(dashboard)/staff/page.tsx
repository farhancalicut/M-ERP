"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, MoreHorizontal, Edit, Eye } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Class, SalaryStructure, User } from "@/types/schema";
import { staffService } from "@/features/staff/services/staffService";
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
  const [data, setData] = useState<User[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [salaries, setSalaries] = useState<Record<string, SalaryStructure>>({});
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
        staffService.getStaffMembers(userData.madrassaId),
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

  const columns: ColumnDef<User>[] = [
    {
      accessorKey: "displayName",
      header: "Name",
      cell: ({ row }) => <span className="font-medium">{row.original.displayName}</span>,
    },
    {
      accessorKey: "email",
      header: "Email",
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
        if (user.role !== "TEACHER") return <span className="text-muted-foreground">-</span>;

        if (!user.assignedClassIds || user.assignedClassIds.length === 0) {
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
        const uId = user.uid || (user as unknown as { id?: string }).id || "";
        const sal = salaries[uId];

        if (
          !sal ||
          sal.baseSalary === undefined ||
          sal.baseSalary === null ||
          sal.baseSalary === 0
        ) {
          return (
            <ConfigureSalaryModal
              madrassaId={userData!.madrassaId}
              userId={uId}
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
        const sId = staff.uid || (staff as unknown as { id?: string }).id || "";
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
                <Link href={`/staff/${sId}`}>
                  <DropdownMenuItem className="cursor-pointer">
                    <Eye className="mr-2 h-4 w-4" />
                    <span>View Details</span>
                  </DropdownMenuItem>
                </Link>
                <Link href={`/staff/${sId}/edit`}>
                  <DropdownMenuItem className="cursor-pointer">
                    <Edit className="mr-2 h-4 w-4" />
                    <span>Edit Staff</span>
                  </DropdownMenuItem>
                </Link>
                {userData?.madrassaId && (
                  <ConfigureSalaryModal
                    madrassaId={userData.madrassaId}
                    userId={sId}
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

  const getStaffAssignedClassNames = (staff: User) => {
    if (staff.role !== "TEACHER" || !staff.assignedClassIds?.length) return "-";
    return staff.assignedClassIds
      .map((id) => classes.find((c) => c.id === id)?.name || id)
      .join(", ");
  };

  const getStaffSalaryText = (staff: User) => {
    const uId = staff.uid || (staff as unknown as { id?: string }).id || "";
    const sal = salaries[uId];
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

  const handleDownloadPdf = async (rows: User[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No staff records available to download.");
      return;
    }
    try {
      const pdfColumns: PdfColumn<User>[] = [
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
            View and manage teachers and school staff.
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
