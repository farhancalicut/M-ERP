"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Hash, Loader2, Plus, Upload } from "lucide-react";
import { QueryDocumentSnapshot } from "firebase/firestore";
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
import { getFriendlyErrorMessage } from "@/utils/errorUtils";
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

const STUDENTS_PAGE_SIZE = 200;

export default function StudentsPage() {
  const { userData } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchStudents = useCallback(async (currentFilters: Record<string, string>) => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const [studentResult, classesResult] = await Promise.all([
        studentService.searchStudents(userData.madrassaId, currentFilters, STUDENTS_PAGE_SIZE),
        classService.getClasses(userData.madrassaId, "ALL", undefined, 200)
      ]);
      setStudents(studentResult.students);
      setLastDoc(studentResult.lastDoc);
      setHasMore(studentResult.hasMore);
      setClasses(classesResult.classes);
    } catch (err) {
      console.error(err);
      toast.error("Failed to search students");
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId]);

  const handleLoadMore = async (loadAll = false) => {
    if (!userData?.madrassaId || !lastDoc || loadingMore || filters.nameSearch?.trim() || filters.admissionNo?.trim()) return;
    setLoadingMore(true);
    try {
      let cursor: QueryDocumentSnapshot | null = lastDoc;
      let more = true;
      const accumulated: Student[] = [];
      let safetyBatches = 0;

      while (cursor && more && safetyBatches < (loadAll ? 25 : 1)) {
        const res = await studentService.searchStudents(
          userData.madrassaId,
          filters,
          STUDENTS_PAGE_SIZE,
          cursor
        );
        accumulated.push(...res.students);
        cursor = res.lastDoc;
        more = res.hasMore;
        safetyBatches++;
      }

      if (accumulated.length > 0) {
        setStudents((prev) => {
          const seen = new Set(prev.map((s) => s.studentId));
          const uniqueNew = accumulated.filter((s) => !seen.has(s.studentId));
          return [...prev, ...uniqueNew];
        });
      }
      setLastDoc(cursor);
      setHasMore(more);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load more students");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchStudents(filters);
  }, [fetchStudents, filters]);

  const canManageStudents =
    userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  const handleRequestDelete = (studentId: string) => {
    const target =
      students.find(
        (s) => s.studentId === studentId || (s as Student & { id?: string }).id === studentId
      ) || null;
    setDeleteTarget(target);
  };

  const handleConfirmDelete = async () => {
    const uid = userData?.id || userData?.uid || "SYSTEM";
    if (!userData?.madrassaId || !deleteTarget) return;

    setDeleting(true);
    try {
      const targetDocId =
        (deleteTarget as Student & { id?: string }).id || deleteTarget.studentId;
      await studentService.softDeleteStudent(targetDocId, uid);
      toast.success("Student removed successfully");
      setDeleteTarget(null);
      fetchStudents(filters);
    } catch (err) {
      console.error("Failed to delete student:", err);
      const friendly = getFriendlyErrorMessage(err);
      toast.error(friendly.title, {
        description: friendly.description,
      });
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
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {(userData?.role === 'PRINCIPAL' || userData?.role === 'TEACHER') && (
              <Button asChild variant="outline" className="rounded-xl h-10 px-4 font-semibold border-border">
                <Link href="/students/roll-numbers">
                  <Hash className="mr-2 h-4 w-4" />
                  Roll Numbers
                </Link>
              </Button>
            )}
            {(userData?.role === 'MANAGEMENT' || userData?.role === 'PRINCIPAL') && (
              <>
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
              </>
            )}
          </div>
        </div>

        <StudentFilters onSearch={setFilters} classes={classes} />
        
        {loading ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <PageSkeleton variant="list" />
          </div>
        ) : (
          <>
            <StudentTable
              data={students}
              classes={classes}
              {...(canManageStudents ? { onDelete: handleRequestDelete } : {})}
            />
            {students.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Showing <strong className="text-foreground">{students.length}</strong> student{students.length === 1 ? "" : "s"}
                  {hasMore ? " (more records available)" : ""}
                </span>
                {hasMore && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingMore}
                      onClick={() => handleLoadMore(false)}
                      className="h-8 rounded-xl text-xs font-semibold"
                    >
                      {loadingMore && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                      Load Next {STUDENTS_PAGE_SIZE}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={loadingMore}
                      onClick={() => handleLoadMore(true)}
                      className="h-8 rounded-xl text-xs font-semibold"
                    >
                      Load All
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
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
