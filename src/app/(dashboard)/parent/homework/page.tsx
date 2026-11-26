"use client";

import { useEffect, useState } from "react";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { studentService } from "@/features/students/services/studentService";
import { ParentStudentSwitcher } from "@/components/shared/ParentStudentSwitcher";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, BookOpen, Loader2, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { Student, Homework } from "@/types/schema";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";

export default function ParentHomeworkPage() {
  const { userData, currentAcademicYear } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [homeworks, setHomeworks] = useState<Homework[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userData?.madrassaId && userData?.role === "PARENT") {
      const parentIdentifier = (userData as any).domainId || (userData as any).uid || userData.id;
      studentService.getStudentsByParent(userData.madrassaId, parentIdentifier).then(myStudents => {
        setStudents(myStudents as Student[]);
        if (myStudents.length > 0) {
          setSelectedStudentId(myStudents[0]?.studentId || "");
        } else {
          setLoading(false);
        }
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData]);

  useEffect(() => {
    if (selectedStudentId && userData?.madrassaId && currentAcademicYear?.id) {
      setLoading(true);
      const student = students.find(s => s.studentId === selectedStudentId || s.id === selectedStudentId);
      if (student) {
        homeworkService.getHomeworks(
          userData.madrassaId,
          currentAcademicYear.id,
          { classId: student.classId, status: "PUBLISHED" }
        ).then(res => {
          setHomeworks(res.homeworks as unknown as Homework[]);
          setLoading(false);
        }).catch(err => {
          console.error(err);
          setLoading(false);
        });
      } else {
        setLoading(false);
      }
    }
  }, [selectedStudentId, students, userData, currentAcademicYear]);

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
      ) : homeworks.length === 0 ? (
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="py-12 text-center text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-[#ABC270]/20 flex items-center justify-center text-[#ABC270] mx-auto mb-3">
              <CheckCircle2 className="h-6 w-6 text-[#ABC270]" />
            </div>
            <p className="font-bold text-base text-foreground">All caught up!</p>
            <p className="text-sm mt-1 text-muted-foreground font-medium">No pending homework assignments found for this class.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {homeworks.map((hw: any) => {
            const dueMs = hw.dueDate?.toMillis ? hw.dueDate.toMillis() : hw.dueDate ? new Date(hw.dueDate).getTime() : null;
            const daysLeft = dueMs ? Math.ceil((dueMs - Date.now()) / 86400000) : null;
            const isOverdue = daysLeft !== null && daysLeft < 0;

            return (
              <Card key={hw.id} className="rounded-2xl border-border bg-card shadow-xs hover:border-[#ABC270]/60 transition-all overflow-hidden flex flex-col justify-between">
                <CardHeader className="p-5 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base font-bold text-foreground leading-snug line-clamp-2">{hw.title}</CardTitle>
                    {daysLeft !== null && (
                      <Badge
                        variant="outline"
                        className={`shrink-0 text-xs font-semibold border-0 ${
                          isOverdue
                            ? "bg-[#FDA769]/20 text-[#FDA769]"
                            : daysLeft <= 1
                            ? "bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868]"
                            : "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]"
                        }`}
                      >
                        {isOverdue ? "Overdue" : daysLeft === 0 ? "Due today" : daysLeft === 1 ? "Due tomorrow" : `${daysLeft}d left`}
                      </Badge>
                    )}
                  </div>
                  {hw.subject && (
                    <CardDescription className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{hw.subject}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="p-5 pt-0">
                  <div className="flex items-center justify-between pt-3 border-t border-border/60">
                    {dueMs ? (
                      <p className="text-xs text-muted-foreground font-medium">
                        Due: {format(new Date(dueMs), "dd MMM yyyy")}
                      </p>
                    ) : <span />}
                    <Button variant="outline" size="sm" asChild className="gap-1.5 ml-auto rounded-xl border-border font-semibold text-xs h-9 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]">
                      <Link href={`/parent/homework/${hw.id}?studentId=${selectedStudentId}`}>
                        <Eye className="h-3.5 w-3.5" />
                        View / Submit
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
