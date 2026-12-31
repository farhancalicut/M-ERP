"use client";

import React, { useEffect, useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { classService } from "@/features/academic/services/classService";
import { examService } from "@/features/exams/services/examService";
import { resultService } from "@/features/exams/services/resultService";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { promotionService } from "@/features/promotion/services/promotionService";
import { AcademicYear, Class, Exam, Promotion } from "@/types/schema";
import { toast } from "sonner";
import { format } from "date-fns";
import { ArchiveRestore, CheckCircle2, RotateCcw, Loader2 } from "lucide-react";

const PROMOTION_EXAM_TYPES = new Set<Exam["examType"]>([
  "Final",
  "Public Exam",
  "Supplementary",
]);

const formSchema = z.object({
  academicYearId: z.string().min(1, "Academic Year is required"),
  classId: z.string().min(1, "Class is required"),
  examId: z.string().min(1, "Select a completed exam for this class"),
  secondaryExamId: z.string().optional(),
});

export default function PromotionSelectionPage() {
  const router = useRouter();
  const { userData, currentAcademicYear } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [resultStatusMap, setResultStatusMap] = useState<Record<string, "PUBLISHED" | "GENERATED" | "NONE">>({});
  const [loadingExams, setLoadingExams] = useState(false);

  const { control, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      academicYearId: currentAcademicYear?.id || "",
      classId: "",
      examId: "",
      secondaryExamId: "",
    }
  });

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [loadingPromotions, setLoadingPromotions] = useState(false);
  const [rollingBack, setRollingBack] = useState<string | null>(null);

  const loadPromotions = async () => {
    if (!madrassaId) return;
    setLoadingPromotions(true);
    try {
      const res = await promotionService.getPromotionHistory(madrassaId);
      setPromotions(res.promotions);
    } catch(e) { console.error(e); }
    setLoadingPromotions(false);
  };
  
  useEffect(() => { loadPromotions(); }, [madrassaId]);

  const handleRollback = async (id: string) => {
    if (!confirm("Are you sure you want to rollback this promotion? This action is irreversible.")) return;
    setRollingBack(id);
    try {
      await promotionService.validateRollbackAllowed(id);
      const userId = userData?.id || userData?.uid || "SYSTEM";
      await promotionService.rollbackPromotion(id, userId);
      toast.success("Promotion successfully rolled back");
      await loadPromotions();
    } catch (e: any) {
      toast.error(e.message || "Failed to rollback promotion");
    } finally {
      setRollingBack(null);
    }
  };

  useEffect(() => {
    if (currentAcademicYear?.id && !watch("academicYearId")) {
      setValue("academicYearId", currentAcademicYear.id);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAcademicYear?.id]);

  const selectedYear = watch("academicYearId");
  const selectedClass = watch("classId");

  useEffect(() => {
    if (!madrassaId) return;
    academicYearService.getAcademicYears(madrassaId, "ALL").then(res => setAcademicYears(res.years));
  }, [madrassaId]);

  useEffect(() => {
    if (!madrassaId || !selectedYear) return;
    classService.getClasses(madrassaId, "ACTIVE").then(res => setClasses(res.classes));
  }, [madrassaId, selectedYear]);

  const selectedExamId = watch("examId");

  useEffect(() => {
    if (!madrassaId || !selectedYear || !selectedClass) {
      setExams([]);
      setResultStatusMap({});
      setValue("examId", "");
      setValue("secondaryExamId", "");
      return;
    }

    let cancelled = false;
    setLoadingExams(true);

    // Load non-draft/non-archived exams for this class and check per-class results
    examService
      .getExams(madrassaId, selectedYear, undefined, undefined, 100)
      .then(async (res) => {
        const candidateExams = res.exams.filter(
          (e) =>
            e.classIds.includes(selectedClass) &&
            (e.status === "ACTIVE" || e.status === "COMPLETED")
        );

        const resultChecks = await Promise.all(
          candidateExams.map(async (ex) => {
            try {
              const r = await resultService.getResults(ex.id!, selectedClass);
              if (!r) return { id: ex.id!, status: "NONE" as const };
              return {
                id: ex.id!,
                status: r.published ? ("PUBLISHED" as const) : ("GENERATED" as const),
              };
            } catch {
              return { id: ex.id!, status: "NONE" as const };
            }
          })
        );

        if (cancelled) return;

        const statusMap: Record<string, "PUBLISHED" | "GENERATED" | "NONE"> = {};
        resultChecks.forEach((c) => {
          statusMap[c.id] = c.status;
        });

        // Show any exam that either has results for this class OR is marked COMPLETED
        const eligibleExams = candidateExams
          .filter((ex) => statusMap[ex.id!] !== "NONE" || ex.status === "COMPLETED")
          .sort((a, b) => {
            const aHasPublished = statusMap[a.id!] === "PUBLISHED" ? 0 : 1;
            const bHasPublished = statusMap[b.id!] === "PUBLISHED" ? 0 : 1;
            if (aHasPublished !== bHasPublished) return aHasPublished - bHasPublished;
            const aPref = PROMOTION_EXAM_TYPES.has(a.examType) ? 0 : 1;
            const bPref = PROMOTION_EXAM_TYPES.has(b.examType) ? 0 : 1;
            if (aPref !== bPref) return aPref - bPref;
            return (a.name || "").localeCompare(b.name || "");
          });

        setResultStatusMap(statusMap);
        setExams(eligibleExams);

        const defaultExam =
          eligibleExams.find(
            (e) => e.examType === "Public Exam" && statusMap[e.id!] !== "NONE"
          ) ||
          eligibleExams.find(
            (e) => e.examType === "Final" && statusMap[e.id!] !== "NONE"
          ) ||
          eligibleExams.find((e) => statusMap[e.id!] !== "NONE") ||
          eligibleExams[0];

        setValue("examId", defaultExam?.id || "");
        setValue("secondaryExamId", "");
      })
      .catch(() => {
        if (!cancelled) {
          setExams([]);
          setResultStatusMap({});
          setValue("examId", "");
          setValue("secondaryExamId", "");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingExams(false);
      });

    return () => {
      cancelled = true;
    };
  }, [madrassaId, selectedYear, selectedClass, setValue]);

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    const secondary =
      data.secondaryExamId && data.secondaryExamId !== "NONE" && data.secondaryExamId !== data.examId
        ? `&secondaryExamId=${data.secondaryExamId}`
        : "";
    router.push(`/promotion/${data.classId}?examId=${data.examId}&academicYearId=${data.academicYearId}${secondary}`);
  };

  return (
    <div className="max-w-4xl mx-auto pb-10">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Promotions & Alumni</h1>
        <p className="text-muted-foreground text-sm mt-1">Initiate end-of-year promotions or view past promotion history.</p>
      </div>

      <Tabs defaultValue="initiate">
        <TabsList className="mb-6">
          <TabsTrigger value="initiate">Initiate Promotion</TabsTrigger>
          <TabsTrigger value="history">Promotion History</TabsTrigger>
        </TabsList>

        <TabsContent value="initiate">
          <Card>
            <CardHeader>
              <CardTitle>Initiate Promotion</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-medium">Source Academic Year</label>
              <Controller
                control={control}
                name="academicYearId"
                render={({ field }) => (
                  <Select onValueChange={(val) => { field.onChange(val); setValue("classId", ""); setValue("examId", ""); }} value={field.value}>
                    <SelectTrigger><SelectValue placeholder="Select Academic Year" /></SelectTrigger>
                    <SelectContent>
                      {academicYears.map(ay => (
                        <SelectItem key={ay.id!} value={ay.id!}>{ay.name} ({ay.status})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Source Class</label>
              <Controller
                control={control}
                name="classId"
                render={({ field }) => (
                  <Select onValueChange={(val) => { field.onChange(val); setValue("examId", ""); }} value={field.value} disabled={!selectedYear}>
                    <SelectTrigger><SelectValue placeholder="Select Class" /></SelectTrigger>
                    <SelectContent>
                      {classes.map(c => (
                        <SelectItem key={c.id!} value={c.id!}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {selectedClass && (
              <div className="space-y-4 p-4 bg-muted/30 rounded-lg border">
                {loadingExams ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Checking published results for this class...
                  </div>
                ) : exams.length === 0 ? (
                  <div className="text-sm text-destructive">
                    No exams with generated/published results (or completed status) were found for this class in the selected academic year.
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Primary Exam</label>
                      <Controller
                        control={control}
                        name="examId"
                        render={({ field }) => (
                          <Select
                            onValueChange={(val) => {
                              field.onChange(val);
                              if (watch("secondaryExamId") === val) {
                                setValue("secondaryExamId", "");
                              }
                            }}
                            value={field.value}
                          >
                            <SelectTrigger><SelectValue placeholder="Select Primary Exam" /></SelectTrigger>
                            <SelectContent>
                              {exams.map((ex) => {
                                const resStatus = resultStatusMap[ex.id!];
                                const statusLabel =
                                  resStatus === "PUBLISHED"
                                    ? "Published"
                                    : resStatus === "GENERATED"
                                    ? "Generated"
                                    : "No Results Yet";
                                return (
                                  <SelectItem key={ex.id!} value={ex.id!}>
                                    {ex.name} ({ex.examType} · {statusLabel})
                                  </SelectItem>
                                );
                              })}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    {exams.length > 1 && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Secondary / Fallback Exam (Optional)</label>
                        <Controller
                          control={control}
                          name="secondaryExamId"
                          render={({ field }) => (
                            <Select
                              onValueChange={(val) => field.onChange(val === "NONE" ? "" : val)}
                              value={field.value || "NONE"}
                            >
                              <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="NONE">None (use primary exam only)</SelectItem>
                                {exams
                                  .filter((ex) => ex.id !== selectedExamId)
                                  .map((ex) => {
                                    const resStatus = resultStatusMap[ex.id!];
                                    const statusLabel =
                                      resStatus === "PUBLISHED"
                                        ? "Published"
                                        : resStatus === "GENERATED"
                                        ? "Generated"
                                        : "No Results Yet";
                                    return (
                                      <SelectItem key={ex.id!} value={ex.id!}>
                                        {ex.name} ({ex.examType} · {statusLabel})
                                      </SelectItem>
                                    );
                                  })}
                              </SelectContent>
                            </Select>
                          )}
                        />
                        <p className="text-xs text-muted-foreground">
                          For classes split across two exams (e.g., Public Exam + Internal Final Exam), students missing from the Primary Exam automatically use their Secondary Exam result.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="flex justify-end pt-4">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                View Candidates
              </Button>
            </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Recent Promotions</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingPromotions ? (
                <div className="py-12 flex flex-col items-center justify-center text-muted-foreground">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                  <span className="text-sm font-medium">Loading history...</span>
                </div>
              ) : promotions.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <ArchiveRestore className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>No promotion history found.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="min-w-[650px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Classes</TableHead>
                        <TableHead>Total Students</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {promotions.map(p => {
                        const fromCls = classes.find(c => c.id === p.fromClassId)?.name || "Unknown Class";
                        const toCls = p.toClassId ? classes.find(c => c.id === p.toClassId)?.name || "Unknown Class" : "None";
                        const dateStr = (p.processedAt as any)?.toDate ? format((p.processedAt as any).toDate(), "dd/MM/yyyy, hh:mm a") : "-";
                        
                        return (
                          <TableRow key={p.id}>
                            <TableCell className="text-sm">{dateStr}</TableCell>
                            <TableCell>
                              <div className="text-sm font-medium">{fromCls}</div>
                              <div className="text-xs text-muted-foreground">Promoted to: {toCls}</div>
                            </TableCell>
                            <TableCell className="text-sm">
                              <span className="font-semibold">{p.totalStudents}</span>
                              <div className="text-xs text-muted-foreground mt-0.5 space-x-2">
                                <span>P: {p.promotedCount}</span>
                                <span>D: {p.detainedCount}</span>
                                <span>A: {p.alumniCount}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {p.status === "COMPLETED" ? (
                                <Badge className="bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-400 border-0"><CheckCircle2 className="h-3 w-3 mr-1"/> Completed</Badge>
                              ) : (
                                <Badge variant="destructive"><RotateCcw className="h-3 w-3 mr-1"/> Rolled Back</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              {p.status === "COMPLETED" && (
                                <Button variant="outline" size="sm" onClick={() => handleRollback(p.id!)} disabled={rollingBack === p.id}>
                                  {rollingBack === p.id && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                  {rollingBack === p.id ? "Rolling back..." : "Rollback"}
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
