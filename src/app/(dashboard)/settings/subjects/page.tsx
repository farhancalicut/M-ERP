"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  ArrowRight,
  Loader2,
  BookOpen,
  Edit2,
  Archive,
  Trash2,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  MobileViewToggle,
  useMobileViewPreference,
} from "@/components/shared/MobileViewToggle";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Subject, Class } from "@/types/schema";
import { subjectService } from "@/features/academic/services/subjectService";
import { classService } from "@/features/academic/services/classService";
import { useAuthStore } from "@/stores/authStore";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { AppError } from "@/lib/errors/AppError";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SubjectForm } from "@/features/academic/components/SubjectForm";
import { SubjectFormData } from "@/features/academic/schemas/academicSchemas";
import { Status } from "@/types/enums";

export default function SubjectsPage() {
  const [data, setData] = useState<Subject[]>([]);
  const [mobileView, setMobileView] = useMobileViewPreference("subjects_mobile_view");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const { userData, madrassa } = useAuthStore();
  const router = useRouter();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [navigatingNext, setNavigatingNext] = useState(false);

  const loadData = async () => {
    if (!userData?.madrassaId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [subRes, classesRes] = await Promise.all([
        subjectService.getSubjects(userData.madrassaId, "ALL", undefined, 100),
        classService.getClasses(userData.madrassaId, "ACTIVE", undefined, 100),
      ]);
      setData(subRes.subjects);
      setClasses(classesRes.classes);
    } catch (error) {
      toast.error(
        error instanceof AppError
          ? error instanceof Error
            ? error.message
            : ""
          : "Failed to load subjects"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId]);

  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id as string, c.name])),
    [classes]
  );

  const handleArchive = async (sub: Subject) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    if (!confirm(`Are you sure you want to archive ${sub.name}?`)) return;

    try {
      await subjectService.archiveSubject(sub.id!, userData.madrassaId, userId);
      toast.success("Subject archived successfully");
      loadData();
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to archive subject");
    }
  };

  const handleDelete = async (sub: Subject) => {
    if (!userData?.madrassaId || !sub.id) return;
    if (!confirm(`Are you sure you want to permanently delete "${sub.name}"?`)) return;

    try {
      await subjectService.deleteSubject(sub.id, userData.madrassaId);
      toast.success("Subject deleted successfully");
      loadData();
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to delete subject");
    }
  };

  const handleFormSubmit = async (formData: SubjectFormData) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;

    try {
      setIsSubmitting(true);
      setFormError(undefined);

      if (editingSubject) {
        await subjectService.updateSubject(
          editingSubject.id as string,
          {
            name: formData.name,
            classIds: formData.classIds || [],
            defaultTotalMarks: formData.defaultTotalMarks,
            defaultPassMarks: formData.defaultPassMarks,
            madrassaId: editingSubject.madrassaId,
          },
          userId
        );
        toast.success("Subject updated successfully");
      } else {
        await subjectService.createSubject(
          {
            madrassaId: userData.madrassaId,
            name: formData.name,
            code: formData.code || "",
            displayOrder: formData.displayOrder || 0,
            classIds: formData.classIds || [],
            defaultTotalMarks: formData.defaultTotalMarks,
            defaultPassMarks: formData.defaultPassMarks,
            status: "ACTIVE" as Status,
          },
          userId
        );
        toast.success("Subject created successfully");
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      setFormError((err instanceof Error ? err.message : "") || "Failed to save subject");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderAssignedClassesSummary = (sub: Subject) => {
    const ids = sub.classIds || [];
    if (ids.length === 0) {
      return <span className="text-xs text-muted-foreground italic">No classes assigned</span>;
    }
    if (classes.length > 0 && classes.every((c) => c.id && ids.includes(c.id))) {
      return (
        <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold text-xs">
          All Classes ({classes.length})
        </Badge>
      );
    }
    const visibleIds = ids.slice(0, 3);
    const remaining = ids.length - visibleIds.length;
    return (
      <div className="flex flex-wrap items-center gap-1">
        {visibleIds.map((cid) => (
          <Badge key={cid} variant="secondary" className="text-xs font-medium">
            {classMap.get(cid) || cid}
          </Badge>
        ))}
        {remaining > 0 && (
          <Badge variant="outline" className="text-[11px] text-muted-foreground">
            +{remaining} more
          </Badge>
        )}
      </div>
    );
  };

  const columns: ColumnDef<Subject>[] = [
    {
      accessorKey: "name",
      header: "Subject Name",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0" />
          <span className="font-bold text-foreground">{row.original.name}</span>
        </div>
      ),
    },
    {
      id: "classes",
      header: "Assigned Classes",
      cell: ({ row }) => renderAssignedClassesSummary(row.original),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.original.status;
        const isActive = status === "ACTIVE";
        return (
          <Badge
            className={`text-xs font-semibold border-0 ${
              isActive
                ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {status}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const sub = row.original;
        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0 rounded-xl">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="rounded-xl">
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => {
                    setEditingSubject(sub);
                    setFormError(undefined);
                    setIsModalOpen(true);
                  }}
                >
                  <Edit2 className="mr-2 h-4 w-4" />
                  Edit Subject
                </DropdownMenuItem>
                {sub.status !== "ARCHIVED" && (
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => handleArchive(sub)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive cursor-pointer"
                  onClick={() => handleDelete(sub)}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Subjects</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Add subjects taught in your madrassa and choose which classes study them.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingSubject(null);
            setFormError(undefined);
            setIsModalOpen(true);
          }}
          className="w-full sm:w-auto h-10 px-5 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl shadow-xs"
        >
          <Plus className="mr-2 h-4 w-4 stroke-[2.5]" />
          New Subject
        </Button>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-[#ABC270]" />
          <p className="text-sm">Loading subjects...</p>
        </div>
      ) : (
        <>
          {/* Mobile View */}
          <div className="sm:hidden space-y-2.5">
            {data.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {data.length} subject{data.length === 1 ? "" : "s"}
                </span>
                <MobileViewToggle value={mobileView} onChange={setMobileView} />
              </div>
            )}

            {data.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground space-y-2">
                <p>No subjects added yet.</p>
                <p className="text-xs">
                  Tap <strong>New Subject</strong> to add your first subject.
                </p>
              </div>
            ) : mobileView === "list" ? (
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                {data.map((sub) => {
                  const sid = sub.id || sub.name;
                  const isActive = sub.status === "ACTIVE";
                  const isExpanded = !!expandedIds[sid];
                  const classCount = sub.classIds?.length || 0;
                  return (
                    <div key={sid} className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleExpand(sid)}
                        className="w-full flex items-center gap-2.5 text-left"
                      >
                        <BookOpen className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-semibold text-sm text-foreground truncate">{sub.name}</span>
                            <Badge
                              className={`text-[9px] font-semibold border-0 px-1.5 py-0 shrink-0 ${
                                isActive
                                  ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {sub.status}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                            {classCount === 0 ? "No classes assigned" : `${classCount} class${classCount === 1 ? "" : "es"}`}
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-border/60 space-y-2">
                          <div>{renderAssignedClassesSummary(sub)}</div>
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="flex-1 h-7 rounded-lg text-xs font-semibold"
                              onClick={() => {
                                setEditingSubject(sub);
                                setFormError(undefined);
                                setIsModalOpen(true);
                              }}
                            >
                              <Edit2 className="h-3 w-3 mr-1" /> Edit
                            </Button>
                            {sub.status !== "ARCHIVED" && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2.5 rounded-lg text-xs"
                                onClick={() => handleArchive(sub)}
                              >
                                <Archive className="h-3 w-3" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2.5 rounded-lg text-xs text-destructive hover:text-destructive"
                              onClick={() => handleDelete(sub)}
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
                {data.map((sub) => {
                const isActive = sub.status === "ACTIVE";
                return (
                  <div
                    key={sub.id}
                    className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0" />
                        <h3 className="font-bold text-base text-foreground">{sub.name}</h3>
                      </div>
                      <Badge
                        className={`text-[11px] font-semibold border-0 ${
                          isActive
                            ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {sub.status}
                      </Badge>
                    </div>

                    <div className="rounded-xl bg-muted/40 border border-border/50 px-3 py-2 space-y-1">
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Assigned Classes
                      </p>
                      {renderAssignedClassesSummary(sub)}
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 h-8 rounded-xl text-xs font-semibold"
                        onClick={() => {
                          setEditingSubject(sub);
                          setFormError(undefined);
                          setIsModalOpen(true);
                        }}
                      >
                        <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                        Edit
                      </Button>
                      {sub.status !== "ARCHIVED" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-3 rounded-xl text-xs"
                          onClick={() => handleArchive(sub)}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-3 rounded-xl text-xs text-destructive hover:text-destructive"
                        onClick={() => handleDelete(sub)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
              </div>
            )}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block bg-card text-card-foreground rounded-2xl border border-border shadow-xs p-4">
            <DataTable
              columns={columns}
              data={data}
              searchKey="name"
              searchPlaceholder="Search subjects..."
            />
          </div>
        </>
      )}

      {/* Create / Edit Subject Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingSubject ? "Edit Subject" : "Add New Subject"}</DialogTitle>
            <DialogDescription>
              {editingSubject
                ? "Update the subject name or assigned classes."
                : "Enter a subject name and select which classes study it."}
            </DialogDescription>
          </DialogHeader>
          <SubjectForm
            classes={classes}
            onSubmit={handleFormSubmit}
            isSubmitting={isSubmitting}
            error={formError}
            defaultValues={
              editingSubject
                ? {
                    name: editingSubject.name,
                    ...(editingSubject.code ? { code: editingSubject.code } : {}),
                    displayOrder: editingSubject.displayOrder,
                    classIds: editingSubject.classIds || [],
                    defaultTotalMarks: editingSubject.defaultTotalMarks,
                    defaultPassMarks: editingSubject.defaultPassMarks,
                  }
                : undefined
            }
          />
        </DialogContent>
      </Dialog>

      {userData?.madrassaId && madrassa?.isSetupComplete === false && (
        <div className="flex justify-end mt-8 pt-4 border-t">
          <Button
            type="button"
            onClick={() => {
              setNavigatingNext(true);
              router.push("/settings/grades");
            }}
            disabled={navigatingNext}
            className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl"
          >
            {navigatingNext ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {navigatingNext ? "Loading..." : "Save & Continue"}{" "}
            {!navigatingNext && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}
