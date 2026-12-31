"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Exam, ExamSubject, Class, Subject } from "@/types/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check, Loader2, BookOpen, AlertTriangle, Sparkles, CalendarDays, Users, Search } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import Link from "next/link";
import { useAuthStore } from "@/stores/authStore";
import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";
import { isValidRollNumber, sortStudentsByRoll } from "@/features/students/utils/rollNumberUtils";

export interface ExamFormValues {
  name: string;
  examType: Exam["examType"];
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED";
  classIds: string[];
  includeCE: boolean;
  maxCEMarks: number;
  classSubjects: Record<string, ExamSubject[]>;
  selectedStudentIds?: Record<string, string[]> | undefined;
}

interface ExamFormProps {
  initialData?: Exam;
  classes: Class[];
  subjects: Subject[];
  onSubmit: (data: ExamFormValues) => Promise<void>;
  isSubmitting: boolean;
  disabled?: boolean;
}

const EXAM_TYPE_OPTIONS: { value: Exam["examType"]; label: string }[] = [
  { value: "Monthly", label: "Monthly Test" },
  { value: "Unit Test", label: "Unit Test" },
  { value: "Quarterly", label: "Quarterly" },
  { value: "First Term", label: "First Term" },
  { value: "Half-Yearly", label: "Half-Yearly" },
  { value: "Second Term", label: "Second Term" },
  { value: "Model Exam", label: "Model Exam" },
  { value: "Final", label: "Final Exam (Annual)" },
  { value: "Public Exam", label: "Public / Board Exam" },
  { value: "Supplementary", label: "Supplementary / Re-Exam" },
];

