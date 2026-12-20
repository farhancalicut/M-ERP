"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Award, CheckCircle2, Loader2, Search, XCircle } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { Class, Exam, Result } from "@/types/schema";
import { classService } from "@/features/academic/services/classService";
import { examService } from "@/features/exams/services/examService";
import { resultService } from "@/features/exams/services/resultService";
import { studentService } from "@/features/students/services/studentService";
import { ExportButtons } from "@/features/reports/components/ExportButtons";
import { ReportTable } from "@/features/reports/components/ReportTable";
import { PdfColumn } from "@/features/reports/services/exportService";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ExamResultRow {
  rank: number;
  studentId: string;
  admissionNo: string;
  studentName: string;
  obtainedMarks: number;
  totalMarks: number;
  marksSummary: string;
  percentage: number;
  grade: string;
  failedSubjects: string;
  resultStatus: "PASS" | "FAIL";
}

export function ExamReportGenerator({
  preloadedClasses,
}: {
  preloadedClasses?: Class[];
} = {}) {
  const { userData, currentAcademicYear, isInitialized } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [classes, setClasses] = useState<Class[]>(preloadedClasses || []);
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState<string>("");
  const [classId, setClassId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PASS" | "FAIL">("ALL");

  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [resultMeta, setResultMeta] = useState<Pick<Result, "published" | "passCount" | "failCount" | "totalStudents"> | null>(null);
  const [rows, setRows] = useState<ExamResultRow[]>([]);

  useEffect(() => {
    if (preloadedClasses && preloadedClasses.length > 0) {
      setClasses(preloadedClasses);
    }
  }, [preloadedClasses]);

  useEffect(() => {
    if (!isInitialized || !madrassaId || !currentAcademicYear?.id) return;

    Promise.all([
      preloadedClasses
        ? Promise.resolve({ classes: preloadedClasses })
        : classService.getClasses(madrassaId, "ALL", undefined, 100),
      examService.getExams(madrassaId, currentAcademicYear.id, "ALL", undefined, 50),
    ])
      .then(([clsRes, examRes]) => {
        setClasses(clsRes.classes);
        setExams(examRes.exams);
      })
      .catch(() => toast.error("Failed to load exams or classes"));
  }, [madrassaId, currentAcademicYear?.id, isInitialized, preloadedClasses]);

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === examId),
    [exams, examId]
  );

  const availableClasses = useMemo(() => {
    if (!selectedExam?.classIds || selectedExam.classIds.length === 0) return classes;
    return classes.filter((c) => c.id && selectedExam.classIds.includes(c.id));
  }, [classes, selectedExam]);

  useEffect(() => {
    if (classId && !availableClasses.some((c) => c.id === classId)) {
      setClassId("");
    }
  }, [availableClasses, classId]);

  const generateReport = async () => {
    if (!madrassaId || !examId || !classId) {
      toast.error("Please select an Exam and a Class.");
      return;
    }

    setLoading(true);
    try {
      const [resultDoc, studentsRes] = await Promise.all([
        resultService.getResults(examId, classId),
        studentService.searchStudents(madrassaId, { classId }, 500),
      ]);

      if (!resultDoc || !resultDoc.students) {
        setResultMeta(null);
        setRows([]);
        setHasGenerated(true);
        toast.info("No generated results found for this exam and class.");
        return;
      }

      const studentMap = new Map(studentsRes.students.map((s) => [s.studentId, s]));

      const unsorted = Object.entries(resultDoc.students).map(([studentId, res]) => {
        const student = studentMap.get(studentId);
        const absentSet = new Set(res.absentSubjects || []);
        const failedLabels = (res.failedSubjects || []).map((subName) =>
          absentSet.has(subName) ? `${subName} (AB)` : subName
        );
        return {
          rank: res.rank || 0,
          studentId,
          admissionNo: student?.admissionNo || "-",
          studentName: student?.name || studentId,
          obtainedMarks: res.obtainedMarks,
          totalMarks: res.totalMarks,
          marksSummary: `${res.obtainedMarks} / ${res.totalMarks}`,
          percentage: res.percentage,
          grade: res.grade,
          failedSubjects: failedLabels.length ? failedLabels.join(", ") : "-",
          resultStatus: res.resultStatus,
        };
      });

      // Compute tie-aware ranks for PASS students (using stored rank or fallback for older results)
      const passedSorted = unsorted
        .filter((r) => r.resultStatus === "PASS")
        .sort((a, b) => b.obtainedMarks - a.obtainedMarks || b.percentage - a.percentage);
      let prevMarks: number | null = null;
      let tieRank = 0;
      const computedRankMap = new Map<string, number>();
      passedSorted.forEach((item, idx) => {
        if (item.rank > 0) {
          computedRankMap.set(item.studentId, item.rank);
        } else {
          if (prevMarks === null || item.obtainedMarks !== prevMarks) {
            tieRank = idx + 1;
            prevMarks = item.obtainedMarks;
          }
          computedRankMap.set(item.studentId, tieRank);
        }
      });

      const ranked = unsorted
        .map((item) => ({
          ...item,
          rank: item.resultStatus === "PASS" ? computedRankMap.get(item.studentId) || 0 : 0,
        }))
        .sort((a, b) => {
          if (a.rank > 0 && b.rank > 0) return a.rank - b.rank;
          if (a.rank > 0) return -1;
          if (b.rank > 0) return 1;
          return b.percentage - a.percentage;
        });

      setResultMeta({
        published: resultDoc.published,
        passCount: resultDoc.passCount,
        failCount: resultDoc.failCount,
        totalStudents: resultDoc.totalStudents,
      });
      setRows(ranked);
      setHasGenerated(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load examination results");
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = useMemo(() => {
    if (statusFilter === "ALL") return rows;
    return rows.filter((r) => r.resultStatus === statusFilter);
  }, [rows, statusFilter]);

  const columns: (PdfColumn<ExamResultRow> & {
    cell?: (row: ExamResultRow) => React.ReactNode;
  })[] = [
    {
      header: "Rank",
      dataKey: "rank",
      align: "center",
      cell: (r) => (r.rank > 0 ? `#${r.rank}` : "—"),
      formatValue: (r) => (r.rank > 0 ? `#${r.rank}` : "-"),
    },
    { header: "Adm No", dataKey: "admissionNo" },
    { header: "Student Name", dataKey: "studentName" },
    { header: "Marks", dataKey: "marksSummary", align: "right" },
    {
      header: "%",
      dataKey: "percentage",
      align: "right",
      cell: (r) => `${r.percentage}%`,
      formatValue: (r) => `${r.percentage}%`,
    },
    { header: "Grade", dataKey: "grade", align: "center" },
    { header: "Failed Subjects", dataKey: "failedSubjects" },
    {
      header: "Result",
      dataKey: "resultStatus",
      align: "center",
      cell: (r) => (
        <Badge
          variant={r.resultStatus === "PASS" ? "default" : "destructive"}
          className="text-[11px]"
        >
          {r.resultStatus}
        </Badge>
      ),
    },
  ];

  const selectedClassName =
    classes.find((c) => c.id === classId)?.name || classId || "Selected Class";
  const selectedExamName = selectedExam?.name || examId || "Selected Exam";
  const passRate =
    resultMeta && resultMeta.totalStudents > 0
      ? Math.round((resultMeta.passCount / resultMeta.totalStudents) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Exam Results Report</CardTitle>
          <CardDescription>
            Check class exam marks and download the result sheet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Exam *</label>
              <Select value={examId} onValueChange={setExamId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Exam" />
                </SelectTrigger>
                <SelectContent>
                  {exams.map((e) => (
                    <SelectItem key={e.id} value={e.id as string}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Class *</label>
              <Select value={classId} onValueChange={setClassId} disabled={!examId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Class" />
                </SelectTrigger>
                <SelectContent>
                  {availableClasses.map((c) => (
                    <SelectItem key={c.id} value={c.id as string}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Show</label>
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as "ALL" | "PASS" | "FAIL")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Students</SelectItem>
                  <SelectItem value="PASS">Passed Only</SelectItem>
                  <SelectItem value="FAIL">Failed Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={generateReport} disabled={loading || !examId || !classId}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Show Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {hasGenerated ? (
        <>
          {resultMeta && (
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Students</CardTitle>
                  <Award className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{resultMeta.totalStudents}</div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {resultMeta.published ? "Shown to Parents" : "Not Published Yet"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Passed</CardTitle>
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{resultMeta.passCount}</div>
                  <p className="text-xs text-muted-foreground mt-1">{passRate}% Pass Rate</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Failed</CardTitle>
                  <XCircle className="h-4 w-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{resultMeta.failCount}</div>
                  <p className="text-xs text-muted-foreground mt-1">Needs support</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Showing</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{filteredRows.length}</div>
                  <p className="text-xs text-muted-foreground mt-1">Filter: {statusFilter}</p>
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle>Results List</CardTitle>
              <ExportButtons
                data={filteredRows}
                columns={columns}
                filename={`Exam_Result_${selectedExamName}_${selectedClassName}`}
                title="Examination Result Sheet"
                pdfOptions={{
                  subtitle: `${selectedExamName} — ${selectedClassName}`,
                  reportingPeriod: currentAcademicYear?.name || undefined,
                  metadata: [
                    { label: "Examination", value: selectedExamName },
                    { label: "Class", value: selectedClassName },
                    { label: "Result Filter", value: statusFilter },
                  ],
                  summary: resultMeta
                    ? [
                        { label: "Total Students", value: String(resultMeta.totalStudents) },
                        { label: "Passed", value: String(resultMeta.passCount) },
                        { label: "Failed", value: String(resultMeta.failCount) },
                        { label: "Pass Rate", value: `${passRate}%` },
                      ]
                    : undefined,
                }}
              />
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ReportTable columns={columns} data={filteredRows} />
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="h-56 flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-xl border-dashed border-2 p-4 text-center">
          <Search className="h-8 w-8 mb-3 opacity-25" />
          <p className="text-sm">Select an exam and class, then click Show Report.</p>
        </div>
      )}
    </div>
  );
}
