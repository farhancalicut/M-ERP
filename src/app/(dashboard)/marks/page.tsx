"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Exam } from "@/types/schema";
import { examService } from "@/features/exams/services/examService";
import { useAuthStore } from "@/stores/authStore";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { format } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { AcademicYear } from "@/types/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { ArrowRight, BookOpen, Calendar, Users, Loader2 } from "lucide-react";

export default function MarksDashboardPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const { userData, currentAcademicYear } = useAuthStore();
  const [selectedYearId, setSelectedYearId] = useState<string>(currentAcademicYear?.id || "");
  const isTeacher = userData?.role === "TEACHER";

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

  const loadData = async () => {
    if (!userData?.madrassaId || !selectedYearId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      // Teachers only enter marks for ACTIVE or COMPLETED exams (not DRAFT, not ARCHIVED, unless authorized)
      // We fetch ALL and filter locally for simplicity since we don't have an "IN" query for status
      const res = await examService.getExams(userData.madrassaId, selectedYearId, "ALL", undefined, 50);
      
      let filtered = res.exams;
      if (userData.role === "TEACHER") {
        filtered = filtered.filter(e => e.status === "ACTIVE" || e.status === "COMPLETED");
        // Also filter by assigned classes if needed (teacher.assignedClasses)
        if (userData.assignedClassIds && userData.assignedClassIds.length > 0) {
           filtered = filtered.filter(e => e.classIds.some(cid => userData.assignedClassIds?.includes(cid)));
        } else {
           filtered = [];
        }
      } else {
        filtered = filtered.filter(e => e.status !== "ARCHIVED");
      }
      
      setExams(filtered);
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to load exams");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, selectedYearId, userData?.role]);

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Marks Entry</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {isTeacher ? "Select an exam to enter marks for your class." : "Select an exam to manage marks entry."}
          </p>
        </div>
        {/* Academic year selector — hidden for teachers */}
        {!isTeacher && (
          <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2 shadow-xs self-start sm:self-auto">
            <span className="text-xs font-semibold text-muted-foreground whitespace-nowrap">Year</span>
            <Select value={selectedYearId} onValueChange={setSelectedYearId}>
              <SelectTrigger className="w-[140px] sm:w-[200px] border-none h-8 shadow-none p-0 pl-1 font-medium">
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears.map(yr => (
                  <SelectItem key={yr.id!} value={yr.id!}>{yr.name} ({yr.status})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading exams...</p>
        </div>
      ) : exams.length === 0 ? (
        <div className="py-16 text-center border border-dashed rounded-xl bg-card">
          <BookOpen className="mx-auto w-8 h-8 text-muted-foreground mb-3" />
          <p className="font-semibold text-foreground">No applicable exams found</p>
          <p className="text-sm text-muted-foreground mt-1">There are no active or completed exams for this academic year.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {exams.map(exam => {
            const subjectCount = exam.classSubjects
              ? new Set(Object.values(exam.classSubjects).flatMap(subs => subs.map(s => s.subjectName))).size
              : (exam.subjects?.length || 0);

            return (
              <Card key={exam.id} className="flex flex-col hover:shadow-md transition-shadow rounded-xl">
                <CardHeader>
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant="secondary" className={
                      exam.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400" : 
                      exam.status === "COMPLETED" ? "bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400" : 
                      "bg-muted text-muted-foreground"
                    }>
                      {exam.status}
                    </Badge>
                    <Badge variant="outline" className="text-xs">{exam.examType}</Badge>
                  </div>
                  <CardTitle className="text-lg">{exam.name}</CardTitle>
                  <CardDescription className="flex items-center gap-1 text-xs">
                    <Calendar className="w-3.5 h-3.5" />
                    {format(exam.startDate.toDate(), "dd/MM/yyyy")} – {format(exam.endDate.toDate(), "dd/MM/yyyy")}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1">
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {exam.classIds?.length || 0} Classes
                    </span>
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {subjectCount} Subjects
                    </span>
                  </div>
                </CardContent>
                <CardFooter className="pt-3 border-t">
                  <Link href={`/marks/${exam.id}`} className="w-full">
                    <Button className="w-full gap-2 rounded-xl" variant={exam.status === "ACTIVE" ? "default" : "secondary"}>
                      Select Classes <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
