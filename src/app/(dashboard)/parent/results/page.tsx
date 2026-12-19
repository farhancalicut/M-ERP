"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Result, Exam, Mark, ExamSubject, AcademicYear } from "@/types/schema";
import { Student } from "@/features/students/types";
import { resultService } from "@/features/exams/services/resultService";
import { studentService } from "@/features/students/services/studentService";
import { examService } from "@/features/exams/services/examService";
import { marksService } from "@/features/exams/services/marksService";
import {
  downloadResultCardAsJpg,
  downloadResultCardAsPdf,
  shareResultCardAsJpg,
  ExportResultCardPayload,
} from "@/features/exams/utils/exportResultCard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import {
  FileText,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trophy,
  GraduationCap,
  Download,
  Share2,
  FileDown,
} from "lucide-react";
import { format } from "date-fns";

interface ResultCardProps {
  result: Result;
  exam: Exam;
  student: Student;
  madrassaName: string;
  madrassaLocation?: string | undefined;
  academicYearName?: string | undefined;
}

function ResultCard({
  result,
  exam,
  student,
  madrassaName,
  madrassaLocation,
  academicYearName,
}: ResultCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [markDoc, setMarkDoc] = useState<Mark | null | undefined>(undefined);
  const [resolvedSubjects, setResolvedSubjects] = useState<ExamSubject[]>(
    () => exam.classSubjects?.[result.classId] || exam.subjects || []
  );
  const [exportingType, setExportingType] = useState<"jpg" | "share" | "pdf" | null>(null);

  const studentId = student.studentId;
  const studentRes = result.students[studentId];
  if (!studentRes) return null;

  const isPassed = studentRes.resultStatus === "PASS";
  const examDateLabel = format(exam.startDate.toDate(), "MMM yyyy");

  const ensureCardData = async (): Promise<{
    loadedMarks: Mark | null;
    subjects: ExamSubject[];
  }> => {
    let loadedMarks = markDoc;
    if (loadedMarks === undefined) {
      try {
        loadedMarks = await marksService.getMarks(exam.id!, result.classId);
      } catch {
        loadedMarks = null;
      }
      setMarkDoc(loadedMarks);
    }

    let subjects = resolvedSubjects;
    if (subjects.length === 0) {
      try {
        subjects = await examService.resolveClassSubjects(exam, result.classId);
        setResolvedSubjects(subjects);
      } catch {
        // Keep empty if unable to fetch
      }
    }

    return { loadedMarks, subjects };
  };

  const toggleMarks = async () => {
    if (markDoc !== undefined) {
      setExpanded((e) => !e);
      return;
    }
    await ensureCardData();
    setExpanded(true);
  };

  const buildExportPayload = async (): Promise<ExportResultCardPayload> => {
    const { loadedMarks, subjects } = await ensureCardData();
    return {
      madrassaName,
      madrassaLocation,
      academicYearName,
      studentName: student.name,
      admissionNo: student.admissionNo || student.studentId,
      className: student.className,
      examName: exam.name,
      examType: exam.examType,
      examDateLabel,
      studentResult: studentRes,
      subjects,
      subjectMarks: loadedMarks?.marks?.[studentId],
      includeCE: exam.includeCE,
      maxCEMarks: exam.maxCEMarks,
    };
  };

  const handleDownloadJpg = async () => {
    try {
      setExportingType("jpg");
      const payload = await buildExportPayload();
      downloadResultCardAsJpg(payload);
      toast.success("Result card saved as image. Ready to share!");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to save result image.");
    } finally {
      setExportingType(null);
    }
  };

  const handleShare = async () => {
    try {
      setExportingType("share");
      const payload = await buildExportPayload();
      const outcome = await shareResultCardAsJpg(payload);
      if (outcome === "downloaded") {
        toast.success("Result image saved! You can now share it on WhatsApp or Status.");
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to share result card.");
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setExportingType("pdf");
      const payload = await buildExportPayload();
      await downloadResultCardAsPdf(payload);
      toast.success("Result card downloaded as PDF.");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to download PDF.");
    } finally {
      setExportingType(null);
    }
  };

  const studentMarks = markDoc?.marks?.[studentId];

  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
      <CardHeader className="p-5 pb-3 border-b border-border/60 bg-muted/20">
        <div className="flex justify-between items-start gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground truncate">
              {madrassaName}
            </p>
            <CardTitle className="text-base font-bold text-foreground mt-0.5">{exam.name}</CardTitle>
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">
              {examDateLabel} · {exam.examType}
            </CardDescription>
          </div>
          {isPassed ? (
            <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-2.5 py-1 shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-[#ABC270]" /> PASS
            </Badge>
          ) : (
            <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 text-xs font-semibold px-2.5 py-1 shrink-0">
              <XCircle className="h-3.5 w-3.5 mr-1 text-[#FDA769]" /> NEEDS ATTENTION
            </Badge>
          )}
        </div>

        {/* Student & Class strip inside the card */}
        <div className="mt-3 pt-2.5 border-t border-border/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-foreground">{student.name}</span>
          <span className="text-muted-foreground">
            {student.className ? `${student.className} · ` : ""}Adm: {student.admissionNo || student.studentId}
          </span>
        </div>
      </CardHeader>
      <CardContent className="p-5 space-y-4">
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="bg-muted/30 border border-border/80 rounded-xl p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Marks</p>
            <p className="font-bold text-base text-foreground mt-0.5">{studentRes.obtainedMarks} / {studentRes.totalMarks}</p>
          </div>
          <div className="bg-muted/30 border border-border/80 rounded-xl p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Score</p>
            <p className="font-bold text-base text-foreground mt-0.5">{studentRes.percentage}%</p>
          </div>
          <div className="bg-[#ABC270]/15 border border-[#ABC270]/30 rounded-xl p-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#473C33] dark:text-[#ABC270]">Grade</p>
            <p className="font-bold text-base text-[#473C33] dark:text-[#ABC270] mt-0.5">{studentRes.grade}</p>
          </div>
        </div>

        {studentRes.failedSubjects.length > 0 && (
          <div className="text-xs bg-[#FDA769]/15 border border-[#FDA769]/30 rounded-xl p-3">
            <span className="font-bold text-[#FDA769]">Needs Improvement: </span>
            <span className="text-foreground">{studentRes.failedSubjects.join(", ")}</span>
          </div>
        )}

        <button
          type="button"
          onClick={toggleMarks}
          className="text-xs font-semibold text-[#473C33] dark:text-[#ABC270] hover:opacity-80 flex items-center gap-1.5 transition-opacity"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {expanded ? "Hide" : "View"} subject-wise marks breakdown
        </button>

        {expanded && (
          <div className="space-y-1.5 mt-2 bg-muted/20 p-3 rounded-xl border border-border/60">
            {resolvedSubjects.length > 0 ? resolvedSubjects.map((sub) => {
              const m = studentMarks?.[sub.subjectName];
              const isAbsent = m?.absent;
              const obtained = isAbsent ? "AB" : (m?.marksObtained ?? "—");
              const isFailed = studentRes.failedSubjects.includes(sub.subjectName);
              const showCE = Boolean(exam.includeCE && exam.maxCEMarks && exam.maxCEMarks > 0);
              const ceDisplay = !isAbsent && m?.ceMarksObtained !== undefined && m?.ceMarksObtained !== null
                ? ` · CE: ${m.ceMarksObtained}/${exam.maxCEMarks}`
                : "";
              return (
                <div key={sub.subjectName}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${isFailed ? "bg-[#FDA769]/15 text-[#FDA769]" : "bg-card border border-border/60"}`}>
                  <span className="font-medium text-foreground">{sub.subjectName}</span>
                  <span className={`font-bold text-xs ${isAbsent ? "text-[#FEC868]" : isFailed ? "text-[#FDA769]" : "text-foreground"}`}>
                    {isAbsent ? "ABSENT" : `${obtained} / ${sub.totalMarks}${showCE ? ceDisplay : ""}`}
                  </span>
                </div>
              );
            }) : (
              <p className="text-xs text-muted-foreground text-center py-2">
                No subject breakdown available for this exam.
              </p>
            )}
          </div>
        )}

        {(studentRes.isPromoted === true || studentRes.isPromoted === false) && (
          <div className="flex gap-2 flex-wrap pt-1">
            {studentRes.isPromoted === true && (
              <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-3 py-1 rounded-full">
                PROMOTED TO NEXT CLASS
              </Badge>
            )}
            {studentRes.isPromoted === false && (
              <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 text-xs font-semibold px-3 py-1 rounded-full">
                RETAINED
              </Badge>
            )}
          </div>
        )}

        {/* Share & Download Actions */}
        <div className="pt-3 border-t border-border/60 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadJpg}
            disabled={exportingType !== null}
            className="flex-1 min-w-[110px] rounded-xl text-xs font-semibold h-9"
          >
            {exportingType === "jpg" ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5 mr-1.5" />
            )}
            Save Image
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleShare}
            disabled={exportingType !== null}
            className="flex-1 min-w-[100px] rounded-xl text-xs font-semibold h-9"
          >
            {exportingType === "share" ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <Share2 className="h-3.5 w-3.5 mr-1.5" />
            )}
            Share
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadPdf}
            disabled={exportingType !== null}
            className="rounded-xl text-xs font-semibold h-9 px-3"
          >
            {exportingType === "pdf" ? (
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5 mr-1.5" />
            )}
            PDF
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ParentResultsPage() {
  const { userData, currentAcademicYear, madrassa } = useAuthStore();
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>(currentAcademicYear?.id || "");
  const [children, setChildren] = useState<Student[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [examMap, setExamMap] = useState<Record<string, Exam>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchYears = async () => {
      if (!userData?.madrassaId) return;
      try {
        const res = await academicYearService.getAcademicYears(userData.madrassaId, "ALL", undefined, 50);
        setAcademicYears(res.years);
      } catch {}
    };
    fetchYears();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId]);

  useEffect(() => {
    if (!userData?.madrassaId || !selectedYearId || userData.role !== "PARENT") return;
    const load = async () => {
      try {
        setLoading(true);
        const myChildren = await studentService.getParentStudents(userData.madrassaId, userData.uid);
        setChildren(myChildren);
        const childIds = myChildren.map((c: Student) => c.studentId);
        if (childIds.length === 0) { setLoading(false); return; }
        const publishedResults = await resultService.getStudentPublishedResults(userData.madrassaId, selectedYearId, childIds);
        setResults(publishedResults);
        const examIds = Array.from(new Set(publishedResults.map(r => r.examId)));
        const examDocs = (await Promise.all(examIds.map(id => examService.getExam(id)))).filter(Boolean) as Exam[];
        const eMap: Record<string, Exam> = {};
        examDocs.forEach(e => { eMap[e.id!] = e; });
        setExamMap(eMap);
      } catch (error: unknown) {
        toast.error(error instanceof Error ? error.message : "Failed to load results.");
      } finally {
        setLoading(false);
      }
    };
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData, selectedYearId]);

  if (userData?.role !== "PARENT") return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" />
            Academic Results
          </h1>
          <p className="text-muted-foreground text-sm mt-1">View examination results for your children.</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">Year:</span>
          <Select value={selectedYearId} onValueChange={setSelectedYearId}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <SelectValue placeholder="Select Academic Year" />
            </SelectTrigger>
            <SelectContent>
              {academicYears.map(yr => (
                <SelectItem key={yr.id!} value={yr.id!}>{yr.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Loading results...</p>
        </div>
      ) : children.length === 0 ? (
        <div className="bg-card rounded-lg border shadow-sm p-12 text-center text-muted-foreground">
          <GraduationCap className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p>No children found linked to your account.</p>
        </div>
      ) : results.length === 0 ? (
        <div className="bg-card rounded-lg border shadow-sm p-12 text-center text-muted-foreground">
          <Trophy className="h-10 w-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No results yet</p>
          <p className="text-sm mt-1">Results will appear here once your school publishes them.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {children.map(child => {
            const childResults = results.filter(r => !!r.students[child.studentId]);
            if (childResults.length === 0) return null;
            return (
              <div key={child.studentId} className="space-y-4">
                <h2 className="text-lg font-semibold border-b pb-2 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  {child.name}
                  <span className="text-muted-foreground text-sm font-normal">· {child.admissionNo}</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {childResults
                    .filter(r => examMap[r.examId])
                    .sort((a, b) => {
                      const ea = examMap[a.examId]!;
                      const eb = examMap[b.examId]!;
                      return eb.startDate.toMillis() - ea.startDate.toMillis();
                    })
                    .map(result => (
                      <ResultCard
                        key={result.id}
                        result={result}
                        exam={examMap[result.examId]!}
                        student={child}
                        madrassaName={madrassa?.name || "Madrassa"}
                        madrassaLocation={[madrassa?.city, madrassa?.state].filter(Boolean).join(", ") || undefined}
                        academicYearName={academicYears.find(y => y.id === selectedYearId)?.name}
                      />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}