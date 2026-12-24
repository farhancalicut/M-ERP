"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  FileBarChart,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Award,
  List,
  LayoutGrid,
  MessageCircle,
  Check,
} from "lucide-react";
import { buildExamResultMessage, formatWhatsAppPhone, openWhatsAppChat } from "@/utils/whatsapp";
import { Button } from "@/components/ui/button";
import { Exam, Class, Result, Mark, StudentResult } from "@/types/schema";
import { Student } from "@/features/students/types";
import { examService } from "@/features/exams/services/examService";
import { classService } from "@/features/academic/services/classService";
import { marksService } from "@/features/exams/services/marksService";
import { resultService } from "@/features/exams/services/resultService";
import { studentService } from "@/features/students/services/studentService";
import { isValidRollNumber } from "@/features/students/utils/rollNumberUtils";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function ResultsGenerationPage({ params }: { params: { examId: string; classId: string } }) {
  const router = useRouter();
  const { userData, madrassa, currentAcademicYear } = useAuthStore();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [cls, setCls] = useState<Class | null>(null);
  const [resultDoc, setResultDoc] = useState<Result | null>(null);
  const [markDoc, setMarkDoc] = useState<Mark | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [viewMode, setViewMode] = useState<"summary" | "broadsheet">("summary");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [sendingWaId, setSendingWaId] = useState<string | null>(null);
  const [sentWaIds, setSentWaIds] = useState<Set<string>>(new Set());
  const parentMobileCacheRef = useRef<Map<string, string | null>>(new Map());

  const loadData = useCallback(async () => {
    if (!userData?.madrassaId) return;

    try {
      setLoading(true);
      
      const examDoc = await examService.getExam(params.examId);
      if (!examDoc || examDoc.madrassaId !== userData.madrassaId) {
        toast.error("Exam not found");
        router.push("/results");
        return;
      }
      
      const classDoc = await classService.getClass(params.classId);
      if (!classDoc || classDoc.madrassaId !== userData.madrassaId) {
        toast.error("Class not found");
        router.push(`/results/${params.examId}`);
        return;
      }

      const resDoc = await resultService.getResults(params.examId, params.classId);
      const mDoc = await marksService.getMarks(params.examId, params.classId);

      // Load Students
      let studentList: Student[] = [];
      if (resDoc || mDoc) {
         const targetStudentIds = resDoc ? Object.keys(resDoc.students) : mDoc?.studentIds || [];
         const studentRes = await studentService.searchStudents(userData.madrassaId, { classId: params.classId }, 500);
         studentList = studentRes.students.filter(s => targetStudentIds.includes(s.studentId));
      }

      const effectiveSubjects = await examService.resolveClassSubjects(examDoc, params.classId);
      const resolvedExam: Exam =
        effectiveSubjects.length > 0 && !(examDoc.classSubjects?.[params.classId]?.length)
          ? {
              ...examDoc,
              classSubjects: {
                ...(examDoc.classSubjects || {}),
                [params.classId]: effectiveSubjects
              }
            }
          : examDoc;

      setExam(resolvedExam);
      setCls(classDoc);
      setResultDoc(resDoc);
      setMarkDoc(mDoc);
      setStudents(studentList);

    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to load results.");
    } finally {
      setLoading(false);
    }
  }, [userData, params.examId, params.classId, router]);

  useEffect(() => {
    loadData();
  }, [userData, loadData, router]);

  const handleGenerate = async () => {
    if (!userData) return;
    const uid = userData.uid || (userData as any).id || "SYSTEM";
    try {
      setIsProcessing(true);
      await resultService.generateResults(params.examId, params.classId, uid);
      toast.success("Results generated successfully.");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to generate results.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePublish = async () => {
    if (!userData) return;
    if (!confirm("Are you sure you want to publish these results? Parents will be able to view them immediately.")) return;
    const uid = userData.uid || (userData as any).id || "SYSTEM";
    try {
      setIsProcessing(true);
      await resultService.publishResults(params.examId, params.classId, uid);
      toast.success("Results published successfully.");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to publish results.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!userData) return;
    if (!confirm("Are you sure you want to unpublish these results?")) return;
    const uid = userData.uid || (userData as any).id || "SYSTEM";
    try {
      setIsProcessing(true);
      await resultService.unpublishResults(params.examId, params.classId, uid);
      toast.success("Results unpublished successfully.");
      await loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to unpublish results.");
    } finally {
      setIsProcessing(false);
    }
  };

  const activeSubjects = useMemo(
    () => (exam ? exam.classSubjects?.[params.classId] || exam.subjects || [] : []),
    [exam, params.classId]
  );

  const rankedEntries = useMemo(() => {
    if (!resultDoc) return [];
    const list = students
      .map((student) => {
        const res = resultDoc.students[student.studentId];
        return res ? { student, res } : null;
      })
      .filter((item): item is { student: Student; res: StudentResult } => item !== null);

    // Compute tie-aware rank fallback for older generated results without stored rank
    const passed = list
      .filter((item) => item.res.resultStatus === "PASS")
      .sort(
        (a, b) =>
          b.res.obtainedMarks - a.res.obtainedMarks || b.res.percentage - a.res.percentage
      );

    let prevScore: number | null = null;
    let currentRank = 0;
    const rankMap = new Map<string, number>();
    passed.forEach((item, idx) => {
      if (item.res.rank && item.res.rank > 0) {
        rankMap.set(item.student.studentId, item.res.rank);
      } else {
        if (prevScore === null || item.res.obtainedMarks !== prevScore) {
          currentRank = idx + 1;
          prevScore = item.res.obtainedMarks;
        }
        rankMap.set(item.student.studentId, currentRank);
      }
    });

    return list
      .map((item) => ({
        student: item.student,
        res: item.res,
        rank:
          item.res.resultStatus === "PASS"
            ? rankMap.get(item.student.studentId) || 0
            : 0,
      }))
      .sort((a, b) => {
        if (a.rank > 0 && b.rank > 0) return a.rank - b.rank;
        if (a.rank > 0) return -1;
        if (b.rank > 0) return 1;
        return b.res.obtainedMarks - a.res.obtainedMarks;
      });
  }, [resultDoc, students]);

  const absentStudentCount = useMemo(() => {
    if (!resultDoc) return 0;
    if (typeof resultDoc.absentCount === "number") return resultDoc.absentCount;
    return Object.values(resultDoc.students).filter(
      (r) => (r.absentSubjects?.length || 0) > 0
    ).length;
  }, [resultDoc]);

  const topScorer = useMemo(
    () => rankedEntries.find((item) => item.rank === 1) || null,
    [rankedEntries]
  );

  const showCE = Boolean(exam?.includeCE && exam?.maxCEMarks && exam.maxCEMarks > 0);

  const formatBroadsheetSubjectCell = (studentId: string, subjectName: string): string => {
    const m = markDoc?.marks?.[studentId]?.[subjectName];
    if (!m) return "-";
    if (m.absent) return "AB";
    if (m.marksObtained === null || m.marksObtained === undefined) return "-";
    if (showCE && m.ceMarksObtained !== null && m.ceMarksObtained !== undefined) {
      return `${m.marksObtained}+${m.ceMarksObtained}`;
    }
    return String(m.marksObtained);
  };

  const handleDownloadBroadsheetPdf = async () => {
    if (!exam || !cls || !resultDoc || rankedEntries.length === 0) return;
    setExportingPdf(true);
    try {
      type BroadsheetRow = {
        rank: string;
        rollNo: string;
        admissionNo: string;
        studentName: string;
        total: string;
        percentage: string;
        grade: string;
        status: string;
        [key: string]: string;
      };

      const rowsData: BroadsheetRow[] = rankedEntries.map(({ student, res, rank }) => {
        const row: BroadsheetRow = {
          rank: rank > 0 ? `#${rank}` : "-",
          rollNo: isValidRollNumber(student.rollNumber) ? String(student.rollNumber) : "-",
          admissionNo: student.admissionNo || student.studentId,
          studentName: student.name,
          total: `${res.obtainedMarks}/${res.totalMarks}`,
          percentage: `${res.percentage}%`,
          grade: res.grade,
          status: res.resultStatus,
        };
        activeSubjects.forEach((sub, idx) => {
          row[`sub_${idx}`] = formatBroadsheetSubjectCell(student.studentId, sub.subjectName);
        });
        return row;
      });

      const columns: PdfColumn<BroadsheetRow>[] = [
        { header: "Rank", dataKey: "rank", align: "center", cellWidth: 12 },
        { header: "Roll", dataKey: "rollNo", align: "center", cellWidth: 12 },
        { header: "Adm No", dataKey: "admissionNo", cellWidth: 22 },
        { header: "Student Name", dataKey: "studentName" },
        ...activeSubjects.map((sub, idx) => ({
          header: `${sub.subjectName} (${sub.totalMarks + (showCE ? exam.maxCEMarks || 0 : 0)})`,
          dataKey: `sub_${idx}`,
          align: "center" as const,
        })),
        { header: "Total", dataKey: "total", align: "center" },
        { header: "%", dataKey: "percentage", align: "center" },
        { header: "Grade", dataKey: "grade", align: "center" },
        { header: "Result", dataKey: "status", align: "center" },
      ];

      const passRateStr =
        resultDoc.totalStudents > 0
          ? `${((resultDoc.passCount / resultDoc.totalStudents) * 100).toFixed(1)}%`
          : "0%";

      const saved = await exportService.exportToPdf(
        rowsData,
        columns,
        `${exam.name} — ${cls.name} Broadsheet`,
        `${cls.name}_${exam.name}_Broadsheet`,
        {
          subtitle: "Consolidated Class Result & Subject-wise Marks",
          madrassa: madrassa || undefined,
          academicYearName: currentAcademicYear?.name,
          generatedBy: userData?.displayName,
          orientation: "landscape",
          dense: activeSubjects.length >= 4,
          summary: [
            { label: "Total Students", value: String(resultDoc.totalStudents) },
            { label: "Passed", value: String(resultDoc.passCount) },
            { label: "Failed", value: String(resultDoc.failCount) },
            { label: "Pass Rate", value: passRateStr },
          ],
        }
      );
      toast.success(`Downloaded ${saved}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download broadsheet PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleWhatsAppShare = async (student: Student, res: StudentResult, rank: number) => {
    if (!exam || !cls || !student.parentId) {
      toast.error("No parent account linked for this student.");
      return;
    }
    setSendingWaId(student.studentId);
    try {
      let mobile = parentMobileCacheRef.current.get(student.parentId);
      if (mobile === undefined) {
        const parentSnap = await getDoc(doc(db, "parents", student.parentId));
        mobile = parentSnap.exists() ? (parentSnap.data()?.mobile as string | undefined) || null : null;
        parentMobileCacheRef.current.set(student.parentId, mobile);
      }

      if (!formatWhatsAppPhone(mobile)) {
        toast.error(`No valid parent WhatsApp number found for ${student.name}.`);
        return;
      }

      const message = buildExamResultMessage({
        madrassaName: madrassa?.name,
        studentName: student.name,
        className: cls.name,
        examName: exam.name,
        obtainedMarks: res.obtainedMarks,
        totalMarks: res.totalMarks,
        percentage: res.percentage,
        grade: res.grade,
        resultStatus: res.resultStatus,
        rank: rank > 0 ? rank : undefined,
        remark: res.remark,
      });

      if (openWhatsAppChat(mobile, message)) {
        setSentWaIds((prev) => new Set(prev).add(student.studentId));
      }
    } catch {
      toast.error("Failed to fetch parent contact number.");
    } finally {
      setSendingWaId(null);
    }
  };

  const handleExportExcel = async () => {
    if (!exam || !cls || rankedEntries.length === 0) return;
    try {
      const excelRows = rankedEntries.map(({ student, res, rank }) => {
        const record: Record<string, string | number> = {
          Rank: rank > 0 ? rank : "-",
          "Roll No": isValidRollNumber(student.rollNumber) ? student.rollNumber : "-",
          "Admission No": student.admissionNo || student.studentId,
          "Student Name": student.name,
        };
        activeSubjects.forEach((sub) => {
          record[`${sub.subjectName} (${sub.totalMarks + (showCE ? exam.maxCEMarks || 0 : 0)})`] =
            formatBroadsheetSubjectCell(student.studentId, sub.subjectName);
        });
        record["Obtained Marks"] = res.obtainedMarks;
        record["Total Marks"] = res.totalMarks;
        record["Percentage (%)"] = res.percentage;
        record["Grade"] = res.grade;
        record["Result"] = res.resultStatus;
        return record;
      });
      const { exportUtils } = await import("@/lib/exportUtils");
      await exportUtils.exportToExcel(excelRows, `${cls.name}_${exam.name}_Results`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export Excel");
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-center max-w-7xl mx-auto">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading results data...</p>
      </div>
    );
  }

  if (!exam || !cls) return null;

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" asChild className="rounded-xl">
          <Link href={`/results/${exam.id}`}>
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Classes
          </Link>
        </Button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Results — {cls.name}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{exam.name}</p>
        </div>
      </div>

      {!resultDoc ? (
        <Card className="rounded-xl shadow-xs">
          <CardHeader>
             <CardTitle>Generate Results</CardTitle>
             <CardDescription>Results have not been calculated for this class yet.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
             {markDoc ? (
               <div className="flex flex-wrap items-center gap-4">
                 <span className="text-sm">
                   Marks Status:{" "}
                   <Badge variant={markDoc.status === "LOCKED" ? "default" : "secondary"}>
                     {markDoc.status}
                   </Badge>
                 </span>
                 {markDoc.status === "LOCKED" ? (
                   <Button onClick={handleGenerate} disabled={isProcessing} className="rounded-xl gap-2">
                     {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileBarChart className="h-4 w-4" />}
                     Generate Now
                   </Button>
                 ) : (
                   <div className="text-sm text-rose-600 dark:text-rose-400 font-medium">
                     Marks must be locked before generating results.
                   </div>
                 )}
               </div>
             ) : (
               <div className="text-sm text-muted-foreground">
                 Marks document has not been initialized for this class yet.
               </div>
             )}
          </CardContent>
        </Card>
      ) : (
        <>
          {(() => {
            const marksUnlocked = markDoc && markDoc.status !== "LOCKED";
            const marksLockedAfterGen =
              markDoc?.status === "LOCKED" &&
              typeof markDoc.lockedAt?.toMillis === "function" &&
              typeof resultDoc.generatedAt?.toMillis === "function" &&
              markDoc.lockedAt.toMillis() > resultDoc.generatedAt.toMillis();

            if (!marksUnlocked && !marksLockedAfterGen) return null;

            return (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      {marksUnlocked
                        ? "Marks were unlocked after these results were generated"
                        : "Marks were updated after these results were generated"}
                    </p>
                    <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                      {marksUnlocked
                        ? "Lock the updated marks in Mark Entry first, then recalculate results so scores stay accurate."
                        : "Recalculate results to apply the updated marks to student grades and pass/fail status."}
                    </p>
                  </div>
                </div>
                {marksLockedAfterGen && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleGenerate}
                    disabled={isProcessing}
                    className="rounded-xl gap-1.5 shrink-0"
                  >
                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    {resultDoc.published ? "Recalculate & Update" : "Recalculate Results"}
                  </Button>
                )}
              </div>
            );
          })()}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-muted/30 p-4 rounded-xl border">
             <div className="flex flex-wrap items-center gap-4">
               <div>
                 <div className="text-xs text-muted-foreground mb-1">Status</div>
                 <Badge variant={resultDoc.published ? "default" : "secondary"}>
                   {resultDoc.published ? "PUBLISHED" : "DRAFT (Not Visible)"}
                 </Badge>
               </div>
               <div className="pl-4 border-l">
                 <div className="text-xs text-muted-foreground mb-0.5">Pass Rate</div>
                 <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                   {resultDoc.totalStudents > 0 ? ((resultDoc.passCount / resultDoc.totalStudents) * 100).toFixed(1) : 0}%
                 </div>
               </div>
               <div className="pl-4 border-l">
                 <div className="text-xs text-muted-foreground mb-0.5">Passed / Failed</div>
                 <div className="font-semibold text-foreground">
                   {resultDoc.passCount} / {resultDoc.failCount}
                 </div>
               </div>
               {absentStudentCount > 0 && (
                 <div className="pl-4 border-l">
                   <div className="text-xs text-muted-foreground mb-0.5">Absent (1+ sub)</div>
                   <div className="font-semibold text-amber-600 dark:text-amber-400">
                     {absentStudentCount}
                   </div>
                 </div>
               )}
               {topScorer && (
                 <div className="pl-4 border-l hidden md:block">
                   <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                     <Award className="h-3 w-3 text-amber-500" /> Top Scorer
                   </div>
                   <div className="font-semibold text-foreground text-sm">
                     {topScorer.student.name} ({topScorer.res.percentage}%)
                   </div>
                 </div>
               )}
             </div>
             <div className="flex items-center gap-2 flex-wrap">
               <Button
                 type="button"
                 variant="outline"
                 size="sm"
                 onClick={handleExportExcel}
                 disabled={rankedEntries.length === 0}
                 className="rounded-xl gap-1.5"
               >
                 <FileSpreadsheet className="h-4 w-4" />
                 Excel
               </Button>
               <Button
                 type="button"
                 variant="outline"
                 size="sm"
                 onClick={handleDownloadBroadsheetPdf}
                 disabled={exportingPdf || rankedEntries.length === 0}
                 className="rounded-xl gap-1.5"
               >
                 {exportingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                 Broadsheet PDF
               </Button>
               {resultDoc.published ? (
                  <Button variant="outline" onClick={handleUnpublish} disabled={isProcessing} className="rounded-xl gap-2">
                    {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <EyeOff className="h-4 w-4" />}
                    Unpublish
                  </Button>
               ) : (
                 <>
                   <Button variant="outline" onClick={handleGenerate} disabled={isProcessing} className="rounded-xl gap-2">
                     {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                     Regenerate
                   </Button>
                   <Button onClick={handlePublish} disabled={isProcessing} className="rounded-xl gap-2">
                     {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                     Publish Results
                   </Button>
                 </>
               )}
             </div>
          </div>

          {/* Summary vs Subject Broadsheet Switcher */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 bg-muted/40 p-1 rounded-xl border">
              <Button
                type="button"
                size="sm"
                variant={viewMode === "summary" ? "default" : "ghost"}
                onClick={() => setViewMode("summary")}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
              >
                <List className="h-3.5 w-3.5" />
                Result Summary
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewMode === "broadsheet" ? "default" : "ghost"}
                onClick={() => setViewMode("broadsheet")}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Subject-Wise Marks
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Sorted by Class Rank (ties share the same rank)
            </p>
          </div>

          <div className="border rounded-xl overflow-x-auto bg-card text-card-foreground shadow-xs">
            {viewMode === "summary" ? (
              <Table className="min-w-[750px]">
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-center w-16">Rank</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead className="text-center">Total Marks</TableHead>
                    <TableHead className="text-center">Obtained</TableHead>
                    <TableHead className="text-center">Percentage</TableHead>
                    <TableHead className="text-center">Grade (Pt)</TableHead>
                    <TableHead>Subject Marks</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Share</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankedEntries.map(({ student, res, rank }) => {
                    const absentSet = new Set(res.absentSubjects || []);
                    return (
                      <TableRow key={student.studentId}>
                        <TableCell className="text-center font-bold">
                          {rank > 0 ? (
                            <Badge variant="outline" className="font-bold">#{rank}</Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          <div>{student.name}</div>
                          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-1.5">
                            {isValidRollNumber(student.rollNumber) && (
                              <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                                Roll #{student.rollNumber} ·
                              </span>
                            )}
                            <span>{student.admissionNo || student.studentId}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">{res.totalMarks}</TableCell>
                        <TableCell className="text-center font-semibold">{res.obtainedMarks}</TableCell>
                        <TableCell className="text-center font-semibold">{res.percentage}%</TableCell>
                        <TableCell className="text-center font-medium">
                          {res.grade} <span className="text-muted-foreground text-xs">({res.gradePoint})</span>
                        </TableCell>
                        <TableCell>
                          {markDoc && activeSubjects.length > 0 ? (
                            <div className="flex flex-wrap gap-1 max-w-[320px]">
                              {activeSubjects.map((sub) => {
                                const val = formatBroadsheetSubjectCell(student.studentId, sub.subjectName);
                                const isAbs = val === "AB" || absentSet.has(sub.subjectName);
                                const isFailed = res.failedSubjects.includes(sub.subjectName);
                                return (
                                  <Badge
                                    key={sub.subjectName}
                                    variant={isAbs ? "secondary" : isFailed ? "destructive" : "outline"}
                                    className={`text-[10px] py-0 font-semibold ${
                                      isAbs
                                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-0"
                                        : isFailed
                                          ? ""
                                          : "bg-muted/60 text-foreground border-border/70"
                                    }`}
                                  >
                                    {sub.subjectName}: {val}
                                  </Badge>
                                );
                              })}
                            </div>
                          ) : res.failedSubjects.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {res.failedSubjects.map((subName) => {
                                const isAbs = absentSet.has(subName);
                                return (
                                  <Badge
                                    key={subName}
                                    variant={isAbs ? "secondary" : "destructive"}
                                    className={`text-[10px] py-0 ${isAbs ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300" : ""}`}
                                  >
                                    {subName}{isAbs ? " (AB)" : ""}
                                  </Badge>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {res.resultStatus === "PASS" ? (
                              <div className="flex items-center text-emerald-700 dark:text-emerald-400 font-medium text-xs">
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Pass
                              </div>
                            ) : (
                              <div className="flex items-center text-rose-700 dark:text-rose-400 font-medium text-xs">
                                <XCircle className="w-3.5 h-3.5 mr-1" /> Fail
                              </div>
                            )}
                            {res.isPromoted === true && (
                              <Badge className="w-fit bg-blue-600 hover:bg-blue-700 text-[10px]">
                                PROMOTED
                              </Badge>
                            )}
                            {res.isPromoted === false && (
                              <Badge variant="destructive" className="w-fit text-[10px]">
                                RETAINED
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={!student.parentId || sendingWaId === student.studentId}
                            onClick={() => handleWhatsAppShare(student, res, rank)}
                            className={`h-8 px-2.5 rounded-lg text-xs font-semibold gap-1 ${
                              sentWaIds.has(student.studentId)
                                ? "border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 dark:text-emerald-300"
                                : "text-[#25D366] border-[#25D366]/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                            }`}
                            title="Send result summary to parent via WhatsApp"
                          >
                            {sendingWaId === student.studentId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : sentWaIds.has(student.studentId) ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <MessageCircle className="h-3.5 w-3.5" />
                            )}
                            WhatsApp
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <Table className="min-w-max">
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead className="text-center w-16">Rank</TableHead>
                    <TableHead className="sticky left-0 bg-muted/80 backdrop-blur-xs z-10 min-w-[180px]">
                      Student
                    </TableHead>
                    {activeSubjects.map((sub) => (
                      <TableHead key={sub.subjectName} className="text-center border-l min-w-[95px]">
                        <div className="font-semibold text-xs">{sub.subjectName}</div>
                        <div className="text-[10px] font-normal text-muted-foreground">
                          Max: {sub.totalMarks + (showCE ? exam.maxCEMarks || 0 : 0)}
                        </div>
                      </TableHead>
                    ))}
                    <TableHead className="text-center border-l">Total</TableHead>
                    <TableHead className="text-center">%</TableHead>
                    <TableHead className="text-center">Grade</TableHead>
                    <TableHead className="text-center">Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankedEntries.map(({ student, res, rank }) => (
                    <TableRow key={student.studentId}>
                      <TableCell className="text-center font-bold">
                        {rank > 0 ? `#${rank}` : "—"}
                      </TableCell>
                      <TableCell className="sticky left-0 bg-card z-10 font-medium shadow-[1px_0_0_0_rgba(0,0,0,0.06)]">
                        <div className="text-sm">{student.name}</div>
                        <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1">
                          {isValidRollNumber(student.rollNumber) && (
                            <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                              Roll #{student.rollNumber} ·
                            </span>
                          )}
                          <span>{student.admissionNo || student.studentId}</span>
                        </div>
                      </TableCell>
                      {activeSubjects.map((sub) => {
                        const val = formatBroadsheetSubjectCell(student.studentId, sub.subjectName);
                        const isAbs = val === "AB";
                        const isFailed = res.failedSubjects.includes(sub.subjectName);
                        return (
                          <TableCell
                            key={sub.subjectName}
                            className={`text-center border-l text-xs font-semibold ${
                              isAbs
                                ? "text-amber-700 dark:text-amber-400 bg-amber-50/40 dark:bg-amber-950/20"
                                : isFailed
                                  ? "text-rose-600 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/20"
                                  : ""
                            }`}
                          >
                            {val}
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-center border-l font-bold text-xs">
                        {res.obtainedMarks}/{res.totalMarks}
                      </TableCell>
                      <TableCell className="text-center font-semibold text-xs">
                        {res.percentage}%
                      </TableCell>
                      <TableCell className="text-center font-semibold text-xs">{res.grade}</TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={res.resultStatus === "PASS" ? "default" : "destructive"}
                          className="text-[10px]"
                        >
                          {res.resultStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
