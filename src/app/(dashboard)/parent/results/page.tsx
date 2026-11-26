"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Result, Exam, Mark } from "@/types/schema";
import { Student } from "@/features/students/types";
import { resultService } from "@/features/exams/services/resultService";
import { studentService } from "@/features/students/services/studentService";
import { examService } from "@/features/exams/services/examService";
import { marksService } from "@/features/exams/services/marksService";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { AcademicYear } from "@/types/schema";
import { FileText, CheckCircle2, XCircle, ChevronDown, ChevronUp, Loader2, Trophy, GraduationCap } from "lucide-react";
import { format } from "date-fns";

function ResultCard({ result, exam, studentId }: { result: Result; exam: Exam; studentId: string }) {
  const [expanded, setExpanded] = useState(false);
  const [markDoc, setMarkDoc] = useState<Mark | null | undefined>(undefined);
  const studentRes = result.students[studentId];
  if (!studentRes) return null;

  const isPassed = studentRes.resultStatus === "PASS";
  const activeSubjects = (exam.classSubjects?.[result.classId] || exam.subjects || []);

  const loadMarks = async () => {
    if (markDoc !== undefined) {
      setExpanded(e => !e);
      return;
    }
    try {
      const doc = await marksService.getMarks(exam.id!, result.classId);
      setMarkDoc(doc);
    } catch {
      setMarkDoc(null);
    }
    setExpanded(true);
  };

  const studentMarks = markDoc?.marks?.[studentId];

  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
      <CardHeader className="p-5 pb-3 border-b border-border/60">
        <div className="flex justify-between items-start gap-2">
          <div>
            <CardTitle className="text-base font-bold text-foreground">{exam.name}</CardTitle>
            <CardDescription className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">
              {format(exam.startDate.toDate(), "MMM yyyy")} · {exam.examType}
            </CardDescription>
          </div>
          {isPassed ? (
            <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-2.5 py-1">
              <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-[#ABC270]" /> PASS
            </Badge>
          ) : (
            <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 text-xs font-semibold px-2.5 py-1">
              <XCircle className="h-3.5 w-3.5 mr-1 text-[#FDA769]" /> NEEDS ATTENTION
            </Badge>
          )}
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

        {activeSubjects.length > 0 && (
          <button onClick={loadMarks} className="text-xs font-semibold text-[#ABC270] hover:text-[#ABC270]/80 flex items-center gap-1.5 transition-colors">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            {expanded ? "Hide" : "View"} subject-wise marks breakdown
          </button>
        )}

        {expanded && activeSubjects.length > 0 && (
          <div className="space-y-1.5 mt-2 bg-muted/20 p-3 rounded-xl border border-border/60">
            {activeSubjects.map((sub: any) => {
              const m = studentMarks?.[sub.subjectName];
              const isAbsent = m?.absent;
              const obtained = isAbsent ? "AB" : (m?.marksObtained ?? "—");
              const isFailed = studentRes.failedSubjects.includes(sub.subjectName);
              return (
                <div key={sub.subjectName}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${isFailed ? "bg-[#FDA769]/15 text-[#FDA769]" : "bg-card border border-border/60"}`}>
                  <span className="font-medium text-foreground">{sub.subjectName}</span>
                  <span className={`font-bold text-xs ${isAbsent ? "text-[#FEC868]" : isFailed ? "text-[#FDA769]" : "text-foreground"}`}>
                    {isAbsent ? "ABSENT" : `${obtained} / ${sub.totalMarks}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}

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
      </CardContent>
    </Card>
  );
}

export default function ParentResultsPage() {
  const { userData, currentAcademicYear } = useAuthStore();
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
                        studentId={child.studentId}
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