"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, AlertCircle } from "lucide-react";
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

export default function NewExamPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { userData, currentAcademicYear } = useAuthStore();
  const yearId = searchParams.get("yearId") || currentAcademicYear?.id;
  
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!userData?.madrassaId || !yearId) {
      setLoading(false);
      return;
    }

    const loadFormData = async () => {
      try {
        setLoading(true);
        const clsRes = await classService.getClasses(userData.madrassaId, "ALL", undefined, 100);
        setClasses(clsRes.classes);
      } catch (error: unknown) {
        toast.error("Failed to load classes");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    loadFormData();
  }, [userData?.madrassaId, yearId]);

  const handleSubmit = async (data: ExamFormValues) => {
    if (!userData?.madrassaId || !yearId) return;
    try {
      setIsSubmitting(true);

      // Auto-populate classSubjects based on Master Subjects
      const { subjects: masterSubjects } = await subjectService.getSubjects(userData.madrassaId, "ACTIVE", undefined, 100);
      const classSubjects: Record<string, ExamSubject[]> = {};
      
      data.classIds.forEach(classId => {
        const applicable = masterSubjects.filter(sub => sub.classIds.includes(classId));
        classSubjects[classId] = applicable.map(sub => ({
          subjectName: sub.name,
          totalMarks: sub.defaultTotalMarks || 100,
          passMarks: sub.defaultPassMarks || 40
        }));
      });

      const examData: Omit<Exam, "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy"> = {
        madrassaId: userData.madrassaId,
        academicYearId: yearId,
        name: data.name,
        examType: data.examType as any,
        startDate: Timestamp.fromDate(parseISO(data.startDate)),
        endDate: Timestamp.fromDate(parseISO(data.endDate)),
        status: data.status,
        classIds: data.classIds,
        includeCE: data.includeCE,
        maxCEMarks: data.maxCEMarks,
        subjects: [], // Legacy array kept empty
        classSubjects
      };

      const uid = userData.uid || (userData as any).id || "SYSTEM";
      await examService.createExam(examData, uid);
      toast.success("Exam created successfully");
      router.push("/exams");
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : "Failed to create exam");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!yearId) {
    return (
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/exams">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back to Exams
            </Link>
          </Button>
        </div>
        <div className="p-8 text-center bg-card border rounded-xl shadow-xs">
          <AlertCircle className="h-10 w-10 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-semibold">No Academic Year Selected</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            Please select an active academic year on the exams dashboard before creating an examination.
          </p>
          <Button asChild className="mt-4 rounded-xl">
            <Link href="/exams">Go to Exams</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" asChild className="rounded-xl">
          <Link href="/exams">
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
          </Link>
        </Button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Create New Exam</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Define examination details and configure subjects</p>
        </div>
      </div>

      {/* Exam form container */}
      <div className="bg-card text-card-foreground rounded-xl border shadow-xs p-4 sm:p-6">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-center">
            <Loader2 className="h-7 w-7 animate-spin text-primary mb-2" />
            <p className="text-sm text-muted-foreground">Loading form data...</p>
          </div>
        ) : (
          <ExamForm 
            classes={classes} 
            onSubmit={handleSubmit} 
            isSubmitting={isSubmitting} 
          />
        )}
      </div>
    </div>
  );
}
