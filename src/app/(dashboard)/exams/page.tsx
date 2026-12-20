"use client";

import { useEffect, useState } from "react";
import { Plus, MoreHorizontal, Loader2, CheckSquare, Award, CalendarDays } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Exam, Class } from "@/types/schema";
import { examService } from "@/features/exams/services/examService";
import { classService } from "@/features/academic/services/classService";
import { ExamScheduleDialog } from "@/features/exams/components/ExamScheduleDialog";
import { useAuthStore } from "@/stores/authStore";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { AcademicYear } from "@/types/schema";
import { cn } from "@/lib/utils";

export default function ExamsDashboardPage() {
  const [data, setData] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [scheduleExam, setScheduleExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const { userData, currentAcademicYear, madrassa } = useAuthStore();
  const [selectedYearId, setSelectedYearId] = useState<string>(currentAcademicYear?.id || "");
  const router = useRouter();
  const isManagementOrPrincipal = userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  // Teachers should use /marks for marks entry, not /exams
  useEffect(() => {
    if (userData?.role === "TEACHER") {
      router.replace("/marks");
    }
  }, [userData?.role, router]);

  useEffect(() => {
    const fetchYears = async () => {
      if (!userData?.madrassaId) return;
      try {
        const res = await academicYearService.getAcademicYears(userData.madrassaId, "ALL", undefined, 50);
        setAcademicYears(res.years);
      } catch {}
    };
    fetchYears();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId]);

  const loadData = async () => {
    if (!userData?.madrassaId || !selectedYearId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [res, clsRes] = await Promise.all([
        examService.getExams(userData.madrassaId, selectedYearId, "ALL", undefined, 200),
        classes.length > 0
          ? Promise.resolve({ classes })
          : classService.getClasses(userData.madrassaId, "ALL", undefined, 200),
      ]);
      setData(res.exams);
      if (clsRes.classes.length > 0) setClasses(clsRes.classes);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to load exams");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, selectedYearId]);

  const handleArchive = async (exam: Exam) => {
    if (!userData?.madrassaId) return;
    if (!confirm("Are you sure you want to archive this exam?")) return;
    
    const uid = userData.uid || (userData as { id?: string }).id || "SYSTEM";
    try {
      await examService.archiveExam(exam.id as string, uid);
      toast.success("Exam archived successfully");
      loadData();
    } catch (error: unknown) {
       toast.error(error instanceof Error ? error.message : "Failed to archive exam");
    }
  };

  const handleStatusChange = async (exam: Exam, newStatus: Exam["status"]) => {
    if (!userData?.madrassaId) return;
    const actionLabel = exam.status === "ARCHIVED" ? `restore this exam to ${newStatus}` : `mark this exam as ${newStatus}`;
    if (!confirm(`Are you sure you want to ${actionLabel}?`)) return;

    const uid = userData.uid || (userData as { id?: string }).id || "SYSTEM";
    try {
      await examService.updateExam(exam.id as string, { status: newStatus }, uid);
      toast.success(
        exam.status === "ARCHIVED"
          ? `Exam restored to ${newStatus}`
          : `Exam status updated to ${newStatus}`
      );
      loadData();
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to update status");
    }
  };

  const columns: ColumnDef<Exam>[] = [
    {
      accessorKey: "name",
      header: "Exam Name",
      cell: ({ row }) => <div className="font-medium">{row.original.name}</div>
    },
    {
      accessorKey: "examType",
      header: "Type",
    },
    {
      accessorKey: "startDate",
      header: "Start Date",
      cell: ({ row }) => format(row.original.startDate.toDate(), "dd/MM/yyyy")
    },
    {
      accessorKey: "endDate",
      header: "End Date",
      cell: ({ row }) => format(row.original.endDate.toDate(), "dd/MM/yyyy")
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.original.status;
        let color = "bg-muted text-muted-foreground";
        if (status === "ACTIVE") color = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800";
        if (status === "COMPLETED") color = "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400 border-blue-200 dark:border-blue-800";
        if (status === "ARCHIVED") color = "bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200 dark:border-rose-800";
        if (status === "DRAFT") color = "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200 dark:border-amber-800";
        return <Badge variant="secondary" className={cn("border font-medium", color)}>{status}</Badge>;
      }
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const exam = row.original;
        return (
          <div className="flex gap-1.5 justify-end items-center">
            <Button variant="outline" size="sm" onClick={() => setScheduleExam(exam)} className="h-8 text-xs hidden sm:inline-flex rounded-lg gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              Schedule
            </Button>

            <Button variant="outline" size="sm" onClick={() => router.push(`/marks/${exam.id}`)} className="h-8 text-xs hidden md:inline-flex rounded-lg">
              Marks
            </Button>

            <Button variant="outline" size="sm" onClick={() => router.push(`/exams/${exam.id}/edit`)} className="h-8 text-xs rounded-lg">
              {exam.status === 'ARCHIVED' ? 'View' : 'Edit'}
            </Button>
            
            {isManagementOrPrincipal && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg">
                    <span className="sr-only">Open menu</span>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44">
                  <DropdownMenuItem onClick={() => setScheduleExam(exam)} className="sm:hidden">
                    View Schedule
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push(`/marks/${exam.id}`)} className="md:hidden">
                    Enter Marks
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push(`/results/${exam.id}`)}>
                    View Results
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Change Status</DropdownMenuLabel>
                  
                  {exam.status === "DRAFT" && (
                    <DropdownMenuItem onClick={() => handleStatusChange(exam, "ACTIVE")}>
                      Mark as Active
                    </DropdownMenuItem>
                  )}
                  
                  {exam.status === "ACTIVE" && (
                    <DropdownMenuItem onClick={() => handleStatusChange(exam, "COMPLETED")}>
                      Mark as Completed
                    </DropdownMenuItem>
                  )}
                  
                  {exam.status === "COMPLETED" && (
                    <DropdownMenuItem onClick={() => handleStatusChange(exam, "ACTIVE")}>
                      Reopen (Active)
                    </DropdownMenuItem>
                  )}

                  {exam.status === "ARCHIVED" && (
                    <>
                      <DropdownMenuItem onClick={() => handleStatusChange(exam, "ACTIVE")}>
                        Restore to Active
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleStatusChange(exam, "DRAFT")}>
                        Restore to Draft
                      </DropdownMenuItem>
                    </>
                  )}
                  
                  {exam.status !== "ARCHIVED" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => handleArchive(exam)} className="text-red-600 focus:bg-red-50 focus:text-red-700 dark:text-red-400 dark:focus:bg-red-950/40">
                        Archive Exam
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        );
      }
    }
  ];

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Exams</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage examinations, subjects, schedules, and grading</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <Button variant="outline" size="sm" asChild className="h-9 gap-1.5 rounded-xl border">
            <Link href="/marks">
              <CheckSquare className="h-4 w-4" />
              <span>Marks Entry</span>
            </Link>
          </Button>

          <Button variant="outline" size="sm" asChild className="h-9 gap-1.5 rounded-xl border">
            <Link href="/results">
              <Award className="h-4 w-4" />
              <span>Results</span>
            </Link>
          </Button>

          <div className="flex items-center gap-2 bg-card border rounded-xl px-3 py-1.5 shadow-xs">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">Year</span>
            <Select value={selectedYearId} onValueChange={setSelectedYearId}>
              <SelectTrigger className="w-[120px] sm:w-[160px] border-none h-7 shadow-none p-0 pl-1 font-medium">
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map(yr => (
                  <SelectItem key={yr.id} value={yr.id as string}>{yr.name} ({yr.status})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isManagementOrPrincipal && (
            <Link href={`/exams/new?yearId=${selectedYearId}`}>
              <Button disabled={!selectedYearId} className="h-9 rounded-xl gap-1">
                <Plus className="h-4 w-4" />
                <span>New Exam</span>
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="bg-card text-card-foreground rounded-xl border shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading exams...</p>
          </div>
        ) : !selectedYearId ? (
          <div className="py-16 flex items-center justify-center text-muted-foreground text-sm">
            Select an academic year to view exams.
          </div>
        ) : (
          <DataTable 
            columns={columns} 
            data={data} 
            searchKey="name" 
            searchPlaceholder="Search exams..." 
          />
        )}
      </div>

      <ExamScheduleDialog
        open={Boolean(scheduleExam)}
        onOpenChange={(open) => !open && setScheduleExam(null)}
        exam={scheduleExam}
        classes={classes}
        madrassaName={madrassa?.name}
      />
    </div>
  );
}
