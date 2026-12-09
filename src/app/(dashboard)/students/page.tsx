"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentTable } from "@/features/students/components/StudentTable";
import { StudentFilters } from "@/features/students/components/StudentFilters";
import { studentService } from "@/features/students/services/studentService";
import { Student } from "@/features/students/types";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";

import { classService } from "@/features/academic/services/classService";
import { Class } from "@/types/schema";
import { toast } from "sonner";
import { PageSkeleton } from "@/components/shared/PageSkeleton";

export default function StudentsPage() {
  const { userData } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<Record<string, string>>({});
  
  // Note: For a robust implementation, startAfter cursor and fetching more logic goes here.

  const fetchStudents = useCallback(async (currentFilters: Record<string, string>) => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const [studentResult, classesResult] = await Promise.all([
        studentService.searchStudents(userData.madrassaId, currentFilters),
        classService.getClasses(userData.madrassaId)
      ]);
      setStudents(studentResult.students);
      setClasses(classesResult.classes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId]);

  useEffect(() => {
    fetchStudents(filters);
  }, [fetchStudents, filters]);

  const handleDelete = async (studentId: string) => {
    const uid = userData?.id || userData?.uid || "SYSTEM";
    if (!userData?.madrassaId) return;
    
    if (confirm("Are you sure you want to delete this student?")) {
      try {
        await studentService.softDeleteStudent(studentId, uid);
        toast.success("Student deleted successfully");
        fetchStudents(filters); // Refresh
      } catch (error: any) {
        toast.error("Failed to delete student");
      }
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER"]}>
      <div className="space-y-5 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Students</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Manage, search, and view student profiles.</p>
          </div>
          {(userData?.role === 'MANAGEMENT' || userData?.role === 'PRINCIPAL') && (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <Button asChild variant="outline" className="rounded-xl h-10 px-4 font-semibold border-border">
                <Link href="/students/import">
                  <Upload className="mr-2 h-4 w-4" />
                  Quick Add / Import
                </Link>
              </Button>
              <Button asChild className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs h-10 px-5">
                <Link href="/students/new">
                  <Plus className="mr-2 h-4 w-4 stroke-[2.5]" />
                  New Admission
                </Link>
              </Button>
            </div>
          )}
        </div>

        <StudentFilters onSearch={setFilters} classes={classes} />
        
        {loading ? (
          <div className="rounded-xl border border-border bg-card p-4">
            <PageSkeleton variant="list" />
          </div>
        ) : (
          <StudentTable data={students} classes={classes} onDelete={handleDelete} />
        )}
      </div>
    </RoleGuard>
  );
}
