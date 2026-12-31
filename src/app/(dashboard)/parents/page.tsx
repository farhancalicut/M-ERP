"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ParentTable, ParentSortOption, PARENT_SORT_OPTIONS } from "@/features/students/components/ParentTable";
import { parentService, ParentCredentialSummary } from "@/features/students/services/parentService";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { Parent, Student } from "@/features/students/types";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowUpDown, Loader2, Search } from "lucide-react";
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

function getTimestampMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === "object" && value !== null) {
    if ("toMillis" in value && typeof (value as { toMillis: () => number }).toMillis === "function") {
      return (value as { toMillis: () => number }).toMillis();
    }
    if ("seconds" in value && typeof (value as { seconds: number }).seconds === "number") {
      return (value as { seconds: number }).seconds * 1000;
    }
  }
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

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
  const [sortBy, setSortBy] = useState<ParentSortOption>("STUDENT_ASC");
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

  const sortedParents = useMemo(() => {
    const studentMap = new Map<string, Student>();
    students.forEach((s) => studentMap.set(s.studentId, s));

    const getActiveChildren = (p: Parent): Student[] => {
      const seen = new Set<string>();
      const list: Student[] = [];
      for (const id of p.studentIds || []) {
        if (seen.has(id)) continue;
        seen.add(id);
        const s = studentMap.get(id);
        if (s && s.status !== "DELETED") list.push(s);
      }
      return list;
    };

    const getPrimaryClassName = (p: Parent): string => {
      const children = getActiveChildren(p);
      if (children.length === 0) return "";
      const clsNames = children
        .map((s) => s.className || (s.classId ? classMap[s.classId] : "") || "")
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
      return clsNames[0] || "";
    };

    const getPrimaryStudentName = (p: Parent): string => {
      const children = getActiveChildren(p);
      if (children.length === 0) return "";
      const names = children
        .map((s) => s.name || "")
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
      return names[0] || "";
    };

    const compareFatherName = (a: Parent, b: Parent) =>
      (a.fatherName || "").localeCompare(b.fatherName || "", undefined, {
        sensitivity: "base",
        numeric: true,
      });

    return [...parents].sort((a, b) => {
      switch (sortBy) {
        case "STUDENT_ASC": {
          const sA = getPrimaryStudentName(a);
          const sB = getPrimaryStudentName(b);
          if (!sA && sB) return 1;
          if (sA && !sB) return -1;
          const cmp = sA.localeCompare(sB, undefined, { sensitivity: "base", numeric: true });
          return cmp !== 0 ? cmp : compareFatherName(a, b);
        }
        case "CLASS_ASC": {
          const cA = getPrimaryClassName(a);
          const cB = getPrimaryClassName(b);
          if (!cA && cB) return 1;
          if (cA && !cB) return -1;
          const cmp = cA.localeCompare(cB, undefined, { sensitivity: "base", numeric: true });
          return cmp !== 0 ? cmp : compareFatherName(a, b);
        }
        case "NEWEST":
          return getTimestampMillis(b.createdAt) - getTimestampMillis(a.createdAt);
        case "OLDEST":
          return getTimestampMillis(a.createdAt) - getTimestampMillis(b.createdAt);
        case "PENDING_FIRST": {
          const pA = credMap[a.parentId]?.isPending ? 0 : 1;
          const pB = credMap[b.parentId]?.isPending ? 0 : 1;
          return pA !== pB ? pA - pB : compareFatherName(a, b);
        }
        default:
          return 0;
      }
    });
  }, [parents, students, classMap, credMap, sortBy]);

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-4 sm:space-y-6 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Parents & Guardians</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Manage parent profiles and linked students.</p>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or mobile..."
                className="pl-10 h-9 sm:h-10 rounded-xl border-border bg-card text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="hidden sm:block">
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as ParentSortOption)}>
                <SelectTrigger className="h-10 w-52 rounded-xl border-border bg-card text-sm">
                  <div className="flex items-center gap-2 truncate">
                    <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="Sort by" />
                  </div>
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {PARENT_SORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <PageSkeleton variant="list" />
          </div>
        ) : (
          <>
            <ParentTable
              data={sortedParents}
              students={students}
              classMap={classMap}
              credMap={credMap}
              sortBy={sortBy}
              onSortChange={setSortBy}
              onDelete={handleRequestDelete}
            />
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
