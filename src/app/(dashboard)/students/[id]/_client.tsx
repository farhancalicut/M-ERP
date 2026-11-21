"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Edit, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentProfile } from "@/features/students/components/StudentProfile";
import { studentService } from "@/features/students/services/studentService";
import { parentService } from "@/features/students/services/parentService";
import { Student, Parent } from "@/features/students/types";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { classService } from "@/features/academic/services/classService";
import { StudentAcademicRecords } from "@/features/students/components/StudentAcademicRecords";
import { useAuthStore } from "@/stores/authStore";

export default function StudentDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const { userData, currentAcademicYear } = useAuthStore();
  const [student, setStudent] = useState<Student | null>(null);
  const [parent, setParent] = useState<Parent | null>(null);
  const [className, setClassName] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof id === "string") {
      studentService.getStudent(id).then(async (data) => {
        setStudent(data);
        if (data) {
          if (data.classId) {
            const cls = await classService.getClass(data.classId);
            if (cls) setClassName(cls.name);
          }
          if (data.parentId) {
            const p = await parentService.getParent(data.parentId);
            setParent(p);
          }
        }
        setLoading(false);
      });
    }
  }, [id]);

  const canEdit = userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT"]}>
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild className="rounded-xl">
              <Link href="/students">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
              </Link>
            </Button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Student Details</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">{student ? student.name : "Profile overview"}</p>
            </div>
          </div>
          {student && canEdit && (
            <Button variant="outline" size="sm" asChild className="rounded-xl self-start sm:self-auto gap-1.5">
              <Link href={`/students/${student.studentId}/edit`}>
                <Edit className="h-4 w-4" />
                <span>Edit Student</span>
              </Link>
            </Button>
          )}
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-center bg-card border rounded-xl">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading student details...</p>
          </div>
        ) : student ? (
          <>
            <StudentProfile student={student} className={className} parent={parent} />
            {userData?.madrassaId && (
              <StudentAcademicRecords 
                studentId={student.studentId}
                madrassaId={userData.madrassaId}
                academicYearId={currentAcademicYear?.id || ""}
                currentClassId={student.classId}
              />
            )}
          </>
        ) : (
          <div className="py-16 text-center text-muted-foreground bg-card border border-dashed rounded-xl">
            Student not found.
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
