"use client";

import { useEffect, useMemo, useState } from "react";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { classService } from "@/features/academic/services/classService";
import { subjectService } from "@/features/academic/services/subjectService";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { Eye, Plus, BookOpen, Loader2, Edit2, Lock, Unlock, Search, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import {
  MobileViewToggle,
  useMobileViewPreference,
} from "@/components/shared/MobileViewToggle";
import Link from "next/link";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/utils/date";
import { toast } from "sonner";

export default function HomeworkListPage() {
  const { userData, currentAcademicYear } = useAuthStore();
  const [homeworks, setHomeworks] = useState<any[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "CLOSED">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useMobileViewPreference("homework_mobile_view");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  useEffect(() => {
    if (userData?.madrassaId && currentAcademicYear?.id) {
      Promise.all([
        homeworkService.getHomeworks(userData.madrassaId, currentAcademicYear.id),
        classService.getClasses(userData.madrassaId, "ALL", undefined, 200),
        subjectService.getSubjects(userData.madrassaId, "ALL", undefined, 200),
      ])
        .then(([hwRes, clsRes, subRes]) => {
          const cMap: Record<string, string> = {};
          const clsList: { id: string; name: string }[] = [];
          clsRes.classes.forEach((c) => {
            if (c.id) {
              cMap[c.id] = c.name;
              if (userData.role !== "TEACHER" || userData.assignedClassIds?.includes(c.id)) {
                clsList.push({ id: c.id, name: c.name });
              }
            }
          });

          const sMap: Record<string, string> = {};
          const subList: { id: string; name: string }[] = [];
          subRes.subjects.forEach((s) => {
            if (s.id) {
              sMap[s.id] = s.name;
              subList.push({ id: s.id, name: s.name });
            }
          });

          let rawHomeworks = hwRes.homeworks;
          if (userData.role === "TEACHER") {
            const assignedIds = userData.assignedClassIds || [];
            rawHomeworks = rawHomeworks.filter((h) => assignedIds.includes(h.classId));
          }

          const enrichedHomeworks = rawHomeworks.map((hw) => ({
            ...hw,
            className: cMap[hw.classId] || "Unknown Class",
            subjectName: sMap[hw.subjectId] || "Unknown Subject",
          }));

          setClasses(clsList);
          setSubjects(subList);
          setHomeworks(enrichedHomeworks);
          setLoading(false);
        })
        .catch(() => {
          toast.error("Failed to load homeworks");
          setLoading(false);
        });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData, currentAcademicYear?.id]);

  const filteredHomeworks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return homeworks.filter((hw) => {
      if (classFilter !== "ALL" && hw.classId !== classFilter) return false;
      if (subjectFilter !== "ALL" && hw.subjectId !== subjectFilter) return false;
      if (statusFilter !== "ALL" && hw.status !== statusFilter) return false;
      if (q) {
        const matchTitle = (hw.title || "").toLowerCase().includes(q);
        const matchClass = (hw.className || "").toLowerCase().includes(q);
        const matchSubject = (hw.subjectName || "").toLowerCase().includes(q);
        if (!matchTitle && !matchClass && !matchSubject) return false;
      }
      return true;
    });
  }, [homeworks, searchTerm, classFilter, subjectFilter, statusFilter]);

  const handleToggleStatus = async (hw: any) => {
    const userId = userData?.id || userData?.uid || "SYSTEM";
    const nextStatus = hw.status === "CLOSED" ? "PUBLISHED" : "CLOSED";
    setBusyId(hw.id);
    try {
      await homeworkService.updateStatus(hw.id, nextStatus, userId);
      setHomeworks((prev) =>
        prev.map((item) => (item.id === hw.id ? { ...item, status: nextStatus } : item))
      );
      toast.success(
        nextStatus === "CLOSED" ? "Homework closed for submissions" : "Homework reopened"
      );
    } catch {
      toast.error("Failed to update status");
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm("Are you sure you want to remove this homework from active list?")) return;
    const userId = userData?.id || userData?.uid || "SYSTEM";
    setBusyId(id);
    try {
      await homeworkService.updateStatus(id, "ARCHIVED", userId);
      setHomeworks((prev) => prev.filter((h) => h.id !== id));
      toast.success("Homework archived");
    } catch {
      toast.error("Failed to archive homework");
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => (
        <div className="min-w-[160px]">
          <div className="font-semibold text-foreground">{row.original.title}</div>
          <div className="text-xs text-muted-foreground">
            Assigned: {formatDate(row.original.assignedDate)}
          </div>
        </div>
      ),
    },
    {
      header: "Class",
      accessorKey: "className",
      cell: ({ row }: any) => <div>{row.original.className}</div>,
    },
    {
      header: "Subject",
      accessorKey: "subjectName",
      cell: ({ row }: any) => <div>{row.original.subjectName}</div>,
    },
    {
      header: "Due Date",
      accessorKey: "dueDate",
      cell: ({ row }: any) => formatDate(row.original.dueDate),
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }: any) => (
        <Badge
          variant={
            row.original.status === "PUBLISHED"
              ? "success"
              : row.original.status === "CLOSED"
                ? "warning"
                : ("default" as any)
          }
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      header: "Actions",
      id: "actions",
      cell: ({ row }: any) => {
        const hw = row.original;
        const isBusy = busyId === hw.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button variant="outline" size="sm" asChild className="h-8 text-xs rounded-lg">
              <Link href={`/homework/${hw.id}`}>
                <Eye className="mr-1.5 h-3.5 w-3.5" /> Submissions
              </Link>
            </Button>
            <Button variant="outline" size="sm" asChild className="h-8 px-2.5 text-xs rounded-lg" title="Edit Homework">
              <Link href={`/homework/${hw.id}/edit`}>
                <Edit2 className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => handleToggleStatus(hw)}
              className="h-8 px-2.5 text-xs rounded-lg"
              title={hw.status === "CLOSED" ? "Reopen Homework" : "Close Submissions"}
            >
              {hw.status === "CLOSED" ? (
                <Unlock className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-amber-600" />
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => handleArchive(hw.id)}
              className="h-8 px-2.5 text-xs rounded-lg text-destructive hover:text-destructive"
              title="Archive Homework"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      },
    },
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
    <div className="space-y-5 pb-12 max-w-7xl mx-auto">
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
        <Button
          asChild
          className="self-start sm:self-auto font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] rounded-xl shadow-xs min-h-[42px] px-4"
        >
          <Link href="/homework/new">
            <Plus className="mr-2 h-4 w-4" /> Create Homework
          </Link>
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 bg-card p-3 sm:p-3.5 rounded-2xl border border-border">
        <div className="relative col-span-2 sm:col-span-1">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, class, subject..."
            className="pl-9 h-9 rounded-xl text-sm"
          />
        </div>

        <Select value={classFilter} onValueChange={setClassFilter}>
          <SelectTrigger className="h-9 rounded-xl text-xs sm:text-sm">
            <SelectValue placeholder="All Classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Classes</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={subjectFilter} onValueChange={setSubjectFilter}>
          <SelectTrigger className="h-9 rounded-xl text-xs sm:text-sm">
            <SelectValue placeholder="All Subjects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Subjects</SelectItem>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as "ALL" | "PUBLISHED" | "CLOSED")}
        >
          <SelectTrigger className="h-9 rounded-xl text-xs sm:text-sm col-span-2 sm:col-span-1">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Active &amp; Closed</SelectItem>
            <SelectItem value="PUBLISHED">Published Only</SelectItem>
            <SelectItem value="CLOSED">Closed Only</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Mobile Toolbar + Card/List View */}
      <div className="sm:hidden space-y-2.5">
        {filteredHomeworks.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {filteredHomeworks.length} assignment{filteredHomeworks.length === 1 ? "" : "s"}
            </span>
            <MobileViewToggle value={mobileView} onChange={setMobileView} />
          </div>
        )}

        {filteredHomeworks.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground bg-card border rounded-2xl">
            No homework found matching your filters.
          </div>
        ) : mobileView === "list" ? (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            {filteredHomeworks.map((hw) => {
              const isExpanded = !!expandedIds[hw.id];
              return (
                <div key={hw.id} className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(hw.id)}
                    className="w-full flex items-center gap-2.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-foreground truncate">{hw.title}</span>
                        <Badge
                          variant={(hw.status === "PUBLISHED" ? "success" : "warning") as any}
                          className="text-[9px] px-1.5 py-0 shrink-0"
                        >
                          {hw.status}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {hw.className} · {hw.subjectName} · Due {formatDate(hw.dueDate)}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 pt-2.5 border-t border-border/60 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>Assigned: {formatDate(hw.assignedDate)}</span>
                        <span className="font-semibold text-foreground">Due: {formatDate(hw.dueDate)}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" asChild className="flex-1 h-7 text-xs rounded-lg">
                          <Link href={`/homework/${hw.id}`}>
                            <Eye className="mr-1 h-3 w-3" /> Submissions
                          </Link>
                        </Button>
                        <Button variant="outline" size="sm" asChild className="h-7 px-2 text-xs rounded-lg">
                          <Link href={`/homework/${hw.id}/edit`}>
                            <Edit2 className="h-3 w-3" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === hw.id}
                          onClick={() => handleToggleStatus(hw)}
                          className="h-7 px-2 text-xs rounded-lg"
                        >
                          {hw.status === "CLOSED" ? (
                            <Unlock className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Lock className="h-3 w-3 text-amber-600" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === hw.id}
                          onClick={() => handleArchive(hw.id)}
                          className="h-7 px-2 text-xs rounded-lg text-destructive hover:text-destructive"
                          aria-label="Delete homework"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filteredHomeworks.map((hw) => (
            <div key={hw.id} className="p-4 rounded-2xl border bg-card space-y-3 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-base text-foreground leading-snug">{hw.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {hw.className} · {hw.subjectName}
                  </p>
                </div>
                <Badge variant={hw.status === "PUBLISHED" ? "success" : "warning" as any}>
                  {hw.status}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
                <span>Assigned: {formatDate(hw.assignedDate)}</span>
                <span className="font-semibold text-foreground">Due: {formatDate(hw.dueDate)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="outline" size="sm" asChild className="flex-1 h-8 text-xs rounded-xl">
                  <Link href={`/homework/${hw.id}`}>
                    <Eye className="mr-1.5 h-3.5 w-3.5" /> Submissions
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs rounded-xl">
                  <Link href={`/homework/${hw.id}/edit`}>
                    <Edit2 className="mr-1 h-3.5 w-3.5" /> Edit
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyId === hw.id}
                  onClick={() => handleToggleStatus(hw)}
                  className="h-8 px-2.5 text-xs rounded-xl"
                  title={hw.status === "CLOSED" ? "Reopen Homework" : "Close Submissions"}
                >
                  {hw.status === "CLOSED" ? (
                    <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-amber-600" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busyId === hw.id}
                  onClick={() => handleArchive(hw.id)}
                  className="h-8 px-2.5 text-xs rounded-xl text-destructive hover:text-destructive"
                  title="Archive Homework"
                  aria-label="Delete homework"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
          </div>
        )}
      </div>

      {/* Desktop DataTable */}
      <div className="hidden sm:block bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
        <DataTable columns={columns} data={filteredHomeworks} hideActions={true} />
      </div>
    </div>
  );
}
