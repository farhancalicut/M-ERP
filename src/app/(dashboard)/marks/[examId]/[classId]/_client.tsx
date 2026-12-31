"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Exam, Class, Mark } from "@/types/schema";
import { Student } from "@/features/students/types";
import { examService } from "@/features/exams/services/examService";
import { classService } from "@/features/academic/services/classService";
import { marksService } from "@/features/exams/services/marksService";
import { studentService } from "@/features/students/services/studentService";
import { sortStudentsByRoll } from "@/features/students/utils/rollNumberUtils";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { MarksEntryForm } from "@/features/exams/components/MarksEntryForm";

export default function MarksEntryPage({ params }: { params: { examId: string; classId: string } }) {
  const router = useRouter();
  const { userData } = useAuthStore();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [cls, setCls] = useState<Class | null>(null);
  const [markDoc, setMarkDoc] = useState<Mark | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!userData?.madrassaId) return;

    try {
      setLoading(true);
      
      // Load Exam
      const examDoc = await examService.getExam(params.examId);
      if (!examDoc || examDoc.madrassaId !== userData.madrassaId) {
        toast.error("Exam not found");
        router.push("/marks");
        return;
      }
      
      // Load Class
      const classDoc = await classService.getClass(params.classId);
      if (!classDoc || classDoc.madrassaId !== userData.madrassaId) {
        toast.error("Class not found");
        router.push(`/marks/${params.examId}`);
        return;
      }

      // Teacher Access Check
      if (userData.role === "TEACHER") {
        if (!userData.assignedClassIds?.includes(params.classId)) {
          toast.error("You are not assigned to this class.");
          router.push(`/marks/${params.examId}`);
          return;
        }
      }

      // Resolve class subjects (uses exam snapshot first, falls back to active Master Subjects)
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

      // Load class students once (shared for mark initialization and display)
      const studentRes = await studentService.searchStudents(userData.madrassaId, { classId: params.classId }, 500);
      const activeClassStudents = studentRes.students.filter(s => s.status === "ACTIVE");

      // Initialize or load Mark Document (Management is read-only on marks in Firestore rules)
      const uid = userData.uid || (userData as any).id || "SYSTEM";
      let initializedMarkDoc: Mark;
      if (userData.role === "MANAGEMENT") {
        const existingMarks = await marksService.getMarks(params.examId, params.classId);
        initializedMarkDoc = existingMarks
          ? marksService.syncUnlockedStudentsInMemory(existingMarks, resolvedExam, params.classId, activeClassStudents, uid)
          : marksService.buildReadonlyMarksSnapshot(resolvedExam, params.classId, activeClassStudents);
      } else {
        initializedMarkDoc = await marksService.initializeMarksDocument(resolvedExam, params.classId, uid, activeClassStudents);
      }

      // Include eligible students in the marks document (respects optional exam.selectedStudentIds per class), sorted by Roll No
      const restrictedIds = resolvedExam.selectedStudentIds?.[params.classId];
      const hasRestriction = Array.isArray(restrictedIds) && restrictedIds.length > 0;
      const snapStudents = sortStudentsByRoll(
        studentRes.students.filter((s) => {
          if (hasRestriction) return restrictedIds.includes(s.studentId);
          return initializedMarkDoc.studentIds.includes(s.studentId);
        })
      );

      setExam(resolvedExam);
      setCls(classDoc);
      setMarkDoc(initializedMarkDoc);
      setStudents(snapStudents);

    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to load marks entry sheet.");
    } finally {
      setLoading(false);
    }
  }, [userData, params.examId, params.classId, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading marks entry sheet...</p>
      </div>
    );
  }

  if (!exam || !cls || !markDoc) return null;

  const currentUid = userData?.uid || (userData as any)?.id || "SYSTEM";

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl shrink-0">
            <Link href={`/marks/${exam.id}`}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight truncate">
              Marks Entry — {cls.name}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground truncate">
              {exam.name} · {students.length} {students.length === 1 ? "Student" : "Students"}
              {Array.isArray(exam.selectedStudentIds?.[params.classId]) &&
                (exam.selectedStudentIds?.[params.classId]?.length || 0) > 0 &&
                " (Selected group)"}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-card text-card-foreground rounded-2xl border shadow-xs p-3 sm:p-6">
        <MarksEntryForm 
          exam={exam}
          markDoc={markDoc}
          classId={cls.id as string}
          students={students}
          assignedSubjects={userData?.assignedSubjects}
          userRole={userData?.role || ""}
          uid={currentUid}
          onRefresh={loadData}
        />
      </div>
    </div>
  );
}
