"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Users, Loader2, BookOpen, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Exam, Class } from "@/types/schema";
import { examService } from "@/features/exams/services/examService";
import { resultService } from "@/features/exams/services/resultService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";

export default function ResultsClassSelectorPage({ params }: { params: { examId: string } }) {
  const router = useRouter();
  const { userData } = useAuthStore();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (!userData?.madrassaId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const examDoc = await examService.getExam(params.examId);
        if (!examDoc || examDoc.madrassaId !== userData.madrassaId) {
          toast.error("Exam not found");
          router.push("/results");
          return;
        }

        const cls = await examService.getExamClasses(userData.madrassaId, examDoc);
        let filteredClasses = cls;
        if (userData.role === "TEACHER") {
          const assigned = userData.assignedClassIds || [];
          filteredClasses = cls.filter(c => assigned.includes(c.id as string));
        }

        setExam(examDoc);
        setClasses(filteredClasses);
      } catch (error: unknown) {
        toast.error("Failed to load exam classes");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, params.examId, userData?.role]);

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Loading classes...</p>
      </div>
    );
  }

  const handlePublishAll = async () => {
    if (!confirm("Are you sure you want to publish results for ALL classes? Parents will be able to see them immediately.\n\nNote: Only classes with previously generated results will be published.")) return;
    
    const uid = userData?.uid || (userData as any)?.id || "SYSTEM";
    setPublishing(true);
    let successCount = 0;
    let failCount = 0;
    
    for (const cls of classes) {
      try {
        await resultService.publishResults(exam!.id!, cls.id!, uid);
        successCount++;
      } catch (err: any) {
        if (err?.message?.includes("Generate results first")) {
          // Skip classes where results haven't been generated yet
        } else {
          failCount++;
        }
      }
    }
    
    setPublishing(false);
    if (successCount > 0) {
      toast.success(`Successfully published results for ${successCount} classes.`);
    }
    if (failCount > 0) {
      toast.error(`Failed to publish results for ${failCount} classes.`);
    }
    if (successCount === 0 && failCount === 0) {
      toast.info("No generated results found to publish. Please generate results first.");
    }
  };

  if (!exam) return null;

  const isPrincipal = userData?.role === "PRINCIPAL" || userData?.role === "MANAGEMENT" || userData?.role === "SUPER_ADMIN";

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/results">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Select Class</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{exam.name} — Results and Report Cards</p>
          </div>
        </div>
        {classes.length > 0 && isPrincipal && (
          <Button onClick={handlePublishAll} disabled={publishing} className="rounded-xl self-start sm:self-auto gap-2">
            {publishing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {publishing ? "Publishing..." : "Publish All Results"}
          </Button>
        )}
      </div>

      {classes.length === 0 ? (
        <div className="bg-card text-card-foreground rounded-xl border border-dashed p-12 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
          <h2 className="text-base font-semibold text-foreground">No Classes Available</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            No applicable classes found for this exam or you do not have permission to view them.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {classes.map(cls => (
            <Card key={cls.id} className="hover:border-primary/50 transition-colors rounded-xl flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center justify-between">
                  <span>{cls.name}</span>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1">
                <div className="text-xs text-muted-foreground">
                  Capacity: {cls.capacity || "-"} | Current: {cls.currentStrength || "-"}
                </div>
              </CardContent>
              <CardFooter className="pt-3 border-t">
                <Link href={`/results/${exam.id}/${cls.id}`} className="w-full">
                  <Button className="w-full rounded-xl" variant="outline">
                    View Results
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
