"use client";

import { useEffect, useState } from "react";
import { studyMaterialService } from "@/features/academic/services/studyMaterialService";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/components/ui/button";
import { Plus, Sparkles, Loader2 } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";

export default function StudyMaterialListPage() {
  const { userData, currentAcademicYear } = useAuthStore();
  const [materials, setMaterials] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const academicYearId = currentAcademicYear?.id || (userData as any)?.madrassa?.currentAcademicYear;
    if (userData?.madrassaId && academicYearId) {
      studyMaterialService.getMaterials(
        userData.madrassaId, 
        academicYearId
      ).then(res => {
        setMaterials(res.materials);
        setLoading(false);
      }).catch(() => {
        setLoading(false);
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData, currentAcademicYear?.id]);

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => <div className="font-medium">{row.original.title}</div>
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }: any) => (
        <Badge variant={row.original.status === "ACTIVE" ? "success" : "default" as any}>
          {row.original.status}
        </Badge>
      )
    },
    {
      header: "Files",
      accessorKey: "files",
      cell: ({ row }: any) => row.original.attachments?.length || 0
    },
    {
      header: "Created At",
      accessorKey: "createdAt",
      cell: ({ row }: any) => row.original.createdAt ? new Date(row.original.createdAt.seconds * 1000).toLocaleDateString() : "-"
    }
  ];

  if (loading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Loading study materials...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2 text-foreground">
            <Sparkles className="h-6 w-6 text-[#5A7224] dark:text-[#ABC270]" />
            Study Materials
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Upload notes, learning resources, and study files for your students.
          </p>
        </div>
        <Button asChild className="self-start sm:self-auto font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] rounded-xl shadow-xs min-h-[42px] px-4">
          <Link href="/study-materials/new">
            <Plus className="mr-2 h-4 w-4" /> Upload Material
          </Link>
        </Button>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
        <DataTable
          columns={columns}
          data={materials}
          searchKey="title"
          onDelete={async (id: string) => {
            const userId = userData?.id || userData?.uid;
            if (userId) {
              await studyMaterialService.updateStatus(id, "ARCHIVED", userId);
              setMaterials(prev => prev.filter(h => h.id !== id));
            }
          }}
        />
      </div>
    </div>
  );
}
