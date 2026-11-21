"use client";

import { useEffect, useState } from "react";
import { assignmentService } from "@/features/academic/services/assignmentService";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { Plus, Edit, Loader2 } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";

export default function AssignmentListPage() {
  const { userData, currentAcademicYear } = useAuthStore();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const academicYearId = currentAcademicYear?.id || (userData as any)?.madrassa?.currentAcademicYear;

  useEffect(() => {
    if (userData?.madrassaId && academicYearId) {
      assignmentService.getAssignments(
        userData.madrassaId, 
        academicYearId
      ).then(res => {
        setAssignments(res.assignments);
      }).catch(err => {
        console.error("Failed to load assignments", err);
      }).finally(() => {
        setLoading(false);
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData, academicYearId]);

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => <div className="font-medium">{row.original.title}</div>
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }: any) => (
        <Badge variant={row.original.status === "PUBLISHED" ? "success" : row.original.status === "CLOSED" ? "warning" : "default" as any}>
          {row.original.status}
        </Badge>
      )
    },
    {
      header: "Assigned Date",
      accessorKey: "assignedDate",
      cell: ({ row }: any) => {
        const d = row.original.assignedDate;
        if (!d) return "-";
        const dateObj = typeof d.toDate === "function" ? d.toDate() : d.seconds ? new Date(d.seconds * 1000) : new Date(d);
        return dateObj.toLocaleDateString();
      }
    },
    {
      header: "Due Date",
      accessorKey: "dueDate",
      cell: ({ row }: any) => {
        const d = row.original.dueDate;
        if (!d) return "-";
        const dateObj = typeof d.toDate === "function" ? d.toDate() : d.seconds ? new Date(d.seconds * 1000) : new Date(d);
        return dateObj.toLocaleDateString();
      }
    },
    {
      header: "Total Marks",
      accessorKey: "totalMarks",
      cell: ({ row }: any) => <div className="font-semibold">{row.original.totalMarks ?? "—"}</div>
    },
    {
      header: "Action",
      id: "actions",
      cell: ({ row }: any) => (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/assignments/${row.original.id}/edit`}>
            <Edit className="mr-2 h-4 w-4" /> Edit
          </Link>
        </Button>
      )
    }
  ];

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Assignments</h1>
          <p className="text-muted-foreground mt-1">
            Manage offline assignments and projects for students.
          </p>
        </div>
        <Button asChild className="font-semibold shadow-xs">
          <Link href="/assignments/new">
            <Plus className="mr-2 h-4 w-4" /> Create Assignment
          </Link>
        </Button>
      </div>

      <div className="bg-card border rounded-xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="h-48 flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
            <span className="text-sm font-medium">Loading assignments...</span>
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={assignments}
            searchKey="title"
            onDelete={async (id: string) => {
              const userId = userData?.id || userData?.uid || "SYSTEM";
              await assignmentService.updateStatus(id, "ARCHIVED", userId);
              setAssignments(prev => prev.filter(h => h.id !== id));
            }}
          />
        )}
      </div>
    </div>
  );
}