export function ExamForm({
  initialData,
  classes,
  subjects,
  onSubmit,
  isSubmitting,
  disabled,
}: ExamFormProps) {
  const buildDefaultClassSubjects = (classId: string): ExamSubject[] => {
    return subjects
      .filter((sub) => Array.isArray(sub.classIds) && sub.classIds.includes(classId))
      .map((sub) => ({
        subjectName: sub.name,
        totalMarks: sub.defaultTotalMarks || 100,
        passMarks: sub.defaultPassMarks || 35,
      }));
  };

  const [classSubjectsMap, setClassSubjectsMap] = useState<Record<string, ExamSubject[]>>(() => {
    const initial: Record<string, ExamSubject[]> = {};
    const initialIds = initialData?.classIds || [];
    initialIds.forEach((cid) => {
      const saved = initialData?.classSubjects?.[cid];
      if (saved && saved.length > 0) {
        initial[cid] = saved.map((s) => ({ ...s }));
      } else {
        initial[cid] = buildDefaultClassSubjects(cid);
      }
    });
    return initial;
  });

  const [activeClassTab, setActiveClassTab] = useState<string>(
    () => initialData?.classIds?.[0] || ""
  );
  const [bulkTotal, setBulkTotal] = useState<number>(100);
  const [bulkPass, setBulkPass] = useState<number>(35);
  const { userData } = useAuthStore();
  const [showSchedule, setShowSchedule] = useState<boolean>(() =>
    Boolean(
      initialData &&
        Object.values(initialData.classSubjects || {})
          .flat()
          .some((s) => Boolean(s.examDate || s.startTime || s.endTime))
    )
  );

  // Per-class optional student eligibility (empty/omitted = ALL students in class)
  const [eligibilityMode, setEligibilityMode] = useState<Record<string, "ALL" | "SELECTED">>(() => {
    const mode: Record<string, "ALL" | "SELECTED"> = {};
    const saved = initialData?.selectedStudentIds || {};
    Object.keys(saved).forEach((cid) => {
      if (Array.isArray(saved[cid]) && saved[cid]!.length > 0) {
        mode[cid] = "SELECTED";
      }
    });
    return mode;
  });
  const [selectedStudentsMap, setSelectedStudentsMap] = useState<Record<string, string[]>>(() => {
    const copy: Record<string, string[]> = {};
    const saved = initialData?.selectedStudentIds || {};
    Object.keys(saved).forEach((cid) => {
      if (Array.isArray(saved[cid]) && saved[cid]!.length > 0) {
        copy[cid] = [...saved[cid]!];
      }
    });
    return copy;
  });
  const [classRosterCache, setClassRosterCache] = useState<Record<string, Student[]>>({});
  const [loadingRosterFor, setLoadingRosterFor] = useState<string | null>(null);
  const [studentSearch, setStudentSearch] = useState("");

  const loadClassRoster = async (classId: string) => {
    if (!userData?.madrassaId || classRosterCache[classId]) return;
    setLoadingRosterFor(classId);
    try {
      const res = await studentService.searchStudents(
        userData.madrassaId,
        { classId, status: "ACTIVE" },
        500
      );
      const sorted = sortStudentsByRoll(res.students);
      setClassRosterCache((prev) => ({ ...prev, [classId]: sorted }));
    } catch {
      toast.error("Failed to load students for this class");
    } finally {
      setLoadingRosterFor((prev) => (prev === classId ? null : prev));
    }
  };

  // Preload rosters when editing an exam that already uses Selected Students Only
  useEffect(() => {
    if (!userData?.madrassaId) return;
    const saved = initialData?.selectedStudentIds || {};
    Object.keys(saved).forEach((cid) => {
      if (Array.isArray(saved[cid]) && saved[cid]!.length > 0 && !classRosterCache[cid]) {
        loadClassRoster(cid);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, initialData?.id]);

  // Load roster whenever switching active tab to a class in SELECTED mode
  useEffect(() => {
    if (activeClassTab && eligibilityMode[activeClassTab] === "SELECTED") {
      loadClassRoster(activeClassTab);
    }
    setStudentSearch("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClassTab]);

  const handleEligibilityModeChange = (classId: string, mode: "ALL" | "SELECTED") => {
    setEligibilityMode((prev) => ({ ...prev, [classId]: mode }));
    if (mode === "SELECTED") {
      loadClassRoster(classId);
    }
  };

  const toggleStudentSelection = (classId: string, studentId: string) => {
    setSelectedStudentsMap((prev) => {
      const current = prev[classId] || [];
      const exists = current.includes(studentId);
      const updated = exists
        ? current.filter((id) => id !== studentId)
        : [...current, studentId];
      return { ...prev, [classId]: updated };
    });
  };

  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ExamFormValues>({
    defaultValues: {
      name: initialData?.name || "",
      examType: initialData?.examType || "Monthly",
      startDate: initialData?.startDate
        ? format(initialData.startDate.toDate(), "yyyy-MM-dd")
        : format(new Date(), "yyyy-MM-dd"),
      endDate: initialData?.endDate
        ? format(initialData.endDate.toDate(), "yyyy-MM-dd")
        : format(new Date(), "yyyy-MM-dd"),
      status: initialData?.status || "ACTIVE",
      classIds: initialData?.classIds || [],
      includeCE: initialData?.includeCE || false,
      maxCEMarks: initialData?.maxCEMarks || 20,
      classSubjects: initialData?.classSubjects || {},
    },
  });

  const selectedClassIds = watch("classIds");
  const includeCE = watch("includeCE");
  const maxCEMarks = watch("maxCEMarks") || 0;

  // Keep activeClassTab valid whenever selectedClassIds changes
  useEffect(() => {
    if (selectedClassIds.length === 0) {
      if (activeClassTab) setActiveClassTab("");
      return;
    }
    if (!activeClassTab || !selectedClassIds.includes(activeClassTab)) {
      setActiveClassTab(selectedClassIds[0] || "");
    }
  }, [selectedClassIds, activeClassTab]);

  // Ensure any newly selected class has initialized subject marks
  const ensureClassesInitialized = (ids: string[]) => {
    setClassSubjectsMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const cid of ids) {
        if (!next[cid]) {
          next[cid] = buildDefaultClassSubjects(cid);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  };

  const toggleClass = (classId: string, onChange: (val: string[]) => void) => {
    if (selectedClassIds.includes(classId)) {
      onChange(selectedClassIds.filter((id) => id !== classId));
    } else {
      const updated = [...selectedClassIds, classId];
      ensureClassesInitialized([classId]);
      onChange(updated);
    }
  };

  const activeClassSubjectsMaster = useMemo(() => {
    if (!activeClassTab) return [];
    const masterForClass = subjects.filter(
      (sub) => Array.isArray(sub.classIds) && sub.classIds.includes(activeClassTab)
    );
    const savedForClass = classSubjectsMap[activeClassTab] || [];
    const masterNames = new Set(masterForClass.map((m) => m.name));

    // Include any saved subject names even if later unlinked from master subjects
    const extraSaved = savedForClass
      .filter((s) => !masterNames.has(s.subjectName))
      .map((s) => ({
        name: s.subjectName,
        defaultTotalMarks: s.totalMarks,
        defaultPassMarks: s.passMarks,
      }));

    return [
      ...masterForClass.map((m) => ({
        name: m.name,
        defaultTotalMarks: m.defaultTotalMarks || 100,
        defaultPassMarks: m.defaultPassMarks || 35,
      })),
      ...extraSaved,
    ];
  }, [activeClassTab, subjects, classSubjectsMap]);

  const toggleSubjectIncluded = (
    classId: string,
    subjectName: string,
    defaultTotal: number,
    defaultPass: number,
    checked: boolean
  ) => {
    setClassSubjectsMap((prev) => {
      const currentList = prev[classId] || [];
      if (checked) {
        if (currentList.some((s) => s.subjectName === subjectName)) return prev;
        return {
          ...prev,
          [classId]: [
            ...currentList,
            { subjectName, totalMarks: defaultTotal, passMarks: defaultPass },
          ],
        };
      }
      return {
        ...prev,
        [classId]: currentList.filter((s) => s.subjectName !== subjectName),
      };
    });
  };

  const updateSubjectMark = (
    classId: string,
    subjectName: string,
    field: "totalMarks" | "passMarks",
    value: number
  ) => {
    const cleanVal = Number.isNaN(value) ? 0 : Math.max(0, value);
    setClassSubjectsMap((prev) => {
      const currentList = prev[classId] || [];
      return {
        ...prev,
        [classId]: currentList.map((s) =>
          s.subjectName === subjectName ? { ...s, [field]: cleanVal } : s
        ),
      };
    });
  };

  const updateSubjectSchedule = (
    classId: string,
    subjectName: string,
    field: "examDate" | "startTime" | "endTime",
    value: string
  ) => {
    setClassSubjectsMap((prev) => {
      const currentList = prev[classId] || [];
      return {
        ...prev,
        [classId]: currentList.map((s) =>
          s.subjectName === subjectName ? { ...s, [field]: value } : s
        ),
      };
    });
  };

  const handleApplyBulkMarks = () => {
    if (selectedClassIds.length === 0) {
      toast.error("Please select at least one class first.");
      return;
    }
    if (!bulkTotal || bulkTotal < 1) {
      toast.error("Max Marks must be at least 1.");
      return;
    }
    const maxPossible = bulkTotal + (includeCE ? maxCEMarks : 0);
    if (bulkPass < 0 || bulkPass > maxPossible) {
      toast.error(`Pass Marks must be between 0 and ${maxPossible}.`);
      return;
    }

    setClassSubjectsMap((prev) => {
      const next = { ...prev };
      for (const cid of selectedClassIds) {
        const existing = next[cid] || buildDefaultClassSubjects(cid);
        next[cid] = existing.map((sub) => ({
          ...sub,
          totalMarks: bulkTotal,
          passMarks: bulkPass,
        }));
      }
      return next;
    });
    toast.success("Updated marks for all selected subjects.");
  };

  const handleFormSubmit = async (data: ExamFormValues) => {
    if (data.endDate < data.startDate) {
      toast.error("End Date cannot be earlier than Start Date.");
      return;
    }

    const sanitizedClassSubjects: Record<string, ExamSubject[]> = {};
    for (const cid of data.classIds) {
      const clsName = classes.find((c) => c.id === cid)?.name || "selected class";
      const hasMasterForClass = subjects.some(
        (sub) => Array.isArray(sub.classIds) && sub.classIds.includes(cid)
      );
      const list = classSubjectsMap[cid] || buildDefaultClassSubjects(cid);

      if (hasMasterForClass && list.length === 0) {
        toast.error(`Select at least one subject for ${clsName}.`);
        setActiveClassTab(cid);
        return;
      }

      for (const sub of list) {
        if (!sub.totalMarks || sub.totalMarks < 1) {
          toast.error(`${sub.subjectName} (${clsName}): Max Marks must be at least 1.`);
          setActiveClassTab(cid);
          return;
        }
        const maxPossible = sub.totalMarks + (data.includeCE ? data.maxCEMarks || 0 : 0);
        if (sub.passMarks < 0 || sub.passMarks > maxPossible) {
          toast.error(
            `${sub.subjectName} (${clsName}): Pass Marks must be between 0 and ${maxPossible}.`
          );
          setActiveClassTab(cid);
          return;
        }
      }

      sanitizedClassSubjects[cid] = list.map((sub) => ({
        subjectName: sub.subjectName,
        totalMarks: sub.totalMarks,
        passMarks: sub.passMarks,
        ...(sub.examDate ? { examDate: sub.examDate } : {}),
        ...(sub.startTime ? { startTime: sub.startTime } : {}),
        ...(sub.endTime ? { endTime: sub.endTime } : {}),
      }));
    }

    const sanitizedSelectedStudents: Record<string, string[]> = {};
    for (const cid of data.classIds) {
      if (eligibilityMode[cid] === "SELECTED") {
        const picked = selectedStudentsMap[cid] || [];
        if (picked.length === 0) {
          const clsName = classes.find((c) => c.id === cid)?.name || "selected class";
          toast.error(`Select at least one student for ${clsName}, or switch to All Students.`);
          setActiveClassTab(cid);
          return;
        }
        sanitizedSelectedStudents[cid] = picked;
      }
    }

    await onSubmit({
      ...data,
      classSubjects: sanitizedClassSubjects,
      ...(Object.keys(sanitizedSelectedStudents).length > 0
        ? { selectedStudentIds: sanitizedSelectedStudents }
        : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <Label>Exam Name</Label>
          <Input
            {...register("name", { required: "Name is required" })}
            placeholder="e.g. Monthly Test 1 or Annual Exam 2026"
            disabled={disabled || isSubmitting}
          />
          {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
        </div>

        <div className="space-y-2">
          <Label>Status</Label>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={disabled || isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  {initialData && <SelectItem value="COMPLETED">Completed</SelectItem>}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="space-y-2">
          <Label>Exam Type</Label>
          <Controller
            control={control}
            name="examType"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={disabled || isSubmitting}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Exam Type" />
                </SelectTrigger>
                <SelectContent>
                  {EXAM_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Start Date</Label>
            <Input
              type="date"
              {...register("startDate", { required: "Start date is required" })}
              disabled={disabled || isSubmitting}
            />
            {errors.startDate && (
              <p className="text-sm text-red-500">{errors.startDate.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>End Date</Label>
            <Input
              type="date"
              {...register("endDate", { required: "End date is required" })}
              disabled={disabled || isSubmitting}
            />
            {errors.endDate && <p className="text-sm text-red-500">{errors.endDate.message}</p>}
          </div>
        </div>
      </div>

      {/* Applicable Classes */}
      <div className="space-y-4">
        <Controller
          control={control}
          name="classIds"
          rules={{ required: "Select at least one class" }}
          render={({ field }) => {
            const currentSelected = field.value || [];
            const allSelected =
              classes.length > 0 && classes.every((c) => c.id && currentSelected.includes(c.id));
            const handleToggleAll = (e: React.MouseEvent) => {
              e.preventDefault();
              if (disabled || isSubmitting) return;
              if (allSelected) {
                field.onChange([]);
              } else {
                const allIds = classes.map((c) => c.id!).filter(Boolean);
                ensureClassesInitialized(allIds);
                field.onChange(allIds);
              }
            };

            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <Label className="text-base font-semibold">Applicable Classes</Label>
                    <p className="text-xs text-muted-foreground">
                      Select classes that will participate in this exam.
                    </p>
                  </div>
                  {classes.length > 0 && !disabled && (
                    <div
                      onClick={handleToggleAll}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium cursor-pointer transition-colors select-none self-start sm:self-auto ${
                        allSelected
                          ? "bg-primary/10 border-primary text-primary hover:bg-primary/20"
                          : "bg-muted/50 border-input text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 ${
                          allSelected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-slate-300 dark:border-slate-700 bg-background"
                        }`}
                      >
                        {allSelected && <Check className="w-3 h-3" />}
                      </div>
                      <span>Mark All</span>
                      <span className="text-xs text-muted-foreground font-normal">
                        ({currentSelected.length}/{classes.length})
                      </span>
                    </div>
                  )}
                </div>
                <div className="border rounded-xl p-4 bg-muted/20">
                  <div className="flex flex-wrap gap-2">
                    {classes.map((cls) => {
                      const isSelected = currentSelected.includes(cls.id!);
                      return (
                        <Badge
                          key={cls.id}
                          variant={isSelected ? "default" : "outline"}
                          className="cursor-pointer text-sm py-1 px-3 rounded-lg"
                          onClick={() =>
                            !disabled && !isSubmitting && toggleClass(cls.id!, field.onChange)
                          }
                        >
                          {cls.name}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              </>
            );
          }}
        />
        {errors.classIds && <p className="text-sm text-red-500">{errors.classIds.message}</p>}
      </div>

      {/* Continuous Evaluation (CE) Settings */}
      <div className="space-y-4 border rounded-xl p-4 bg-muted/10">
        <div className="flex items-center space-x-2">
          <Controller
            control={control}
            name="includeCE"
            render={({ field }) => (
              <input
                type="checkbox"
                id="includeCE"
                checked={field.value}
                onChange={(e) => field.onChange(e.target.checked)}
                disabled={disabled || isSubmitting}
                className="w-4 h-4 rounded border-gray-300"
              />
            )}
          />
          <Label htmlFor="includeCE" className="font-semibold cursor-pointer">
            Include Continuous Evaluation (CE) Marks
          </Label>
        </div>

        {includeCE && (
          <div className="pl-6 space-y-2">
            <Label>Maximum CE Marks (per subject)</Label>
            <Input
              type="number"
              className="max-w-[200px]"
              {...register("maxCEMarks", { valueAsNumber: true, required: includeCE, min: 1 })}
              disabled={disabled || isSubmitting}
            />
            <p className="text-xs text-muted-foreground">
              Subject Total = Written/Exam Max + CE Max. For an 80 + 20 pattern, set Written Max to 80 below and CE Max to 20 here.
            </p>
            {errors.maxCEMarks && (
              <p className="text-sm text-red-500">{errors.maxCEMarks.message}</p>
            )}
          </div>
        )}
      </div>

      {/* Subject & Marks Configuration per Exam */}
      {selectedClassIds.length > 0 && (
        <div className="space-y-4 border rounded-xl p-4 sm:p-5 bg-card">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b">
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                Subjects & Marks Setup
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Choose which subjects are included and set Max Marks & Pass Marks for this exam.
              </p>
            </div>

            {/* Quick Bulk Marks Bar + Schedule Toggle */}
            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                size="sm"
                variant={showSchedule ? "default" : "outline"}
                onClick={() => setShowSchedule((s) => !s)}
                className="h-9 text-xs font-semibold rounded-xl gap-1.5"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                {showSchedule ? "Hide Schedule" : "Add Exam Schedule"}
              </Button>
              {!disabled && (
                <div className="flex flex-wrap items-end gap-2 bg-muted/40 p-2.5 rounded-xl border">
                  <div>
                    <Label className="text-[11px] text-muted-foreground block mb-1">
                      {includeCE ? "Written Max" : "Max Marks"}
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      value={bulkTotal || ""}
                      onChange={(e) => setBulkTotal(Number(e.target.value))}
                      className="w-20 h-8 text-xs font-semibold text-center"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] text-muted-foreground block mb-1">
                      Pass Marks
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={Number.isNaN(bulkPass) ? "" : bulkPass}
                      onChange={(e) => setBulkPass(Number(e.target.value))}
                      className="w-20 h-8 text-xs font-semibold text-center"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleApplyBulkMarks}
                    className="h-8 text-xs font-semibold rounded-lg gap-1"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Apply to All
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Class Selector Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {selectedClassIds.map((cid) => {
              const cls = classes.find((c) => c.id === cid);
              const count = (classSubjectsMap[cid] || []).length;
              const isCurrent = cid === activeClassTab;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setActiveClassTab(cid)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                    isCurrent
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted/40 text-foreground border-border hover:bg-muted"
                  }`}
                >
                  <span>{cls?.name || cid}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                      isCurrent ? "bg-primary-foreground/20" : "bg-background"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Subjects List for Active Class Tab */}
          {activeClassTab && (
            <div className="space-y-2">
              {activeClassSubjectsMaster.length === 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 dark:border-amber-900 p-4 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">No subjects linked to this class yet.</p>
                    <p className="mt-0.5 opacity-90">
                      Link subjects to this class in{" "}
                      <Link href="/settings/subjects" className="underline font-semibold">
                        Subject Settings
                      </Link>{" "}
                      before mark entry (or marks entry will auto-detect them once added).
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border rounded-xl divide-y overflow-hidden">
                  <div className="hidden sm:grid grid-cols-12 gap-3 px-4 py-2.5 bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <div className="col-span-5">Subject</div>
                    <div className="col-span-3">{includeCE ? "Written Max" : "Max Marks"}</div>
                    <div className="col-span-2">Pass Marks</div>
                    <div className="col-span-2 text-right">
                      {includeCE ? "Combined Max" : "Status"}
                    </div>
                  </div>
                  {activeClassSubjectsMaster.map((masterSub) => {
                    const currentSaved = (classSubjectsMap[activeClassTab] || []).find(
                      (s) => s.subjectName === masterSub.name
                    );
                    const isIncluded = Boolean(currentSaved);
                    const totalMarksVal = currentSaved?.totalMarks ?? masterSub.defaultTotalMarks;
                    const passMarksVal = currentSaved?.passMarks ?? masterSub.defaultPassMarks;

                    return (
                      <div
                        key={`${activeClassTab}-${masterSub.name}`}
                        className={`p-3 sm:px-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center ${
                          !isIncluded ? "bg-muted/20 opacity-70" : ""
                        }`}
                      >
                        <div className="sm:col-span-5 flex items-center gap-2.5">
                          <Checkbox
                            id={`sub-${activeClassTab}-${masterSub.name}`}
                            checked={isIncluded}
                            disabled={disabled || isSubmitting}
                            onCheckedChange={(checked) =>
                              toggleSubjectIncluded(
                                activeClassTab,
                                masterSub.name,
                                masterSub.defaultTotalMarks,
                                masterSub.defaultPassMarks,
                                Boolean(checked)
                              )
                            }
                          />
                          <label
                            htmlFor={`sub-${activeClassTab}-${masterSub.name}`}
                            className="text-sm font-semibold cursor-pointer"
                          >
                            {masterSub.name}
                          </label>
                        </div>

                        <div className="sm:col-span-3 flex items-center gap-2">
                          <span className="sm:hidden text-xs text-muted-foreground w-24">
                            {includeCE ? "Written Max:" : "Max Marks:"}
                          </span>
                          <Input
                            type="number"
                            min={1}
                            disabled={!isIncluded || disabled || isSubmitting}
                            value={totalMarksVal}
                            onChange={(e) =>
                              updateSubjectMark(
                                activeClassTab,
                                masterSub.name,
                                "totalMarks",
                                Number(e.target.value)
                              )
                            }
                            className="h-8 w-24 text-center font-semibold"
                          />
                        </div>

                        <div className="sm:col-span-2 flex items-center gap-2">
                          <span className="sm:hidden text-xs text-muted-foreground w-24">
                            Pass Marks:
                          </span>
                          <Input
                            type="number"
                            min={0}
                            disabled={!isIncluded || disabled || isSubmitting}
                            value={passMarksVal}
                            onChange={(e) =>
                              updateSubjectMark(
                                activeClassTab,
                                masterSub.name,
                                "passMarks",
                                Number(e.target.value)
                              )
                            }
                            className="h-8 w-24 text-center font-semibold"
                          />
                        </div>

                        <div className="sm:col-span-2 sm:text-right text-xs font-semibold text-muted-foreground">
                          {isIncluded ? (
                            includeCE ? (
                              <span className="text-foreground">
                                {totalMarksVal} + {maxCEMarks} = {totalMarksVal + maxCEMarks}
                              </span>
                            ) : (
                              <Badge variant="outline" className="text-[11px]">
                                Included
                              </Badge>
                            )
                          ) : (
                            <span>Excluded</span>
                          )}
                        </div>

                        {showSchedule && isIncluded && (
                          <div className="sm:col-span-12 pt-2.5 mt-1 border-t border-dashed flex flex-wrap items-center gap-3 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground font-medium">Exam Date:</span>
                              <Input
                                type="date"
                                disabled={disabled || isSubmitting}
                                value={currentSaved?.examDate || ""}
                                onChange={(e) =>
                                  updateSubjectSchedule(
                                    activeClassTab,
                                    masterSub.name,
                                    "examDate",
                                    e.target.value
                                  )
                                }
                                className="h-8 w-36 text-xs"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground font-medium">Start:</span>
                              <Input
                                type="time"
                                disabled={disabled || isSubmitting}
                                value={currentSaved?.startTime || ""}
                                onChange={(e) =>
                                  updateSubjectSchedule(
                                    activeClassTab,
                                    masterSub.name,
                                    "startTime",
                                    e.target.value
                                  )
                                }
                                className="h-8 w-28 text-xs"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground font-medium">End:</span>
                              <Input
                                type="time"
                                disabled={disabled || isSubmitting}
                                value={currentSaved?.endTime || ""}
                                onChange={(e) =>
                                  updateSubjectSchedule(
                                    activeClassTab,
                                    masterSub.name,
                                    "endTime",
                                    e.target.value
                                  )
                                }
                                className="h-8 w-28 text-xs"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Per-Class Student Eligibility */}
          {activeClassTab && (
            <div className="pt-4 border-t space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h4 className="text-sm font-bold flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    Eligible Students — {classes.find((c) => c.id === activeClassTab)?.name || "Class"}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Keep <strong>All Students</strong> for normal exams, or select specific students (e.g., Public Exam or Re-Exam).
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-xl border border-border bg-muted/40 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    disabled={disabled || isSubmitting}
                    onClick={() => handleEligibilityModeChange(activeClassTab, "ALL")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      (eligibilityMode[activeClassTab] || "ALL") === "ALL"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    All Students
                  </button>
                  <button
                    type="button"
                    disabled={disabled || isSubmitting}
                    onClick={() => handleEligibilityModeChange(activeClassTab, "SELECTED")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      eligibilityMode[activeClassTab] === "SELECTED"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Selected Students Only
                  </button>
                </div>
              </div>

              {eligibilityMode[activeClassTab] === "SELECTED" && (() => {
                const roster = classRosterCache[activeClassTab] || [];
                const selectedSet = new Set(selectedStudentsMap[activeClassTab] || []);
                const q = studentSearch.trim().toLowerCase();
                const visibleRoster = q
                  ? roster.filter(
                      (st) =>
                        (st.name || "").toLowerCase().includes(q) ||
                        (st.admissionNo || "").toLowerCase().includes(q) ||
                        String(st.rollNumber || "").includes(q)
                    )
                  : roster;

                return (
                  <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="relative flex-1 sm:max-w-xs">
                        <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <Input
                          value={studentSearch}
                          onChange={(e) => setStudentSearch(e.target.value)}
                          placeholder="Search student name or roll no..."
                          className="h-8 pl-8 text-xs rounded-lg bg-card"
                        />
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="secondary" className="text-xs font-semibold">
                          {selectedSet.size} of {roster.length} selected
                        </Badge>
                        {!disabled && roster.length > 0 && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs rounded-lg"
                              onClick={() =>
                                setSelectedStudentsMap((prev) => ({
                                  ...prev,
                                  [activeClassTab]: roster.map((s) => s.studentId),
                                }))
                              }
                            >
                              Select All
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 px-2.5 text-xs rounded-lg"
                              onClick={() =>
                                setSelectedStudentsMap((prev) => ({
                                  ...prev,
                                  [activeClassTab]: [],
                                }))
                              }
                            >
                              Clear
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {loadingRosterFor === activeClassTab ? (
                      <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        Loading class students...
                      </div>
                    ) : roster.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">
                        No active students found in this class.
                      </p>
                    ) : visibleRoster.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-4 text-center">
                        No students match your search.
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pr-1">
                        {visibleRoster.map((st) => {
                          const checked = selectedSet.has(st.studentId);
                          return (
                            <label
                              key={st.studentId}
                              className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? "border-[#ABC270] bg-[#ABC270]/15 text-foreground"
                                  : "border-border bg-card hover:bg-muted/40"
                              } ${disabled || isSubmitting ? "opacity-70 pointer-events-none" : ""}`}
                            >
                              <Checkbox
                                checked={checked}
                                disabled={disabled || isSubmitting}
                                onCheckedChange={() =>
                                  toggleStudentSelection(activeClassTab, st.studentId)
                                }
                              />
                              <div className="min-w-0 flex-1">
                                <span className="font-semibold block truncate">{st.name}</span>
                                <span className="text-[10px] text-muted-foreground font-mono">
                                  {isValidRollNumber(st.rollNumber) ? `Roll #${st.rollNumber} · ` : ""}
                                  {st.admissionNo || st.studentId}
                                </span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {!disabled && (
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button type="submit" disabled={isSubmitting} className="rounded-xl w-full sm:w-auto">
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : initialData ? (
              "Update Exam"
            ) : (
              "Create Exam"
            )}
          </Button>
        </div>
      )}
    </form>
  );
}
