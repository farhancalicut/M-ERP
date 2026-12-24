"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  AlertTriangle,
  Hash,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { classService } from "@/features/academic/services/classService";
import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";
import { Class } from "@/types/schema";
import {
  findDuplicateRollNumbers,
  isValidRollNumber,
} from "@/features/students/utils/rollNumberUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type SortPreset = "ALPHA" | "BOYS_FIRST" | "GIRLS_FIRST" | "ADMISSION";

function sortByPreset(list: Student[], preset: SortPreset): Student[] {
  const byName = (a: Student, b: Student) =>
    (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" });

  return [...list].sort((a, b) => {
    if (preset === "BOYS_FIRST") {
      const aRank = a.gender === "MALE" ? 0 : a.gender === "FEMALE" ? 1 : 2;
      const bRank = b.gender === "MALE" ? 0 : b.gender === "FEMALE" ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return byName(a, b);
    }
    if (preset === "GIRLS_FIRST") {
      const aRank = a.gender === "FEMALE" ? 0 : a.gender === "MALE" ? 1 : 2;
      const bRank = b.gender === "FEMALE" ? 0 : b.gender === "MALE" ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;
      return byName(a, b);
    }
    if (preset === "ADMISSION") {
      const aMs = a.admissionDate?.toMillis ? a.admissionDate.toMillis() : 0;
      const bMs = b.admissionDate?.toMillis ? b.admissionDate.toMillis() : 0;
      if (aMs !== bMs) return aMs - bMs;
      return (a.admissionNo || "").localeCompare(b.admissionNo || "");
    }
    return byName(a, b);
  });
}

export function RollNumberManager() {
  const searchParams = useSearchParams();
  const requestedClassId = searchParams.get("classId") || "";
  const { userData } = useAuthStore();

  const madrassaId = userData?.madrassaId;
  const isTeacher = userData?.role === "TEACHER";
  const myUid = userData?.uid || userData?.id || "";

  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [students, setStudents] = useState<Student[]>([]);
  const [draftRolls, setDraftRolls] = useState<Record<string, string>>({});
  const [sortPreset, setSortPreset] = useState<SortPreset>("ALPHA");
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load allowed classes (Teachers only see their assigned classes)
  useEffect(() => {
    if (!madrassaId) return;
    setLoadingClasses(true);
    classService
      .getClasses(madrassaId, "ACTIVE", undefined, 200)
      .then((res) => {
        const allActive = res.classes || [];
        const assignedSet = new Set(userData?.assignedClassIds || []);
        const allowed = isTeacher
          ? allActive.filter(
              (c) =>
                (c.id && assignedSet.has(c.id)) ||
                (Boolean(myUid) && c.classTeacherId === myUid)
            )
          : allActive;

        setClasses(allowed);
        if (allowed.length > 0) {
          const initial =
            allowed.find((c) => c.id === requestedClassId)?.id || allowed[0]!.id || "";
          setSelectedClassId(initial);
        } else {
          setSelectedClassId("");
        }
      })
      .catch(() => {
        toast.error("Failed to load classes");
      })
      .finally(() => setLoadingClasses(false));
  }, [madrassaId, isTeacher, myUid, requestedClassId, userData?.assignedClassIds]);

  // Load students for selected class
  const loadClassStudents = async (cid: string) => {
    if (!madrassaId || !cid) {
      setStudents([]);
      setDraftRolls({});
      return;
    }
    setLoadingStudents(true);
    try {
      const list = await studentService.getClassActiveStudents(madrassaId, cid);
      setStudents(list);
      const map: Record<string, string> = {};
      list.forEach((s) => {
        map[s.studentId] = isValidRollNumber(s.rollNumber) ? String(s.rollNumber) : "";
      });
      setDraftRolls(map);
    } catch {
      toast.error("Failed to load class students");
    } finally {
      setLoadingStudents(false);
    }
  };

  useEffect(() => {
    if (selectedClassId) {
      loadClassStudents(selectedClassId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId, madrassaId]);

  const parsedEntries = useMemo(() => {
    return students.map((s) => {
      const raw = (draftRolls[s.studentId] ?? "").trim();
      if (!raw) return { studentId: s.studentId, rollNumber: null, invalid: false };
      const num = Number(raw);
      const valid = Number.isInteger(num) && num >= 1;
      return {
        studentId: s.studentId,
        rollNumber: valid ? num : null,
        invalid: !valid,
      };
    });
  }, [students, draftRolls]);

  const duplicateMap = useMemo(() => {
    return findDuplicateRollNumbers(
      parsedEntries.map((e) => ({ studentId: e.studentId, rollNumber: e.rollNumber }))
    );
  }, [parsedEntries]);

  const invalidCount = useMemo(
    () => parsedEntries.filter((e) => e.invalid).length,
    [parsedEntries]
  );

  const changedEntries = useMemo(() => {
    const byId = new Map(parsedEntries.map((e) => [e.studentId, e.rollNumber]));
    return students
      .map((s) => {
        const nextRoll = byId.get(s.studentId) ?? null;
        const prevRoll = isValidRollNumber(s.rollNumber) ? s.rollNumber : null;
        return { studentId: s.studentId, rollNumber: nextRoll, changed: nextRoll !== prevRoll };
      })
      .filter((item) => item.changed)
      .map(({ studentId, rollNumber }) => ({ studentId, rollNumber }));
  }, [students, parsedEntries]);

  const handleRollChange = (studentId: string, val: string) => {
    // Allow digits only
    const clean = val.replace(/[^0-9]/g, "");
    setDraftRolls((prev) => ({ ...prev, [studentId]: clean }));
  };

  const handleAutoGenerateAll = () => {
    const sorted = sortByPreset(students, sortPreset);
    const nextMap: Record<string, string> = {};
    sorted.forEach((s, idx) => {
      nextMap[s.studentId] = String(idx + 1);
    });
    setStudents(sorted);
    setDraftRolls(nextMap);
    toast.info(`Generated roll numbers 1 to ${sorted.length}. Click Save to apply.`);
  };

  const handleFillMissingOnly = () => {
    const used = new Set<number>();
    students.forEach((s) => {
      const raw = (draftRolls[s.studentId] ?? "").trim();
      const num = Number(raw);
      if (raw && Number.isInteger(num) && num >= 1) used.add(num);
    });

    let cursor = 1;
    const sorted = sortByPreset(students, sortPreset);
    const nextMap: Record<string, string> = { ...draftRolls };
    let assignedCount = 0;

    sorted.forEach((s) => {
      const current = (nextMap[s.studentId] ?? "").trim();
      if (!current) {
        while (used.has(cursor)) cursor += 1;
        nextMap[s.studentId] = String(cursor);
        used.add(cursor);
        cursor += 1;
        assignedCount += 1;
      }
    });

    if (assignedCount === 0) {
      toast.info("All students already have roll numbers.");
      return;
    }
    setDraftRolls(nextMap);
    toast.info(`Filled roll numbers for ${assignedCount} unassigned student(s). Click Save to apply.`);
  };

  const handleResetUnsaved = () => {
    const map: Record<string, string> = {};
    students.forEach((s) => {
      map[s.studentId] = isValidRollNumber(s.rollNumber) ? String(s.rollNumber) : "";
    });
    setDraftRolls(map);
  };

  const handleSave = async () => {
    if (!madrassaId || !selectedClassId) return;
    if (invalidCount > 0) {
      toast.error("Please enter valid positive whole numbers (1, 2, 3...) for all edited fields.");
      return;
    }
    if (duplicateMap.size > 0) {
      toast.error("Please fix duplicate roll numbers before saving.");
      return;
    }
    if (changedEntries.length === 0) {
      toast.info("No roll number changes to save.");
      return;
    }

    setSaving(true);
    try {
      await studentService.saveClassRollNumbers(
        madrassaId,
        selectedClassId,
        changedEntries,
        myUid || "SYSTEM"
      );
      toast.success(`Saved roll numbers for ${changedEntries.length} student(s).`);
      await loadClassStudents(selectedClassId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save roll numbers.");
    } finally {
      setSaving(false);
    }
  };

  const duplicateStudentIds = useMemo(() => {
    const ids = new Set<string>();
    duplicateMap.forEach((list) => list.forEach((id) => ids.add(id)));
    return ids;
  }, [duplicateMap]);

  const backHref = isTeacher ? "/teacher" : "/students";

  return (
    <div className="space-y-5 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href={backHref}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2 text-foreground">
              <Hash className="h-5 w-5 text-[#5A7224] dark:text-[#ABC270]" />
              Class Roll Numbers
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {isTeacher
                ? "Assign or auto-generate roll numbers for your assigned class."
                : "Assign, reorder, or auto-generate class-wise student roll numbers."}
            </p>
          </div>
        </div>

        {changedEntries.length > 0 && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetUnsaved}
              disabled={saving}
              className="rounded-xl h-9 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={saving || duplicateMap.size > 0 || invalidCount > 0}
              className="rounded-xl h-9 px-4 text-xs font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33]"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5 mr-1.5" />
              )}
              Save Changes ({changedEntries.length})
            </Button>
          </div>
        )}
      </div>

      {loadingClasses ? (
        <div className="py-16 flex flex-col items-center justify-center text-muted-foreground bg-card border rounded-2xl">
          <Loader2 className="h-7 w-7 animate-spin text-primary mb-2" />
          <p className="text-sm">Loading classes...</p>
        </div>
      ) : classes.length === 0 ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <Users className="h-10 w-10 mx-auto text-muted-foreground opacity-40" />
            <p className="font-bold text-base text-foreground">
              {isTeacher ? "No Classes Assigned to You" : "No Active Classes Found"}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              {isTeacher
                ? "Only the assigned class teacher or Principal can manage roll numbers for a class."
                : "Create active classes in Settings before assigning roll numbers."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Controls Card */}
          <Card className="rounded-2xl border-border shadow-xs">
            <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60">
              <CardTitle className="text-base font-bold">Select Class &amp; Auto-Generate</CardTitle>
              <CardDescription className="text-xs">
                Roll numbers are saved per class. Existing Admission Numbers remain unchanged.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4 space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Class</label>
                <Select value={selectedClassId} onValueChange={setSelectedClassId} disabled={saving}>
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((cls) => (
                      <SelectItem key={cls.id} value={cls.id!}>
                        {cls.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-4 space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">Auto-Number Order</label>
                <Select
                  value={sortPreset}
                  onValueChange={(v) => setSortPreset(v as SortPreset)}
                  disabled={saving || students.length === 0}
                >
                  <SelectTrigger className="h-10 rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALPHA">Alphabetical (A → Z)</SelectItem>
                    <SelectItem value="BOYS_FIRST">Boys First (A → Z), then Girls</SelectItem>
                    <SelectItem value="GIRLS_FIRST">Girls First (A → Z), then Boys</SelectItem>
                    <SelectItem value="ADMISSION">Admission Date / No Order</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleFillMissingOnly}
                  disabled={saving || loadingStudents || students.length === 0}
                  className="flex-1 h-10 rounded-xl text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5 mr-1.5 text-[#5A7224] dark:text-[#ABC270]" />
                  Fill Missing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAutoGenerateAll}
                  disabled={saving || loadingStudents || students.length === 0}
                  className="flex-1 h-10 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33]"
                >
                  <Wand2 className="h-3.5 w-3.5 mr-1.5" />
                  Auto-Generate 1..N
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Duplicate / Error Banner */}
          {duplicateMap.size > 0 && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 flex items-center gap-2.5 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Duplicate roll number(s) detected:{" "}
                <strong>
                  {Array.from(duplicateMap.keys())
                    .sort((a, b) => a - b)
                    .map((n) => `#${n}`)
                    .join(", ")}
                </strong>
                . Every student in the class must have a unique roll number.
              </span>
            </div>
          )}

          {/* Student List */}
          {loadingStudents ? (
            <div className="py-16 flex flex-col items-center justify-center text-muted-foreground bg-card border rounded-2xl">
              <Loader2 className="h-7 w-7 animate-spin text-primary mb-2" />
              <p className="text-sm">Loading students...</p>
            </div>
          ) : students.length === 0 ? (
            <Card className="rounded-2xl border-dashed">
              <CardContent className="py-12 text-center text-sm text-muted-foreground">
                No active students found in this class.
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="grid grid-cols-1 gap-2.5 sm:hidden">
                {students.map((student, idx) => {
                  const isDup = duplicateStudentIds.has(student.studentId);
                  return (
                    <div
                      key={student.studentId}
                      className={`p-3.5 rounded-2xl border bg-card flex items-center justify-between gap-3 ${
                        isDup ? "border-destructive ring-1 ring-destructive/30" : "border-border"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-foreground truncate">
                          {idx + 1}. {student.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
                          <span className="font-mono">{student.admissionNo}</span>
                          {student.gender && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                              {student.gender}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="w-24 shrink-0">
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          placeholder="—"
                          value={draftRolls[student.studentId] ?? ""}
                          onChange={(e) => handleRollChange(student.studentId, e.target.value)}
                          disabled={saving}
                          className={`h-9 text-center font-bold rounded-xl ${
                            isDup ? "border-destructive text-destructive" : ""
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden sm:block bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="w-16 text-center">#</TableHead>
                      <TableHead>Student Name</TableHead>
                      <TableHead>Adm No</TableHead>
                      <TableHead>Gender</TableHead>
                      <TableHead className="w-40 text-center">Roll Number</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((student, idx) => {
                      const isDup = duplicateStudentIds.has(student.studentId);
                      return (
                        <TableRow key={student.studentId} className={isDup ? "bg-destructive/5" : ""}>
                          <TableCell className="text-center text-xs font-semibold text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-semibold text-sm">{student.name}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {student.admissionNo}
                          </TableCell>
                          <TableCell>
                            {student.gender ? (
                              <Badge variant="outline" className="text-[11px]">
                                {student.gender}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              inputMode="numeric"
                              min={1}
                              step={1}
                              placeholder="—"
                              value={draftRolls[student.studentId] ?? ""}
                              onChange={(e) => handleRollChange(student.studentId, e.target.value)}
                              disabled={saving}
                              className={`h-9 w-28 mx-auto text-center font-bold rounded-xl ${
                                isDup ? "border-destructive text-destructive" : ""
                              }`}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Sticky Save Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4 shadow-xs">
                <p className="text-xs text-muted-foreground">
                  Total active students: <strong className="text-foreground">{students.length}</strong>
                  {changedEntries.length > 0 && (
                    <>
                      {" "}• <strong className="text-amber-600 dark:text-amber-400">{changedEntries.length} unsaved change(s)</strong>
                    </>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  {changedEntries.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResetUnsaved}
                      disabled={saving}
                      className="rounded-xl h-9 text-xs font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Reset
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSave}
                    disabled={saving || changedEntries.length === 0 || duplicateMap.size > 0 || invalidCount > 0}
                    className="rounded-xl h-9 px-5 text-xs font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33]"
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Save Roll Numbers
                  </Button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
