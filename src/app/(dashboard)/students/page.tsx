"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentTable } from "@/features/students/components/StudentTable";
import { StudentFilters } from "@/features/students/components/StudentFilters";
import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";

import { classService } from "@/features/academic/services/classService";
import { Class } from "@/types/schema";
import { toast } from "sonner";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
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

export default function StudentsPage() {
  const { userData } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);
  
  // Note: For a robust implementation, startAfter cursor and fetching more logic goes here.

  const fetchStudents = useCallback(async (currentFilters: Record<string, string>) => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const [studentResult, classesResult] = await Promise.all([
        studentService.searchStudents(userData.madrassaId, currentFilters),
        classService.getClasses(userData.madrassaId)
      ]);
      setStudents(studentResult.students);
      setClasses(classesResult.classes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId]);

  useEffect(() => {
    fetchStudents(filters);
  }, [fetchStudents, filters]);

  const canManageStudents =
    userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  const handleRequestDelete = (studentId: string) => {
    const target = students.find((s) => s.studentId === studentId) || null;
    setDeleteTarget(target);
  };

  const handleConfirmDelete = async () => {
    const uid = userData?.id || userData?.uid || "SYSTEM";
    if (!userData?.madrassaId || !deleteTarget) return;

    setDeleting(true);
    try {
      await studentService.softDeleteStudent(deleteTarget.studentId, uid);
      toast.success("Student removed successfully");
      setDeleteTarget(null);
      fetchStudents(filters);
    } catch {
      toast.error("Failed to delete student");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER"]}>
      <div className="space-y-5 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Students</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Manage, search, and view student profiles.</p>
          </div>
          {(userData?.role === 'MANAGEMENT' || userData?.role === 'PRINCIPAL') && (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Button asChild variant="outline" className="rounded-xl h-10 px-4 font-semibold border-border">
                <Link href="/students/import">
                  <Upload className="mr-2 h-4 w-4" />
                  Quick Add / Import
                </Link>
              </Button>
              <Button asChild className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs h-10 px-5">
                <Link href="/students/new">
                  <Plus className="mr-2 h-4 w-4 stroke-[2.5]" />
                  New Admission
                </Link>
              </Button>
            </div>
          )}
        </div>

        <StudentFilters onSearch={setFilters} classes={classes} />
        
        {loading ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <PageSkeleton variant="list" />
          </div>
        ) : (
          <StudentTable
            data={students}
            classes={classes}
            {...(canManageStudents ? { onDelete: handleRequestDelete } : {})}
          />
        )}

        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
          <AlertDialogContent className="rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Student Record?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove <strong>{deleteTarget?.name}</strong> from the active students list and adjust class strength.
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
                {deleting ? "Deleting..." : "Delete Student"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </RoleGuard>
  );
}
