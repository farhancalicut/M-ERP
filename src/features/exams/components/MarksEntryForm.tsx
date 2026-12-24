"use client";

import { useMemo, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Exam, ExamSubject, Mark, SubjectMark } from "@/types/schema";
import { Student } from "@/features/students/types";
import { marksService } from "@/features/exams/services/marksService";
import { isValidRollNumber } from "@/features/students/utils/rollNumberUtils";
import { toast } from "sonner";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  Save,
  Lock,
  Unlock,
  Send,
  Loader2,
  Search,
  LayoutGrid,
  List,
  CheckCircle2,
  AlertCircle,
  X,
  MessageSquareText,
} from "lucide-react";

interface MarksEntryFormProps {
  exam: Exam;
  markDoc: Mark;
  classId: string;
  students: Student[];
  assignedSubjects: string[] | undefined;
  userRole: string;
  uid: string;
  onRefresh: () => void;
}

type ViewMode = "subject" | "grid" | "remarks";
type FilterMode = "all" | "pending";

const QUICK_REMARKS = ["Excellent", "Very Good", "Good", "Needs Improvement"];

function isEntryFilled(entry?: SubjectMark): boolean {
  if (!entry) return false;
  if (entry.absent) return true;
  return (
    entry.marksObtained !== null &&
    entry.marksObtained !== undefined &&
    !Number.isNaN(entry.marksObtained)
  );
}

function getStudentSubjectStatus(
  entry: SubjectMark | undefined,
  subject: ExamSubject,
  includeCE: boolean
): { label: string; tone: "pass" | "fail" | "absent" | "pending" } {
  if (!entry) return { label: "Pending", tone: "pending" };
  if (entry.absent) return { label: "Absent", tone: "absent" };
  if (
    entry.marksObtained === null ||
    entry.marksObtained === undefined ||
    Number.isNaN(entry.marksObtained)
  ) {
    return { label: "Pending", tone: "pending" };
  }
  const ceScore =
    includeCE && entry.ceMarksObtained !== null && entry.ceMarksObtained !== undefined && !Number.isNaN(entry.ceMarksObtained)
      ? entry.ceMarksObtained
      : 0;
  if (entry.marksObtained + ceScore < subject.passMarks) {
    return { label: "Below Pass", tone: "fail" };
  }
  return { label: "Pass", tone: "pass" };
}

