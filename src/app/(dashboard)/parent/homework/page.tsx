"use client";

import { useEffect, useMemo, useState } from "react";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { submissionService } from "@/features/academic/services/submissionService";
import { subjectService } from "@/features/academic/services/subjectService";
import { studentService } from "@/features/students/services/studentService";
import { ParentStudentSwitcher } from "@/components/shared/ParentStudentSwitcher";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, BookOpen, Loader2, CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { Student, Homework, HomeworkSubmission } from "@/types/schema";
import { useAuth } from "@/hooks/useAuth";
import { formatDate } from "@/utils/date";

type ParentHwTab = "pending" | "completed" | "all";

export default function ParentHomeworkPage() {
  const { userData, currentAcademicYear } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [submissionMap, setSubmissionMap] = useState<Record<string, HomeworkSubmission>>({});
  const [subjectMap, setSubjectMap] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<ParentHwTab>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData?.madrassaId || userData?.role !== "PARENT") {
      if (userData) setLoading(false);
      return;
    }

    const parentIdentifier = (userData as any).domainId || (userData as any).uid || userData.id;
    Promise.all([
      studentService.getStudentsByParent(userData.madrassaId, parentIdentifier),
      subjectService.getSubjects(userData.madrassaId, "ALL", undefined, 200).catch(() => ({ subjects: [] })),
    ]).then(([myStudents, subRes]) => {
      const sMap: Record<string, string> = {};
      subRes.subjects.forEach((s) => {
        if (s.id) sMap[s.id] = s.name;
      });
      setSubjectMap(sMap);
      setStudents(myStudents as Student[]);
      if (myStudents.length > 0) {
        setSelectedStudentId(myStudents[0]?.studentId || "");
      } else {
        setLoading(false);
      }
    });
  }, [userData]);

  useEffect(() => {
    if (!selectedStudentId || !userData?.madrassaId || !currentAcademicYear?.id) return;

    const student = students.find(
      (s) => s.studentId === selectedStudentId || s.id === selectedStudentId
    );
    if (!student) {
      setLoading(false);
      return;
    }

    setLoading(true);
    Promise.all([
      homeworkService.getHomeworks(userData.madrassaId, currentAcademicYear.id, {
        classId: student.classId,
      }),
      submissionService
        .getStudentSubmissions(userData.madrassaId, student.studentId, undefined, 200)
        .catch(() => ({ submissions: [] as HomeworkSubmission[] })),
    ])
      .then(([hwRes, subRes]) => {
        const visibleHws = (hwRes.homeworks as unknown as Homework[]).filter(
          (h) => h.status === "PUBLISHED" || h.status === "CLOSED"
        );
        const subMap: Record<string, HomeworkSubmission> = {};
        subRes.submissions.forEach((s) => {
          subMap[s.homeworkId] = s;
        });
        setHomeworks(visibleHws);
        setSubmissionMap(subMap);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedStudentId, students, userData, currentAcademicYear]);

  const counts = useMemo(() => {
    let pending = 0;
    let completed = 0;
    for (const hw of homeworks) {
      const sub = submissionMap[hw.id!];
      const isOfflineChecked = Boolean(
        selectedStudentId && Array.isArray(hw.offlineCheckedIds) && hw.offlineCheckedIds.includes(selectedStudentId)
      );
      const isResubmit = sub?.status === "RESUBMIT";
      if ((sub && !isResubmit) || isOfflineChecked) {
        completed++;
      } else if (isResubmit || (hw.status === "PUBLISHED" && (hw.allowSubmission ?? true))) {
        pending++;
      }
    }
    return { pending, completed, all: homeworks.length };
  }, [homeworks, submissionMap, selectedStudentId]);

  const visibleHomeworks = useMemo(() => {
    return homeworks.filter((hw) => {
      const sub = submissionMap[hw.id!];
      const isOfflineChecked = Boolean(
        selectedStudentId && Array.isArray(hw.offlineCheckedIds) && hw.offlineCheckedIds.includes(selectedStudentId)
      );
      const isResubmit = sub?.status === "RESUBMIT";
      const isCompleted = (Boolean(sub) && !isResubmit) || isOfflineChecked;
      if (activeTab === "completed") return isCompleted;
      if (activeTab === "pending") {
        return !isCompleted && (isResubmit || (hw.status === "PUBLISHED" && (hw.allowSubmission ?? true)));
      }
      return true;
    });
  }, [homeworks, submissionMap, activeTab, selectedStudentId]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Homework
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            View and submit your children&apos;s homework.
          </p>
        </div>
        <ParentStudentSwitcher
          students={students}
          selectedStudentId={selectedStudentId}
          onStudentChange={setSelectedStudentId}
          disabled={loading}
        />
      </div>

      {/* Filter Tabs */}
      {!loading && homeworks.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: `All (${counts.all})` },
              { key: "pending", label: `Pending (${counts.pending})` },
              { key: "completed", label: `Submitted / Reviewed (${counts.completed})` },
            ] as { key: ParentHwTab; label: string }[]
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="sm"
              variant={activeTab === tab.key ? "default" : "outline"}
              onClick={() => setActiveTab(tab.key)}
              className="h-8 px-3.5 rounded-xl text-xs font-semibold"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      )}

      {/* Content */}
      {students.length === 0 && !loading ? (
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="py-12 text-center text-muted-foreground">
            <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">No active students found.</p>
          </CardContent>
        </Card>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
          <p className="text-muted-foreground text-sm font-medium">Loading homework...</p>
        </div>
      ) : visibleHomeworks.length === 0 ? (
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="py-12 text-center text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-[#ABC270]/20 flex items-center justify-center text-[#ABC270] mx-auto mb-3">
              <CheckCircle2 className="h-6 w-6 text-[#ABC270]" />
            </div>
            <p className="font-bold text-base text-foreground">All caught up!</p>
            <p className="text-sm mt-1 text-muted-foreground font-medium">
              {activeTab === "pending"
                ? "No pending homework submissions right now."
                : "No homework assignments found for this filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {visibleHomeworks.map((hw: any) => {
            const sub = submissionMap[hw.id];
            const isResubmit = sub?.status === "RESUBMIT";
            const isOfflineChecked = Boolean(
              selectedStudentId && Array.isArray(hw.offlineCheckedIds) && hw.offlineCheckedIds.includes(selectedStudentId)
            );
            const subjectName = subjectMap[hw.subjectId] || hw.subject || "";
            const dueMs = hw.dueDate?.toMillis
              ? hw.dueDate.toMillis()
              : hw.dueDate
                ? new Date(hw.dueDate).getTime()
                : null;
            const daysLeft = dueMs ? Math.ceil((dueMs - Date.now()) / 86400000) : null;
            const isOverdue = daysLeft !== null && daysLeft < 0;
            const allowSub = hw.allowSubmission ?? true;

            return (
              <Card
                key={hw.id}
                className="rounded-2xl border-border bg-card shadow-xs hover:border-[#ABC270]/60 transition-all overflow-hidden flex flex-col justify-between"
              >
                <CardHeader className="p-5 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      {subjectName && (
                        <CardDescription className="text-xs font-bold uppercase tracking-wider text-primary">
                          {subjectName}
                        </CardDescription>
                      )}
                      <CardTitle className="text-base font-bold text-foreground leading-snug line-clamp-2">
                        {hw.title}
                      </CardTitle>
                    </div>

                    {/* Submission / Due Badge */}
                    {isResubmit ? (
                      <Badge className="shrink-0 text-xs font-semibold border-0 bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                        Resubmit Needed
                      </Badge>
                    ) : sub ? (
                      <Badge
                        className={`shrink-0 text-xs font-semibold border-0 ${
                          sub.reviewed
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-[#ABC270]/25 text-[#3F5317] dark:text-[#ABC270]"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        {sub.reviewed ? "Reviewed" : "Submitted"}
                      </Badge>
                    ) : isOfflineChecked ? (
                      <Badge className="shrink-0 text-xs font-semibold border-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                        Checked in Class
                      </Badge>
                    ) : hw.status === "CLOSED" ? (
                      <Badge variant="secondary" className="shrink-0 text-xs font-semibold">
                        Closed
                      </Badge>
                    ) : !allowSub ? (
                      <Badge variant="outline" className="shrink-0 text-xs font-semibold">
                        Notice / Task
                      </Badge>
                    ) : daysLeft !== null ? (
                      <Badge
                        variant="outline"
                        className={`shrink-0 text-xs font-semibold border-0 ${
                          isOverdue
                            ? "bg-[#FDA769]/20 text-[#C2410C] dark:text-[#FDA769]"
                            : daysLeft <= 1
                              ? "bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868]"
                              : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Clock className="h-3 w-3 mr-1" />
                        {isOverdue
                          ? "Overdue"
                          : daysLeft === 0
                            ? "Due today"
                            : daysLeft === 1
                              ? "Due tomorrow"
                              : `${daysLeft}d left`}
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="p-5 pt-0">
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-border/60">
                    <div className="text-xs text-muted-foreground font-medium">
                      {dueMs ? `Due: ${formatDate(dueMs)}` : ""}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="gap-1.5 ml-auto rounded-xl border-border font-semibold text-xs h-9 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]"
                    >
                      <Link href={`/parent/homework/${hw.id}?studentId=${selectedStudentId}`}>
                        <Eye className="h-3.5 w-3.5" />
                        {sub
                          ? !sub.reviewed && hw.status === "PUBLISHED" && allowSub
                            ? "View / Edit"
                            : "View Submission"
                          : allowSub && hw.status === "PUBLISHED"
                            ? "View / Submit"
                            : "View Details"}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
