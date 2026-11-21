"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Users, Loader2, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Exam, Class } from "@/types/schema";
import { examService } from "@/features/exams/services/examService";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";

export default function MarksClassSelectorPage({ params }: { params: { examId: string } }) {
  const router = useRouter();
  const { userData } = useAuthStore();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData?.madrassaId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const examDoc = await examService.getExam(params.examId);
        if (!examDoc || examDoc.madrassaId !== userData.madrassaId) {
          toast.error("Exam not found");
          router.push("/marks");
          return;
        }

        const cls = await examService.getExamClasses(userData.madrassaId, examDoc);
        
        let filteredClasses = cls;
        if (userData?.role === "TEACHER" && userData.assignedClassIds) {
          filteredClasses = cls.filter(c => userData.assignedClassIds!.includes(c.id as string));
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

  if (!exam) return null;

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" asChild className="rounded-xl">
          <Link href="/marks">
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
          </Link>
        </Button>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Select Class</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">{exam.name} — Select a class to enter marks</p>
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="bg-card text-card-foreground rounded-xl border border-dashed p-12 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
          <h2 className="text-base font-semibold text-foreground">No Classes Available</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            No applicable classes found for this exam or you do not have permission to grade these classes.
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
                <Link href={`/marks/${exam.id}/${cls.id}`} className="w-full">
                  <Button className="w-full rounded-xl" variant="outline">
                    Enter Marks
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
