"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExamForm, ExamFormValues } from "@/features/exams/components/ExamForm";
import { examService } from "@/features/exams/services/examService";
import { classService } from "@/features/academic/services/classService";
import { useAuthStore } from "@/stores/authStore";
import { Class, Exam, ExamSubject } from "@/types/schema";
import { toast } from "sonner";
import { parseISO } from "date-fns";
import { Timestamp } from "firebase/firestore";
import { subjectService } from "@/features/academic/services/subjectService";

export default function EditExamPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { userData } = useAuthStore();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!userData?.madrassaId) return;

    const loadFormData = async () => {
      try {
        setLoading(true);
        const examDoc = await examService.getExam(params.id);
        if (!examDoc || examDoc.madrassaId !== userData.madrassaId) {
          toast.error("Exam not found");
          router.push("/exams");
          return;
        }

        const clsRes = await classService.getClasses(userData.madrassaId, "ALL", undefined, 100);
        
        setExam(examDoc);
        setClasses(clsRes.classes);
      } catch (error: unknown) {
        toast.error("Failed to load exam data");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    loadFormData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, params.id]);

  const handleSubmit = async (data: ExamFormValues) => {
    if (!userData?.madrassaId || !exam) return;
    try {
      setIsSubmitting(true);

      // Auto-populate classSubjects based on Master Subjects
      const { subjects: masterSubjects } = await subjectService.getSubjects(userData.madrassaId, "ACTIVE", undefined, 200);
      const classSubjects: Record<string, ExamSubject[]> = {};
      
      data.classIds.forEach(classId => {
        const applicable = masterSubjects.filter(sub => sub.classIds.includes(classId));
        classSubjects[classId] = applicable.map(sub => ({
          subjectName: sub.name,
          totalMarks: sub.defaultTotalMarks || 100,
          passMarks: sub.defaultPassMarks || 40
        }));
      });

      const examData: Partial<Exam> = {
        name: data.name,
        examType: data.examType as any,
        startDate: Timestamp.fromDate(parseISO(data.startDate)),
        endDate: Timestamp.fromDate(parseISO(data.endDate)),
        status: data.status,
        classIds: data.classIds,
        includeCE: data.includeCE,
        maxCEMarks: data.maxCEMarks,
        classSubjects
      };

      const uid = userData.uid || (userData as any).id || "SYSTEM";
      await examService.updateExam(exam.id as string, examData, uid);
      toast.success("Exam updated successfully");
      router.push("/exams");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to update exam");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isReadonly = exam?.status === "ARCHIVED" || userData?.role === "TEACHER";
  const canRestore = exam?.status === "ARCHIVED" && (userData?.role === "PRINCIPAL" || userData?.role === "MANAGEMENT");

  const handleRestore = async () => {
    if (!exam?.id || !userData?.madrassaId) return;
    if (!confirm("Restore this exam to Active so it can be edited and used again?")) return;
    try {
      setIsSubmitting(true);
      const uid = userData.uid || (userData as { id?: string }).id || "SYSTEM";
      await examService.updateExam(exam.id, { status: "ACTIVE" }, uid);
      setExam({ ...exam, status: "ACTIVE" });
      toast.success("Exam restored to Active");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to restore exam");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/exams">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {isReadonly ? "View Exam" : "Edit Exam"}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {isReadonly ? "Examination details (Read Only)" : "Modify examination details, dates, and subjects"}
            </p>
          </div>
        </div>
        {canRestore && (
          <Button
            type="button"
            variant="outline"
            onClick={handleRestore}
            disabled={isSubmitting}
            className="rounded-xl self-start sm:self-auto"
          >
            <RotateCcw className="h-4 w-4 mr-1.5" />
            {isSubmitting ? "Restoring..." : "Restore Exam"}
          </Button>
        )}
      </div>

      <div className="bg-card text-card-foreground rounded-xl border shadow-xs p-4 sm:p-6">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-center">
            <Loader2 className="h-7 w-7 animate-spin text-primary mb-2" />
            <p className="text-sm text-muted-foreground">Loading exam details...</p>
          </div>
        ) : exam ? (
          <ExamForm 
            initialData={exam}
            classes={classes} 
            onSubmit={handleSubmit} 
            isSubmitting={isSubmitting} 
            disabled={isReadonly}
          />
        ) : (
          <div className="py-16 text-center text-muted-foreground text-sm">
            Exam not found.
          </div>
        )}
      </div>
    </div>
  );
}
