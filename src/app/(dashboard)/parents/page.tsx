"use client";

import { useState, useEffect, useCallback } from "react";
import { ParentTable } from "@/features/students/components/ParentTable";
import { parentService } from "@/features/students/services/parentService";
import { studentService } from "@/features/students/services/studentService";
import { Parent, Student } from "@/features/students/types";
import { useAuthStore } from "@/stores/authStore";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Input } from "@/components/ui/input";
import { Search, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function ParentsPage() {
  const { userData } = useAuthStore();
  const [parents, setParents] = useState<Parent[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  const fetchParents = useCallback(async (search: string) => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const result = await parentService.searchParents(userData.madrassaId, { search });
      setParents(result.parents);
      
      const allStudentIds = new Set<string>();
      result.parents.forEach(p => {
        p.studentIds?.forEach(id => allStudentIds.add(id));
      });
      
      if (allStudentIds.size > 0) {
        const studentsData = await studentService.getStudentsByIds(userData.madrassaId, Array.from(allStudentIds));
        setStudents(studentsData);
      } else {
        setStudents([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [userData?.madrassaId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchParents(searchTerm);
    }, 500);
    return () => clearTimeout(timer);
  }, [fetchParents, searchTerm]);

  const handleDelete = async (parentId: string) => {
    const userId = userData?.id || userData?.uid;
    if (!userId || !userData?.madrassaId) return;
    
    if (confirm("Are you sure you want to delete this parent?")) {
      try {
        await parentService.softDeleteParent(parentId, userId);
        toast.success("Parent deleted successfully");
        fetchParents(searchTerm); // Refresh
      } catch (error: any) {
        toast.error("Failed to delete parent");
      }
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">Parents & Guardians</h1>
            <p className="text-sm text-muted-foreground mt-0.5 font-medium">Manage parent profiles and linked students.</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or mobile..."
              className="pl-10 h-10 rounded-xl border-border bg-card text-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Loading parents...</p>
          </div>
        ) : (
          <ParentTable data={parents} students={students} onDelete={handleDelete} />
        )}
      </div>
    </RoleGuard>
  );
}
