"use client";

import { useEffect, useState } from "react";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { classService } from "@/features/academic/services/classService";
import { subjectService } from "@/features/academic/services/subjectService";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { Eye, Plus, BookOpen, Loader2 } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";

export default function HomeworkListPage() {
  const { userData, currentAcademicYear } = useAuthStore();
  const [homeworks, setHomeworks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userData?.madrassaId && currentAcademicYear?.id) {
      Promise.all([
        homeworkService.getHomeworks(userData.madrassaId, currentAcademicYear.id),
        classService.getClasses(userData.madrassaId, "ALL", undefined, 100),
        subjectService.getSubjects(userData.madrassaId, "ALL", undefined, 100)
      ]).then(([hwRes, clsRes, subRes]) => {
        // Build maps for quick lookup
        const cMap: Record<string, string> = {};
        clsRes.classes.forEach(c => { if(c.id) cMap[c.id] = c.name; });
        
        const sMap: Record<string, string> = {};
        subRes.subjects.forEach(s => { if(s.id) sMap[s.id] = s.name; });
        
        let rawHomeworks = hwRes.homeworks;
        if (userData.role === "TEACHER") {
          const assignedIds = userData.assignedClassIds || [];
          rawHomeworks = rawHomeworks.filter(h => assignedIds.includes(h.classId));
        }

        // Map homeworks with class/subject names
        const enrichedHomeworks = rawHomeworks.map(hw => ({
          ...hw,
          className: cMap[hw.classId] || "Unknown Class",
          subjectName: sMap[hw.subjectId] || "Unknown Subject"
        }));
        
        setHomeworks(enrichedHomeworks);
        setLoading(false);
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData]);

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => <div className="font-medium">{row.original.title}</div>
    },
    {
      header: "Class",
      accessorKey: "className",
      cell: ({ row }: any) => <div>{row.original.className}</div>
    },
    {
      header: "Subject",
      accessorKey: "subjectName",
      cell: ({ row }: any) => <div>{row.original.subjectName}</div>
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
      header: "Allow Submissions",
      accessorKey: "allowSubmission",
      cell: ({ row }: any) => (row.original.allowSubmission ?? true) ? "Yes" : "No"
    },
    {
      header: "Action",
      id: "actions",
      cell: ({ row }: any) => (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/homework/${row.original.id}`}>
            <Eye className="mr-2 h-4 w-4" /> View Submissions
          </Link>
        </Button>
      )
    }
  ];

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
        <p className="text-sm font-medium">Loading homeworks...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2 text-foreground">
            <BookOpen className="h-6 w-6 text-[#5A7224] dark:text-[#ABC270]" />
            Homework Assignments
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Create, manage, and review class homework and student submissions.
          </p>
        </div>
        <Button asChild className="self-start sm:self-auto font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] rounded-xl shadow-xs min-h-[42px] px-4">
          <Link href="/homework/new">
            <Plus className="mr-2 h-4 w-4" /> Create Homework
          </Link>
        </Button>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
        <DataTable
          columns={columns}
          data={homeworks}
          searchKey="title"
          onDelete={async (id: string) => {
            const userId = userData?.id || userData?.uid || "SYSTEM";
            await homeworkService.updateStatus(id, "ARCHIVED", userId);
            setHomeworks(prev => prev.filter(h => h.id !== id));
          }}
        />
      </div>
    </div>
  );
}
