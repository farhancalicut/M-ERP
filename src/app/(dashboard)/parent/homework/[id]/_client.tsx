"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { submissionService } from "@/features/academic/services/submissionService";
import { useAuthStore } from "@/stores/authStore";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SubmissionForm } from "@/features/academic/components/SubmissionForm";
import { toast } from "sonner";
import { FilePreview } from "@/components/shared/FilePreview";
import { HomeworkSubmissionValues } from "@/features/academic/schemas/academicSchemas";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/utils/date";

export default function ParentHomeworkDetailsPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const studentId = searchParams.get("studentId");
  const { userData, user } = useAuthStore();
  
  const [homework, setHomework] = useState<any>(null);
  const [subjectName, setSubjectName] = useState<string>("");
  const [submission, setSubmission] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!studentId) {
      router.push("/parent/homework");
      return;
    }

    if ((userData as any)?.madrassaId) {
      Promise.all([
        homeworkService.getHomework(params.id),
        submissionService.getSubmission(params.id, studentId)
      ]).then(([hwRes, subRes]) => {
        if (!hwRes || hwRes.madrassaId !== (userData as any).madrassaId) {
          router.push("/parent/homework");
        } else {
          setHomework(hwRes);
          setSubmission(subRes);
          if (hwRes.subjectId) {
            getDoc(doc(db, "subjects", hwRes.subjectId))
              .then((snap) => {
                if (snap.exists()) setSubjectName(snap.data()?.name || "");
              })
              .catch(() => {});
          }
        }
        setLoading(false);
      });
    }
  }, [params.id, studentId, userData, router]);

  const handleSubmit = async (data: HomeworkSubmissionValues) => {
    if (!(userData as any)?.madrassaId || !studentId) return;
    try {
      setSubmitting(true);
      const actorId = (user as any)?.uid || (userData as any).uid || (userData as any).id || studentId;
      await submissionService.submitHomework(
        (userData as any).madrassaId,
        homework!.academicYearId,
        params.id,
        studentId,
        actorId,
        data
      );
      toast.success("Homework submitted successfully");
      router.refresh();
      // Fetch latest
      const freshSub = await submissionService.getSubmission(params.id, studentId);
      setSubmission(freshSub);
    } catch (error: any) {
      toast.error(error.message || "Failed to submit homework");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-muted-foreground text-sm">Loading homework...</p>
    </div>
  );
  if (!homework) return null;

  const isClosed = homework.status === "CLOSED";
  const canSubmit = (homework.allowSubmission ?? true) && !isClosed;
  const isResubmitRequested = submission?.status === "RESUBMIT";
  const isReviewedLocked = Boolean(submission?.reviewed) && !isResubmitRequested;
  const isOfflineChecked = Boolean(
    studentId && Array.isArray(homework.offlineCheckedIds) && homework.offlineCheckedIds.includes(studentId)
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/parent/homework">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{homework.title}</h1>
            {subjectName && (
              <Badge variant="outline" className="text-xs font-semibold">
                {subjectName}
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm mt-0.5">
            Assigned: {formatDate(homework.assignedDate)} · Due: {formatDate(homework.dueDate)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-card border rounded-lg p-4 sm:p-6 space-y-4">
            <h3 className="text-lg font-semibold">Description</h3>
            <p className="whitespace-pre-wrap text-sm">{homework.description}</p>
            
            {homework.attachments && homework.attachments.length > 0 && (
              <div className="pt-4 border-t">
                <h4 className="text-sm font-medium mb-3">Attachments</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {homework.attachments.map((att: any, i: number) => (
                    <FilePreview key={i} attachment={att} showDownload={true} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-card border rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-lg font-semibold">Your Submission</h3>
              <div className="flex items-center gap-2">
                {isOfflineChecked && (
                  <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-0">
                    Checked in Class ✓
                  </Badge>
                )}
                {submission && (
                  <Badge
                    variant={submission.reviewed ? "default" : isResubmitRequested ? "destructive" : "secondary"}
                  >
                    {isResubmitRequested
                      ? "RESUBMIT REQUESTED"
                      : submission.reviewed
                        ? "REVIEWED"
                        : "SUBMITTED"}
                  </Badge>
                )}
              </div>
            </div>

            {isResubmitRequested && (
              <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-xl text-sm">
                <p className="font-semibold">Teacher requested corrections / resubmission</p>
                {submission?.remarks && <p className="text-xs mt-1">{submission.remarks}</p>}
              </div>
            )}
            
            {!isResubmitRequested && submission && canSubmit && !isReviewedLocked && (
              <div className="p-3 bg-primary/10 border border-primary/20 text-foreground rounded-xl text-xs font-medium">
                Submitted — you can edit your answers or attachments below and click <strong>Update Submission</strong> anytime before {formatDate(homework.dueDate)} (unless already reviewed).
              </div>
            )}
            
            {isClosed && !submission && !isOfflineChecked && (
              <div className="p-4 bg-muted text-muted-foreground rounded text-center">
                Homework is closed. No submission was made.
              </div>
            )}

            {(!isClosed || submission) && (
              <SubmissionForm 
                initialData={submission} 
                onSubmit={handleSubmit} 
                isLoading={submitting} 
                disabled={!canSubmit || isReviewedLocked} 
              />
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-card border rounded-lg p-6 space-y-4">
            <h3 className="text-lg font-semibold">Teacher Remarks</h3>
            {submission?.reviewed || isResubmitRequested ? (
              <div
                className={`p-4 border rounded text-sm ${
                  isResubmitRequested
                    ? "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/30 dark:text-amber-200 dark:border-amber-800"
                    : "bg-green-50 text-green-900 border-green-200 dark:bg-emerald-950/30 dark:text-emerald-200 dark:border-emerald-800"
                }`}
              >
                {submission.remarks || "Reviewed with no remarks."}
              </div>
            ) : isOfflineChecked ? (
              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                Marked as checked in class by teacher.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Not reviewed yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