export function MarksEntryForm({
  exam,
  markDoc,
  classId,
  students,
  userRole,
  uid,
  onRefresh,
}: MarksEntryFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("subject");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [searchTerm, setSearchTerm] = useState("");

  const activeSubjects = useMemo(
    () => exam.classSubjects?.[classId] || exam.subjects || [],
    [exam.classSubjects, exam.subjects, classId]
  );

  const [selectedSubjectName, setSelectedSubjectName] = useState<string>(
    () => activeSubjects[0]?.subjectName || ""
  );

  const isPrincipal = userRole === "PRINCIPAL" || userRole === "SUPER_ADMIN";
  const isManagementViewOnly = userRole === "MANAGEMENT";
  const isLocked = markDoc.locked;
  const isSubmitted = markDoc.submitted;
  const canEdit = !isManagementViewOnly && marksService.canEditMarks(markDoc, userRole);
  const showCE = Boolean(exam.includeCE && exam.maxCEMarks && exam.maxCEMarks > 0);
  const maxCEMarks = exam.maxCEMarks || 20;

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { isDirty },
  } = useForm<{ marks: Mark["marks"]; studentRemarks: Record<string, string> }>({
    defaultValues: {
      marks: markDoc.marks,
      studentRemarks: markDoc.studentRemarks || {},
    },
    shouldUnregister: false,
  });

  const marksData = watch("marks");
  const remarksData = watch("studentRemarks");

  const currentSubject = useMemo(
    () =>
      activeSubjects.find((s) => s.subjectName === selectedSubjectName) ||
      activeSubjects[0],
    [activeSubjects, selectedSubjectName]
  );

  const subjectStats = useMemo(() => {
    const map: Record<string, { filled: number; absent: number }> = {};
    for (const sub of activeSubjects) {
      let filled = 0;
      let absent = 0;
      for (const st of students) {
        const entry = marksData?.[st.studentId]?.[sub.subjectName];
        if (entry?.absent) absent++;
        if (isEntryFilled(entry)) filled++;
      }
      map[sub.subjectName] = { filled, absent };
    }
    return map;
  }, [activeSubjects, students, marksData]);

  const filteredStudents = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return students.filter((st) => {
      if (query) {
        const matchesName = (st.name || "").toLowerCase().includes(query);
        const matchesId = (st.admissionNo || st.studentId || "")
          .toLowerCase()
          .includes(query);
        const matchesRoll =
          isValidRollNumber(st.rollNumber) && String(st.rollNumber).includes(query);
        if (!matchesName && !matchesId && !matchesRoll) return false;
      }
      if (viewMode === "subject" && filterMode === "pending" && currentSubject) {
        const entry = marksData?.[st.studentId]?.[currentSubject.subjectName];
        if (isEntryFilled(entry)) return false;
      }
      return true;
    });
  }, [students, searchTerm, viewMode, filterMode, currentSubject, marksData]);

  // Guard: no subjects configured for this class
  if (activeSubjects.length === 0) {
    return (
      <div className="text-center p-8 border rounded-xl text-muted-foreground">
        <p className="font-semibold text-foreground">No subjects configured for this class.</p>
        <p className="text-sm mt-1">
          Please ask the Principal to edit this exam and ensure subjects are linked to this class.
        </p>
      </div>
    );
  }

  const handleSaveDraft = async (data: {
    marks: Mark["marks"];
    studentRemarks: Record<string, string>;
  }) => {
    try {
      setIsSubmitting(true);
      if (isPrincipal) {
        await marksService.updateMarks(
          exam.id as string,
          classId,
          data.marks,
          uid,
          data.studentRemarks
        );
      } else {
        await marksService.saveDraft(
          exam.id as string,
          classId,
          data.marks,
          uid,
          data.studentRemarks
        );
      }
      toast.success("Marks draft saved.");
      onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save draft.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitMarks = async () => {
    if (
      !confirm(
        "Submit these marks now? Teachers cannot edit marks after submission unless unlocked by Principal."
      )
    ) {
      return;
    }
    try {
      setIsSubmitting(true);
      const currentData = getValues();
      await marksService.submitMarks(
        exam.id as string,
        classId,
        currentData.marks,
        uid,
        currentData.studentRemarks
      );
      toast.success("Marks submitted successfully.");
      onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit marks.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLockAndSubmit = async () => {
    if (
      !confirm(
        "Submit and lock these marks? Once locked, results can be generated and marks cannot be edited until unlocked."
      )
    ) {
      return;
    }
    try {
      setIsSubmitting(true);
      const currentData = getValues();
      await marksService.submitAndLockMarks(
        exam.id as string,
        classId,
        currentData.marks,
        uid,
        currentData.studentRemarks
      );
      toast.success("Marks submitted and locked.");
      onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to lock marks.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlock = async () => {
    if (!confirm("Unlock these marks so they can be edited again?")) return;
    try {
      setIsSubmitting(true);
      await marksService.unlockMarks(exam.id as string, classId, uid);
      toast.success("Marks unlocked.");
      onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to unlock marks.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const enforceMaxMarks = (
    studentId: string,
    subjectName: string,
    maxMarks: number,
    value: string
  ) => {
    if (value === "") {
      setValue(`marks.${studentId}.${subjectName}.marksObtained`, null, { shouldDirty: true });
      return;
    }
    const num = Number(value);
    if (Number.isNaN(num)) return;
    if (num > maxMarks) {
      toast.error(`Marks cannot exceed ${maxMarks}`);
      setValue(`marks.${studentId}.${subjectName}.marksObtained`, maxMarks, {
        shouldDirty: true,
      });
    } else if (num < 0) {
      setValue(`marks.${studentId}.${subjectName}.marksObtained`, 0, { shouldDirty: true });
    }
  };

  const enforceMaxCEMarks = (
    studentId: string,
    subjectName: string,
    maxCE: number,
    value: string
  ) => {
    if (value === "") {
      setValue(`marks.${studentId}.${subjectName}.ceMarksObtained`, null, { shouldDirty: true });
      return;
    }
    const num = Number(value);
    if (Number.isNaN(num)) return;
    if (num > maxCE) {
      toast.error(`CE Marks cannot exceed ${maxCE}`);
      setValue(`marks.${studentId}.${subjectName}.ceMarksObtained`, maxCE, {
        shouldDirty: true,
      });
    } else if (num < 0) {
      setValue(`marks.${studentId}.${subjectName}.ceMarksObtained`, 0, { shouldDirty: true });
    }
  };

  const handleAbsentToggle = (studentId: string, subjectName: string, isAbsent: boolean) => {
    if (isAbsent) {
      setValue(`marks.${studentId}.${subjectName}.marksObtained`, null, { shouldDirty: true });
      setValue(`marks.${studentId}.${subjectName}.ceMarksObtained`, null, { shouldDirty: true });
    }
  };

  const handleKeyNavigation = (
    e: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    subjectName: string,
    fieldType: "exam" | "ce"
  ) => {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const step = e.key === "ArrowUp" ? -1 : 1;
    const nextStudent = filteredStudents[rowIndex + step];
    if (!nextStudent) return;
    const targetId = `mark-${fieldType}-${nextStudent.studentId}-${subjectName}`;
    const targetEl = document.getElementById(targetId) as HTMLInputElement | null;
    if (targetEl && !targetEl.disabled) {
      targetEl.focus();
      targetEl.select();
    }
  };

  const activeSubjectStats = currentSubject
    ? subjectStats[currentSubject.subjectName] || { filled: 0, absent: 0 }
    : { filled: 0, absent: 0 };
  const progressPercent =
    students.length > 0 ? Math.round((activeSubjectStats.filled / students.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Top Status & Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-muted/30 p-3.5 sm:p-4 rounded-xl border">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-xs sm:text-sm text-muted-foreground">Sheet Status:</span>
          <Badge
            variant={isLocked ? "destructive" : isSubmitted ? "default" : "secondary"}
            className="font-semibold"
          >
            {markDoc.status}
          </Badge>
          {isManagementViewOnly && (
            <Badge variant="outline" className="text-xs">
              View Only
            </Badge>
          )}
          {isDirty && (
            <span className="text-xs sm:text-sm text-amber-600 dark:text-amber-400 font-semibold">
              • Unsaved changes
            </span>
          )}
          {isLocked && (
            <span className="text-xs text-muted-foreground">
              Marks are locked. {isPrincipal ? "Unlock to make changes." : "Ask Principal to unlock if edits are needed."}
            </span>
          )}
        </div>

        {/* View Mode Toggle: Subject-by-Subject, All Subjects Grid, Remarks */}
        <div className="flex flex-wrap items-center gap-1.5 bg-background p-1 rounded-xl border self-start md:self-auto">
          <Button
            type="button"
            size="sm"
            variant={viewMode === "subject" ? "default" : "ghost"}
            onClick={() => setViewMode("subject")}
            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
          >
            <List className="h-3.5 w-3.5" />
            By Subject
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "grid" ? "default" : "ghost"}
            onClick={() => setViewMode("grid")}
            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            All Subjects
          </Button>
          <Button
            type="button"
            size="sm"
            variant={viewMode === "remarks" ? "default" : "ghost"}
            onClick={() => setViewMode("remarks")}
            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Remarks
          </Button>
        </div>
      </div>

      {/* Subject Pills Selector (when in By Subject mode) */}
      {viewMode === "subject" && currentSubject && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {activeSubjects.map((sub) => {
              const isSelected = sub.subjectName === currentSubject.subjectName;
              const stats = subjectStats[sub.subjectName] || { filled: 0, absent: 0 };
              const allDone = students.length > 0 && stats.filled === students.length;
              return (
                <button
                  key={sub.subjectName}
                  type="button"
                  onClick={() => setSelectedSubjectName(sub.subjectName)}
                  className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold transition-all ${
                    isSelected
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card text-foreground border-border hover:bg-muted/60"
                  }`}
                >
                  <span>{sub.subjectName}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md font-bold ${
                      isSelected
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : allDone
                          ? "bg-[#ABC270]/25 text-[#3F5317] dark:text-[#ABC270]"
                          : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {stats.filled}/{students.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Subject Info & Progress */}
          <div className="rounded-xl border bg-muted/20 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-foreground">{currentSubject.subjectName}</h2>
                <Badge variant="outline" className="text-xs font-medium">
                  Max: {currentSubject.totalMarks}
                </Badge>
                <Badge variant="outline" className="text-xs font-medium">
                  Pass: {currentSubject.passMarks}
                </Badge>
                {showCE && (
                  <Badge variant="outline" className="text-xs font-medium border-teal-300 text-teal-700 dark:text-teal-300">
                    CE Max: {maxCEMarks}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {activeSubjectStats.filled} of {students.length} entered
                {activeSubjectStats.absent > 0 ? ` · ${activeSubjectStats.absent} absent` : ""}
              </p>
            </div>
            <div className="w-full sm:w-48 space-y-1">
              <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
                <span>Completion</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-[#ABC270] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Pending Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search student by name or ID..."
            className="pl-9 pr-8 h-9 rounded-xl text-sm"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {viewMode === "subject" && (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={filterMode === "all" ? "secondary" : "ghost"}
              onClick={() => setFilterMode("all")}
              className="h-8 px-3 rounded-lg text-xs font-semibold"
            >
              All ({students.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={filterMode === "pending" ? "secondary" : "ghost"}
              onClick={() => setFilterMode("pending")}
              className="h-8 px-3 rounded-lg text-xs font-semibold"
            >
              Pending ({Math.max(0, students.length - activeSubjectStats.filled)})
            </Button>
          </div>
        )}
      </div>

      {/* MODE 1: Subject-by-Subject Entry (Clean cards/rows — Zero horizontal scroll) */}
      {viewMode === "subject" && currentSubject && (
        <div className="space-y-2.5">
          {filteredStudents.length === 0 ? (
            <div className="text-center p-8 border rounded-xl text-muted-foreground text-sm">
              {students.length === 0
                ? "No students found in this class."
                : filterMode === "pending" && !searchTerm
                  ? `All students have marks entered for ${currentSubject.subjectName}!`
                  : "No matching students found."}
            </div>
          ) : (
            filteredStudents.map((student, idx) => {
              const subName = currentSubject.subjectName;
              const maxMarks = currentSubject.totalMarks || 100;
              const entry = marksData?.[student.studentId]?.[subName];
              const isAbsent = Boolean(entry?.absent);
              const status = getStudentSubjectStatus(entry, currentSubject, showCE);

              return (
                <div
                  key={`${student.studentId}-${subName}`}
                  className={`rounded-xl border p-3.5 sm:p-4 transition-colors ${
                    status.tone === "absent"
                      ? "bg-amber-50/60 dark:bg-amber-950/10 border-amber-200 dark:border-amber-900/50"
                      : status.tone === "fail"
                        ? "bg-orange-50/50 dark:bg-orange-950/10 border-orange-200 dark:border-orange-900/40"
                        : "bg-card border-border"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {/* Student Info — Full Name clearly readable */}
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-7 w-7 rounded-lg bg-muted text-muted-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-sm sm:text-base text-foreground leading-snug break-words">
                            {student.name}
                          </p>
                          {status.tone === "pass" && (
                            <Badge className="bg-[#ABC270]/20 text-[#3F5317] dark:text-[#ABC270] border-0 text-[11px] font-semibold px-2 py-0">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Pass
                            </Badge>
                          )}
                          {status.tone === "fail" && (
                            <Badge className="bg-[#FDA769]/20 text-[#C2410C] dark:text-[#FDA769] border-0 text-[11px] font-semibold px-2 py-0">
                              <AlertCircle className="h-3 w-3 mr-1" /> Below Pass
                            </Badge>
                          )}
                          {status.tone === "absent" && (
                            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-0 text-[11px] font-semibold px-2 py-0">
                              Absent
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1.5">
                          {isValidRollNumber(student.rollNumber) && (
                            <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                              Roll #{student.rollNumber}
                            </span>
                          )}
                          <span>ID: {student.admissionNo || student.studentId}</span>
                        </p>
                      </div>
                    </div>

                    {/* Marks Inputs + Absent Switch */}
                    <div className="flex flex-wrap items-end gap-3 sm:shrink-0">
                      <div>
                        <Label
                          htmlFor={`mark-exam-${student.studentId}-${subName}`}
                          className="text-[11px] font-semibold text-muted-foreground block mb-1"
                        >
                          Exam (/{maxMarks})
                        </Label>
                        <Input
                          id={`mark-exam-${student.studentId}-${subName}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={maxMarks}
                          placeholder="—"
                          disabled={!canEdit || isAbsent}
                          onKeyDown={(e) => handleKeyNavigation(e, idx, subName, "exam")}
                          className="w-24 sm:w-24 h-10 text-center text-base font-bold rounded-xl"
                          {...register(`marks.${student.studentId}.${subName}.marksObtained`, {
                            setValueAs: (v) =>
                              v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v),
                            onChange: (e) =>
                              enforceMaxMarks(student.studentId, subName, maxMarks, e.target.value),
                          })}
                        />
                      </div>

                      {showCE && (
                        <div>
                          <Label
                            htmlFor={`mark-ce-${student.studentId}-${subName}`}
                            className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 block mb-1"
                          >
                            CE (/{maxCEMarks})
                          </Label>
                          <Input
                            id={`mark-ce-${student.studentId}-${subName}`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={maxCEMarks}
                            placeholder="—"
                            disabled={!canEdit || isAbsent}
                            onKeyDown={(e) => handleKeyNavigation(e, idx, subName, "ce")}
                            className="w-20 sm:w-20 h-10 border-teal-200 dark:border-teal-800 text-center text-base font-bold rounded-xl"
                            {...register(`marks.${student.studentId}.${subName}.ceMarksObtained`, {
                              setValueAs: (v) =>
                                v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v),
                              onChange: (e) =>
                                enforceMaxCEMarks(
                                  student.studentId,
                                  subName,
                                  maxCEMarks,
                                  e.target.value
                                ),
                            })}
                          />
                        </div>
                      )}

                      <div className="pb-0.5">
                        <Controller
                          control={control}
                          name={`marks.${student.studentId}.${subName}.absent`}
                          render={({ field }) => (
                            <label
                              htmlFor={`absent-sub-${student.studentId}-${subName}`}
                              className={`h-10 px-3 rounded-xl border flex items-center gap-2 text-xs font-semibold cursor-pointer select-none transition-colors ${
                                field.value
                                  ? "bg-amber-100 border-amber-300 text-amber-900 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-200"
                                  : "bg-background border-border text-muted-foreground hover:bg-muted/50"
                              } ${!canEdit ? "opacity-60 cursor-not-allowed" : ""}`}
                            >
                              <Checkbox
                                id={`absent-sub-${student.studentId}-${subName}`}
                                disabled={!canEdit}
                                checked={Boolean(field.value)}
                                onCheckedChange={(val) => {
                                  field.onChange(val);
                                  handleAbsentToggle(student.studentId, subName, Boolean(val));
                                }}
                              />
                              Absent
                            </label>
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MODE 2: All Subjects Table Grid (for quick overview or desktop batch editing) */}
      {viewMode === "grid" && (
        <div className="border rounded-xl overflow-auto max-h-[70vh] relative w-full shadow-xs bg-card">
          <table className="w-full min-w-max caption-bottom text-sm">
            <TableHeader>
              <TableRow>
                <TableHead className="w-[170px] sm:w-[230px] sticky top-0 left-0 bg-card text-card-foreground shadow-[1px_1px_0_0_rgba(0,0,0,0.08)] dark:shadow-[1px_1px_0_0_rgba(255,255,255,0.08)] z-30 px-3 sm:px-4">
                  Student
                </TableHead>
                {activeSubjects.map((examSub) => (
                  <TableHead
                    key={examSub.subjectName}
                    className="sticky top-0 z-20 bg-card text-card-foreground shadow-[0_1px_0_0_rgba(0,0,0,0.08)] dark:shadow-[0_1px_0_0_rgba(255,255,255,0.08)] min-w-[200px] sm:min-w-[240px] px-3 sm:px-4 border-l"
                  >
                    <div className="font-semibold text-sm sm:text-base" title={examSub.subjectName}>
                      {examSub.subjectName}
                    </div>
                    <div className="text-[11px] font-normal text-muted-foreground whitespace-nowrap">
                      Max: {examSub.totalMarks} | Pass: {examSub.passMarks}
                      {showCE ? ` | CE: ${maxCEMarks}` : ""}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.map((student, idx) => (
                <TableRow key={student.studentId}>
                  <TableCell className="sticky left-0 bg-card text-card-foreground shadow-[1px_0_0_0_rgba(0,0,0,0.08)] z-10 font-medium px-3 sm:px-4 w-[170px] sm:w-[230px]">
                    <div className="text-sm font-semibold leading-snug line-clamp-2" title={student.name}>
                      {isValidRollNumber(student.rollNumber) ? `#${student.rollNumber}` : `${idx + 1}.`} {student.name}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1">
                      {isValidRollNumber(student.rollNumber) && (
                        <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                          Roll #{student.rollNumber} ·
                        </span>
                      )}
                      <span>{student.admissionNo || student.studentId}</span>
                    </div>
                  </TableCell>
                  {activeSubjects.map((examSub) => {
                    const subName = examSub.subjectName;
                    const maxMarks = examSub.totalMarks || 100;
                    const isAbsent = Boolean(marksData?.[student.studentId]?.[subName]?.absent);

                    return (
                      <TableCell key={subName} className="bg-muted/5 border-l px-3 sm:px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={maxMarks}
                            className="w-16 h-9 text-center font-semibold px-1.5 rounded-lg"
                            placeholder="—"
                            disabled={!canEdit || isAbsent}
                            {...register(`marks.${student.studentId}.${subName}.marksObtained`, {
                              setValueAs: (v) =>
                                v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v),
                              onChange: (e) =>
                                enforceMaxMarks(student.studentId, subName, maxMarks, e.target.value),
                            })}
                          />
                          {showCE && (
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={maxCEMarks}
                              className="w-16 h-9 border-teal-200 dark:border-teal-800 text-center font-semibold px-1.5 rounded-lg"
                              placeholder="CE"
                              disabled={!canEdit || isAbsent}
                              {...register(`marks.${student.studentId}.${subName}.ceMarksObtained`, {
                                setValueAs: (v) =>
                                  v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v),
                                onChange: (e) =>
                                  enforceMaxCEMarks(
                                    student.studentId,
                                    subName,
                                    maxCEMarks,
                                    e.target.value
                                  ),
                              })}
                            />
                          )}
                          <div className="flex items-center space-x-1.5">
                            <Controller
                              control={control}
                              name={`marks.${student.studentId}.${subName}.absent`}
                              render={({ field }) => (
                                <Checkbox
                                  id={`absent-grid-${student.studentId}-${subName}`}
                                  disabled={!canEdit}
                                  checked={Boolean(field.value)}
                                  onCheckedChange={(val) => {
                                    field.onChange(val);
                                    handleAbsentToggle(student.studentId, subName, Boolean(val));
                                  }}
                                />
                              )}
                            />
                            <Label
                              htmlFor={`absent-grid-${student.studentId}-${subName}`}
                              className="text-xs font-medium cursor-pointer uppercase"
                            >
                              AB
                            </Label>
                          </div>
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              {filteredStudents.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={activeSubjects.length + 1}
                    className="text-center p-8 text-muted-foreground"
                  >
                    {students.length === 0 ? "No students found in this class." : "No matching students found."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </table>
        </div>
      )}

      {/* MODE 3: Teacher Remarks per Student (shown on Report Card) */}
      {viewMode === "remarks" && (
        <div className="space-y-2.5">
          {filteredStudents.length === 0 ? (
            <div className="text-center p-8 border rounded-xl text-muted-foreground text-sm">
              {students.length === 0 ? "No students found in this class." : "No matching students found."}
            </div>
          ) : (
            filteredStudents.map((student, idx) => {
              const currentRemark = remarksData?.[student.studentId] || "";
              return (
                <div
                  key={`remark-${student.studentId}`}
                  className="rounded-xl border p-3.5 sm:p-4 bg-card space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 rounded-lg bg-muted text-muted-foreground text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-foreground break-words">
                          {student.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          ID: {student.admissionNo || student.studentId}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Input
                      type="text"
                      disabled={!canEdit}
                      placeholder="Add teacher's remark for report card (optional)..."
                      className="h-9 rounded-xl text-sm"
                      {...register(`studentRemarks.${student.studentId}`)}
                    />
                    {canEdit && (
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REMARKS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() =>
                              setValue(`studentRemarks.${student.studentId}`, chip, {
                                shouldDirty: true,
                              })
                            }
                            className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors ${
                              currentRemark === chip
                                ? "bg-primary text-primary-foreground border-primary"
                                : "bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                            }`}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Sticky Action Footer (Always easy to reach on mobile & desktop) */}
      {(canEdit || (isPrincipal && isLocked)) && (
        <div className="sticky bottom-3 z-20 bg-card/95 backdrop-blur-sm border rounded-2xl p-3 sm:p-4 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-muted-foreground flex items-center gap-2">
            {isDirty ? (
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                You have unsaved mark changes
              </span>
            ) : (
              <span>
                {isLocked
                  ? "Locked sheet"
                  : isSubmitted
                    ? "Submitted — ready for Principal lock"
                    : "Save your draft anytime while entering marks"}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSubmit(handleSaveDraft)}
                  disabled={isSubmitting || (!isDirty && !isPrincipal)}
                  className="flex-1 sm:flex-none rounded-xl h-9 px-4 font-semibold"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  ) : (
                    <Save className="h-4 w-4 mr-1.5" />
                  )}
                  Save Draft
                </Button>
                {!isPrincipal && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSubmitMarks}
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-none rounded-xl h-9 px-4 font-semibold"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    ) : (
                      <Send className="h-4 w-4 mr-1.5" />
                    )}
                    Submit Marks
                  </Button>
                )}
                {isPrincipal && !isLocked && (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={handleLockAndSubmit}
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-none rounded-xl h-9 px-4 font-semibold"
                  >
                    {isSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                    ) : (
                      <Lock className="h-4 w-4 mr-1.5" />
                    )}
                    Lock & Submit
                  </Button>
                )}
              </>
            )}

            {isPrincipal && isLocked && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleUnlock}
                disabled={isSubmitting}
                className="w-full sm:w-auto rounded-xl h-9 px-4 font-semibold"
              >
                {isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                ) : (
                  <Unlock className="h-4 w-4 mr-1.5" />
                )}
                Unlock Marks
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
