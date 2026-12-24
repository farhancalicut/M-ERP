"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentEditForm } from "@/features/students/components/StudentEditForm";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { Student } from "@/features/students/types";
import { Class } from "@/types/schema";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { useAuthStore } from "@/stores/authStore";
import { StudentEditData } from "@/features/students/schemas/studentSchema";
import { isValidRollNumber } from "@/features/students/utils/rollNumberUtils";
import { Timestamp } from "firebase/firestore";
import { toast } from "sonner";

export default function EditStudentPage() {
  const { id } = useParams();
  const router = useRouter();
  const { userData } = useAuthStore();
  
  const [student, setStudent] = useState<Student | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (typeof id === "string" && userData?.madrassaId) {
      Promise.all([
        studentService.getStudent(id),
        classService.getClasses(userData.madrassaId)
      ]).then(([studentData, classData]) => {
        setStudent(studentData);
        setClasses(classData.classes);
        setLoading(false);
      });
    }
  }, [id, userData?.madrassaId]);

  const handleSubmit = async (data: StudentEditData) => {
    if (!student || typeof id !== "string") return;
    
    setIsSubmitting(true);
    setError(undefined);
    try {
      if (userData?.madrassaId && isValidRollNumber(data.rollNumber)) {
        const conflict = await studentService.findRollNumberConflict(
          userData.madrassaId,
          data.classId,
          data.rollNumber,
          id
        );
        if (conflict) {
          setError(`Roll Number #${data.rollNumber} is already assigned to ${conflict.name} in this class.`);
          setIsSubmitting(false);
          return;
        }
      }

      await studentService.updateStudent(id, {
        name: data.name,
        nameSearch: data.name.toLowerCase(),
        gender: data.gender,
        dob: Timestamp.fromDate(data.dob),
        admissionDate: Timestamp.fromDate(data.admissionDate),
        bloodGroup: data.bloodGroup || "",
        classId: data.classId,
        rollNumber: data.rollNumber ?? null,
        address: data.address,
        photoUrl: data.photoUrl || "",
        medicalNotes: data.medicalNotes || "",
        identityMark: data.identityMark || "",
        majorAchievements: data.majorAchievements || "",
        guardianRelation: data.guardianRelation,
      });
      
      toast.success("Student updated successfully");
      router.push(`/students/${id}`);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Failed to update student.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href={`/students/${id}`}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Edit Student</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Update student personal and academic details.</p>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-center bg-card border rounded-xl">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading student data...</p>
          </div>
        ) : student ? (
          <div className="bg-card border rounded-xl p-4 sm:p-6 shadow-xs">
            <StudentEditForm 
              initialData={student} 
              classes={classes} 
              onSubmit={handleSubmit}
              isSubmitting={isSubmitting}
              error={error}
              onCancel={() => router.push(`/students/${id}`)}
            />
          </div>
        ) : (
          <div className="py-16 text-center text-muted-foreground bg-card border border-dashed rounded-xl">
            Student not found.
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
