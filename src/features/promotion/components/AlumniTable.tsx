"use client";

import React, { useMemo, useState } from "react";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Alumni } from "@/types/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Eye, Loader2, Trash2 } from "lucide-react";
import { alumniService } from "../services/alumniService";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";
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

interface AlumniTableProps {
  data: Alumni[];
  onRefresh: () => void;
}

export function AlumniTable({ data, onRefresh }: AlumniTableProps) {
  const router = useRouter();
  const { userData, madrassa, currentAcademicYear } = useAuthStore();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Alumni | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canDeleteAlumni =
    userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !userData) return;
    setDeleting(true);
    try {
      await alumniService.deleteAlumniAccount(
        deleteTarget,
        userData.uid || userData.id || "SYSTEM",
        userData.role
      );
      toast.success(`Alumni account for ${deleteTarget.name} deleted`);
      setDeleteTarget(null);
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete alumni account");
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStatus = async (alumni: Alumni) => {
    try {
      setUpdatingId(alumni.id as string);
      const newStatus = alumni.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
      await alumniService.updateAlumniStatus(alumni.id as string, newStatus, userData?.uid || "");
      toast.success(`Alumni marked as ${newStatus}`);
      onRefresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Update Failed");
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: ColumnDef<Alumni>[] = [
    {
      accessorKey: "alumniId",
      header: "Alumni ID",
      cell: ({ row }) => <span className="font-mono font-medium">{row.original.alumniId}</span>
    },
    {
      accessorKey: "name",
      header: "Name"
    },
    {
      accessorKey: "completionYear",
      header: "Completion Year"
    },
    {
      accessorKey: "mobile",
      header: "Mobile",
      cell: ({ row }) => row.original.mobile || "N/A"
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.status === "ACTIVE" ? "default" : "secondary"}>
          {row.original.status}
        </Badge>
      )
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const alumni = row.original;
        const isUpdating = updatingId === alumni.id as string;
        
        return (
          <div className="flex space-x-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => router.push(`/alumni/${alumni.id as string}`)}
            >
              <Eye className="h-4 w-4" />
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => handleToggleStatus(alumni)}
              disabled={isUpdating}
            >
              {isUpdating && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {alumni.status === "ACTIVE" ? "Deactivate" : "Activate"}
            </Button>
            {canDeleteAlumni && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteTarget(alumni)}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                title="Delete Alumni Account"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      }
    }
  ];

  const exportData = useMemo(
    () =>
      data.map((a) => ({
        "Alumni ID": a.alumniId || "-",
        Name: a.name || "-",
        "Completion Year": a.completionYear || "-",
        Mobile: a.mobile || "-",
        Email: a.email || "-",
        Status: a.status || "ACTIVE",
      })),
    [data]
  );

  const handleDownloadPdf = async (rows: Alumni[]) => {
    if (!rows || rows.length === 0) {
      toast.error("No alumni records available to download.");
      return;
    }
    try {
      const pdfColumns: PdfColumn<Alumni>[] = [
        { header: "Alumni ID", dataKey: "alumniId", formatValue: (a) => a.alumniId || "-" },
        { header: "Name", dataKey: "name", formatValue: (a) => a.name || "-" },
        { header: "Completion Year", dataKey: "completionYear", align: "center", formatValue: (a) => a.completionYear || "-" },
        { header: "Mobile", dataKey: "mobile", formatValue: (a) => a.mobile || "-" },
        { header: "Email", dataKey: "email", formatValue: (a) => a.email || "-" },
        { header: "Status", dataKey: "status", align: "center", formatValue: (a) => a.status || "ACTIVE" },
      ];
      const saved = await exportService.exportToPdf(rows, pdfColumns, "Alumni Directory", "Alumni_Directory", {
        subtitle: "Registered alumni members",
        madrassa: madrassa || undefined,
        academicYearName: currentAcademicYear?.name,
        generatedBy: userData?.displayName,
      });
      toast.success(`Downloaded ${saved}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate PDF");
    }
  };

  return (
    <>
      <DataTable
        columns={columns}
        data={data}
        searchKey="name"
        searchPlaceholder="Search alumni by name..."
        exportFilename="Alumni_Directory"
        exportData={exportData}
        onDownloadPdf={handleDownloadPdf}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Alumni Account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.name}</strong> ({deleteTarget?.alumniId}) from the alumni directory and disable their alumni login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
