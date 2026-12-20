"use client";

import { useState, useEffect, useCallback } from "react";
import { ParentTable } from "@/features/students/components/ParentTable";
import { parentService, ParentCredentialSummary } from "@/features/students/services/parentService";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { Parent, Student } from "@/features/students/types";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Search } from "lucide-react";
import { QueryDocumentSnapshot } from "firebase/firestore";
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

const PARENTS_PAGE_SIZE = 200;

export default function ParentsPage() {
  const { userData } = useAuthStore();
  const [parents, setParents] = useState<Parent[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [classMap, setClassMap] = useState<Record<string, string>>({});
  const [credMap, setCredMap] = useState<Record<string, ParentCredentialSummary>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Parent | null>(null);
  const [deleting, setDeleting] = useState(false);
  
  const fetchParents = useCallback(async (search: string) => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const result = await parentService.searchParents(
        userData.madrassaId,
        { search },
        PARENTS_PAGE_SIZE
      );
      setParents(result.parents);
      setLastDoc(result.lastDoc);
      setHasMore(result.hasMore);
      
      const allStudentIds = new Set<string>();
      result.parents.forEach(p => {
        p.studentIds?.forEach(id => allStudentIds.add(id));
      });
      
      const [studentsData, creds] = await Promise.all([
        allStudentIds.size > 0
          ? studentService.getStudentsByIds(userData.madrassaId, Array.from(allStudentIds))
          : Promise.resolve([]),
        result.parents.length > 0
          ? parentService.getParentCredentialsMap(userData.madrassaId, result.parents).catch(() => ({}))
          : Promise.resolve({}),
      ]);
      setStudents(studentsData);
      setCredMap(creds);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId]);

  const handleLoadMore = async (loadAll = false) => {
    if (!userData?.madrassaId || !lastDoc || loadingMore || searchTerm.trim()) return;
    setLoadingMore(true);
    try {
      let cursor: QueryDocumentSnapshot | null = lastDoc;
      let more = true;
      const accumulatedParents: Parent[] = [];
      let safetyBatches = 0;

      while (cursor && more && safetyBatches < (loadAll ? 25 : 1)) {
        const res = await parentService.searchParents(
          userData.madrassaId,
          {},
          PARENTS_PAGE_SIZE,
          cursor
        );
        accumulatedParents.push(...res.parents);
        cursor = res.lastDoc;
        more = res.hasMore;
        safetyBatches++;
      }

      if (accumulatedParents.length > 0) {
        const existingStudentIds = new Set(students.map((s) => s.studentId));
        const newStudentIds = new Set<string>();
        accumulatedParents.forEach((p) => {
          p.studentIds?.forEach((id) => {
            if (!existingStudentIds.has(id)) newStudentIds.add(id);
          });
        });

        const [newStudents, newCreds] = await Promise.all([
          newStudentIds.size > 0
            ? studentService.getStudentsByIds(userData.madrassaId, Array.from(newStudentIds))
            : Promise.resolve([]),
          parentService.getParentCredentialsMap(userData.madrassaId, accumulatedParents).catch(() => ({})),
        ]);

        setParents((prev) => {
          const seen = new Set(prev.map((p) => p.parentId));
          return [...prev, ...accumulatedParents.filter((p) => !seen.has(p.parentId))];
        });
        if (newStudents.length > 0) {
          setStudents((prev) => [...prev, ...newStudents]);
        }
        setCredMap((prev) => ({ ...prev, ...newCreds }));
      }
      setLastDoc(cursor);
      setHasMore(more);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load more parents");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!userData?.madrassaId) return;
    classService
      .getClasses(userData.madrassaId, "ALL", undefined, 200)
      .then(({ classes }) => {
        const map: Record<string, string> = {};
        classes.forEach((c) => {
          if (c.id) map[c.id] = c.name;
        });
        setClassMap(map);
      })
      .catch(() => {});
  }, [userData?.madrassaId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchParents(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [fetchParents, searchTerm]);

  const handleRequestDelete = (parentId: string) => {
    const target = parents.find((p) => p.parentId === parentId) || null;
    setDeleteTarget(target);
  };

  const handleConfirmDelete = async () => {
    const userId = userData?.id || userData?.uid;
    if (!userId || !userData?.madrassaId || !deleteTarget) return;

    setDeleting(true);
    try {
      await parentService.deleteParentAccount(
        deleteTarget,
        userId,
        userData.role,
        credMap[deleteTarget.parentId]
      );
      toast.success("Parent account deleted successfully");
      setDeleteTarget(null);
      fetchParents(searchTerm);
    } catch {
      toast.error("Failed to delete parent account");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Parents & Guardians</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Manage parent profiles and linked students.</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or mobile..."
              className="pl-10 h-10 rounded-xl border-border bg-card text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <PageSkeleton variant="list" />
          </div>
        ) : (
          <>
            <ParentTable data={parents} students={students} classMap={classMap} credMap={credMap} onDelete={handleRequestDelete} />
            {parents.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                <span>
                  Showing <strong className="text-foreground">{parents.length}</strong> parent{parents.length === 1 ? "" : "s"}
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
                      Load Next {PARENTS_PAGE_SIZE}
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
              <AlertDialogTitle>Delete Parent Account?</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove <strong>{deleteTarget?.fatherName || "this parent"}</strong> and disable their login access.
                {deleteTarget?.studentIds && deleteTarget.studentIds.length > 0
                  ? ` Note: This parent has ${deleteTarget.studentIds.length} linked student record(s). Please make sure any wrong student entries are also removed or reassigned.`
                  : ""}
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
      </div>
    </RoleGuard>
  );
}
