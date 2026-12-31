"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  ArrowRight,
  Loader2,
  Users,
  UserCheck,
  Edit2,
  Archive,
  Trash2,
  MoreHorizontal,
  GraduationCap,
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
import { Class, AcademicYear, User } from "@/types/schema";
import { classService } from "@/features/academic/services/classService";
import { useAuthStore } from "@/stores/authStore";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { AppError } from "@/lib/errors/AppError";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { staffService } from "@/features/staff/services/staffService";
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
import { ClassForm } from "@/features/academic/components/ClassForm";
import { ClassFormData } from "@/features/academic/schemas/academicSchemas";
import { STANDARD_CLASSES } from "@/constants/academic";
import { Status } from "@/types/enums";
import { deleteField } from "firebase/firestore";

export default function ClassesPage() {
  const [data, setData] = useState<Class[]>([]);
  const [mobileView, setMobileView] = useMobileViewPreference("classes_mobile_view");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  const [loading, setLoading] = useState(true);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [teachers, setTeachers] = useState<Record<string, User>>({});
  const { userData, madrassa, currentAcademicYear } = useAuthStore();
  const [selectedYearId, setSelectedYearId] = useState<string>(currentAcademicYear?.id || "");
  const router = useRouter();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string>();
  const [navigatingNext, setNavigatingNext] = useState(false);

  useEffect(() => {
    if (!selectedYearId && currentAcademicYear?.id) {
      setSelectedYearId(currentAcademicYear.id);
    }
  }, [currentAcademicYear, selectedYearId]);

  useEffect(() => {
    const fetchYears = async () => {
      if (!userData?.madrassaId) return;
      try {
        const [res, staff] = await Promise.all([
          academicYearService.getAcademicYears(userData.madrassaId, "ALL", undefined, 50),
          staffService.getStaffMembers(userData.madrassaId),
        ]);

        setAcademicYears(res.years);

        const teacherMap: Record<string, User> = {};
        staff.forEach((s) => {
          const sId = s.uid || s.id;
          if (sId) teacherMap[sId] = s;
        });
        setTeachers(teacherMap);

        if (!selectedYearId && res.years.length > 0) {
          const activeYear = res.years.find((y) => y.status === "ACTIVE") || res.years[0];
          setSelectedYearId(activeYear!.id as string);
        }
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
      const res = await classService.getClasses(userData.madrassaId, "ALL", undefined, 200);
      setData(res.classes);
    } catch (error) {
      toast.error(
        error instanceof AppError
          ? error instanceof Error
            ? error.message
            : ""
          : "Failed to load classes"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, selectedYearId]);

  const handleArchive = async (cls: Class) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    if (!confirm(`Are you sure you want to archive ${cls.name}?`)) return;

    try {
      await classService.archiveClass(cls.id as string, userData.madrassaId, userId);
      toast.success("Class archived successfully");
      loadData();
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to archive class");
    }
  };

  const handleDelete = async (cls: Class) => {
    if (!userData?.madrassaId) return;
    if (
      !confirm(
        `WARNING: Are you sure you want to permanently delete ${cls.name}? This action cannot be undone.`
      )
    )
      return;

    try {
      await classService.deleteClass(cls.id as string, userData.madrassaId);
      toast.success("Class deleted successfully");
      loadData();
    } catch (error: unknown) {
      toast.error((error instanceof Error ? error.message : "") || "Failed to delete class");
    }
  };

  const handleFormSubmit = async (formData: ClassFormData) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    if (!selectedYearId) {
      setFormError("No academic year selected");
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError(undefined);

      const stdClass = STANDARD_CLASSES.find((c) => c.id === formData.globalClassId);
      if (!stdClass) {
        setFormError("Invalid class selected");
        return;
      }

      let computedName = stdClass.name;
      if (formData.division && formData.division.trim().length > 0) {
        computedName = `${stdClass.name} - ${formData.division.trim().toUpperCase()}`;
      }

      if (editingClass) {
        const updateData: Partial<Class> = {
          globalClassId: formData.globalClassId,
          division: formData.division || "",
          name: computedName,
          displayOrder: formData.displayOrder,
          isAlumni: formData.isAlumni || false,
          classTeacherId:
            formData.classTeacherId || (deleteField() as unknown as string),
        };
        await classService.updateClass(editingClass.id as string, updateData, userId);
        toast.success("Class updated successfully");
      } else {
        const payload: Record<string, unknown> = {
          madrassaId: userData.madrassaId,
          globalClassId: formData.globalClassId,
          division: formData.division || "",
          name: computedName,
          displayOrder: formData.displayOrder,
          currentStrength: 0,
          isAlumni: formData.isAlumni || false,
          status: "ACTIVE" as Status,
        };
        if (formData.classTeacherId) {
          payload.classTeacherId = formData.classTeacherId;
        }
        await classService.createClass(payload as unknown as Parameters<typeof classService.createClass>[0], userId);
        toast.success("Class created successfully");
      }

      setIsModalOpen(false);
      loadData();
    } catch (err: unknown) {
      setFormError((err instanceof Error ? err.message : "") || "Failed to save class");
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns: ColumnDef<Class>[] = [
    {
      accessorKey: "name",
      header: "Class Name",
      cell: ({ row }) => {
        const cls = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">{cls.name}</span>
            {cls.isAlumni && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0 border-[#FEC868]/60 text-[#473C33] dark:text-[#FEC868]"
              >
                <GraduationCap className="h-3 w-3 mr-1" />
                Alumni
              </Badge>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "currentStrength",
      header: "Students",
      cell: ({ row }) => (
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Users className="h-3.5 w-3.5 text-muted-foreground" />
          {row.original.currentStrength || 0}
        </span>
      ),
    },
    {
      id: "classTeacher",
      header: "Class Teacher",
      cell: ({ row }) => {
        const teacherId = row.original.classTeacherId;
        const allocated = teacherId ? teachers[teacherId] : undefined;
        if (!allocated) {
          return <span className="text-xs text-muted-foreground italic">Not assigned</span>;
        }
        return (
          <div className="flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270] shrink-0" />
            <span className="font-medium text-sm">{allocated.displayName}</span>
            {allocated.role === "PRINCIPAL" && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-semibold">
                Principal
              </Badge>
            )}
          </div>
        );
      },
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
        const cls = row.original;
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
                    setEditingClass(cls);
                    setFormError(undefined);
                    setIsModalOpen(true);
                  }}
                >
                  <Edit2 className="mr-2 h-4 w-4" />
                  Edit Class
                </DropdownMenuItem>
                {cls.status !== "ARCHIVED" && (
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => handleArchive(cls)}
                  >
                    <Archive className="mr-2 h-4 w-4" />
                    Archive
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive cursor-pointer"
                  onClick={() => handleDelete(cls)}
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

  const exportData = useMemo(
    () =>
      data.map((cls) => ({
        "Class Name": cls.name,
        "Students": cls.currentStrength || 0,
        "Class Teacher":
          cls.classTeacherId && teachers[cls.classTeacherId]
            ? teachers[cls.classTeacherId]?.displayName
            : "None",
        Status: cls.status,
      })),
    [data, teachers]
  );

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Classes</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Create classes, manage sections, and allocate class teachers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select value={selectedYearId || ""} onValueChange={setSelectedYearId}>
            <SelectTrigger className="w-full sm:w-[220px] h-10 rounded-xl bg-card border-border">
              <SelectValue placeholder="Select Academic Year" />
            </SelectTrigger>
            <SelectContent>
              {academicYears.map((yr) => (
                <SelectItem key={yr.id} value={yr.id as string}>
                  {yr.name} ({yr.status})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            disabled={!selectedYearId}
            onClick={() => {
              setEditingClass(null);
              setFormError(undefined);
              setIsModalOpen(true);
            }}
            className="w-full sm:w-auto h-10 px-5 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl shadow-xs"
          >
            <Plus className="mr-2 h-4 w-4 stroke-[2.5]" />
            New Class
          </Button>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-card p-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-[#ABC270]" />
          <p className="text-sm">Loading classes...</p>
        </div>
      ) : !selectedYearId ? (
        <div className="rounded-2xl border border-border bg-card p-12 text-center text-muted-foreground text-sm">
          Please create or select an academic year first.
        </div>
      ) : (
        <>
          {/* Mobile Class View */}
          <div className="sm:hidden space-y-2.5">
            {data.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {data.length} class{data.length === 1 ? "" : "es"}
                </span>
                <MobileViewToggle value={mobileView} onChange={setMobileView} />
              </div>
            )}

            {data.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                No classes created yet. Tap <strong>New Class</strong> to add your first class.
              </div>
            ) : mobileView === "list" ? (
              <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
                {data.map((cls) => {
                  const cid = cls.id || cls.name;
                  const allocated = cls.classTeacherId ? teachers[cls.classTeacherId] : undefined;
                  const isActive = cls.status === "ACTIVE";
                  const isExpanded = !!expandedIds[cid];
                  return (
                    <div key={cid} className="px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleExpand(cid)}
                        className="w-full flex items-center gap-2.5 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-semibold text-sm text-foreground truncate">{cls.name}</span>
                            {cls.isAlumni && (
                              <Badge variant="outline" className="text-[9px] px-1.5 py-0 shrink-0">Alumni</Badge>
                            )}
                            <Badge
                              className={`text-[9px] font-semibold border-0 px-1.5 py-0 shrink-0 ${
                                isActive
                                  ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {cls.status}
                            </Badge>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                            {cls.currentStrength || 0} student(s) · {allocated ? allocated.displayName : "No teacher"}
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-border/60 flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 h-7 rounded-lg text-xs font-semibold"
                            onClick={() => {
                              setEditingClass(cls);
                              setFormError(undefined);
                              setIsModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3 w-3 mr-1" /> Edit
                          </Button>
                          {cls.status !== "ARCHIVED" && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 rounded-lg text-xs"
                              onClick={() => handleArchive(cls)}
                            >
                              <Archive className="h-3 w-3" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2.5 rounded-lg text-xs text-destructive hover:text-destructive"
                            onClick={() => handleDelete(cls)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {data.map((cls) => {
                const allocated = cls.classTeacherId ? teachers[cls.classTeacherId] : undefined;
                const isActive = cls.status === "ACTIVE";
                return (
                  <div
                    key={cls.id}
                    className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-bold text-base text-foreground">{cls.name}</h3>
                          {cls.isAlumni && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              Alumni
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" />
                          <span>{cls.currentStrength || 0} student(s)</span>
                        </p>
                      </div>

                      <Badge
                        className={`text-[11px] font-semibold border-0 ${
                          isActive
                            ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {cls.status}
                      </Badge>
                    </div>

                    <div className="rounded-xl bg-muted/40 border border-border/50 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">Class Teacher:</span>
                      {allocated ? (
                        <span className="font-semibold text-foreground flex items-center gap-1">
                          {allocated.displayName}
                          {allocated.role === "PRINCIPAL" && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              Principal
                            </Badge>
                          )}
                        </span>
                      ) : (
                        <span className="italic text-muted-foreground">Not assigned</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 h-8 rounded-xl text-xs font-semibold"
                        onClick={() => {
                          setEditingClass(cls);
                          setFormError(undefined);
                          setIsModalOpen(true);
                        }}
                      >
                        <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                        Edit
                      </Button>
                      {cls.status !== "ARCHIVED" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 px-3 rounded-xl text-xs"
                          onClick={() => handleArchive(cls)}
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-3 rounded-xl text-xs text-destructive hover:text-destructive"
                        onClick={() => handleDelete(cls)}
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
              searchPlaceholder="Search classes..."
              exportFilename="Classes_Report"
              exportData={exportData}
            />
          </div>
        </>
      )}

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>{editingClass ? "Edit Class" : "Create New Class"}</DialogTitle>
            <DialogDescription>
              {editingClass
                ? "Update class details and class teacher assignment."
                : "Select a class, optional division, and assign a class teacher or principal."}
            </DialogDescription>
          </DialogHeader>
          <ClassForm
            onSubmit={handleFormSubmit}
            isSubmitting={isSubmitting}
            error={formError}
            defaultValues={
              editingClass
                ? {
                    globalClassId: editingClass.globalClassId || "",
                    division: editingClass.division || "",
                    displayOrder: editingClass.displayOrder,
                    isAlumni: editingClass.isAlumni || false,
                    ...(editingClass.classTeacherId
                      ? { classTeacherId: editingClass.classTeacherId }
                      : {}),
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
              router.push("/settings/subjects");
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
