"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { homeworkService } from "@/features/academic/services/homeworkService";
import { submissionService } from "@/features/academic/services/submissionService";
import { useAuthStore } from "@/stores/authStore";
import {
  ArrowLeft,
  Check,
  CheckCircle,
  CheckSquare,
  Loader2,
  MessageCircle,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { FilePreview } from "@/components/shared/FilePreview";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { studentService } from "@/features/students/services/studentService";
import { formatDate, formatDateTime } from "@/utils/date";
import { isValidRollNumber, sortStudentsByRoll } from "@/features/students/utils/rollNumberUtils";
import {
  buildHomeworkReminderMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";

type SubFilter = "ALL" | "SUBMITTED" | "REVIEWED" | "RESUBMIT" | "PENDING";

const QUICK_FEEDBACK_CHIPS = [
  "Good work!",
  "Neat & complete",
  "Please correct & resubmit",
  "Incomplete — finish remaining",
];

export default function TeacherHomeworkSubmissionsPage({ params }: { params: { id: string } }) {
  const { userData, user, madrassa } = useAuthStore();
  const [homework, setHomework] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<SubFilter>("ALL");

  // Offline checked + WhatsApp reminder state
  const [togglingCheckId, setTogglingCheckId] = useState<string | null>(null);
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set());
  const parentMobileCacheRef = useRef<Map<string, string | null>>(new Map());

  // Review Dialog State
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [remarks, setRemarks] = useState("");
  const [isReviewing, setIsReviewing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (!userData?.madrassaId) return;

    homeworkService
      .getHomework(params.id)
      .then(async (hw) => {
        if (!hw || hw.madrassaId !== userData.madrassaId) {
          setLoading(false);
          return;
        }

        if (userData.role === "TEACHER") {
          const assignedIds = userData.assignedClassIds || [];
          if (!assignedIds.includes(hw.classId)) {
            setPermissionError("Access Denied: You are not authorized to view submissions for this class.");
            toast.error("You are only permitted to view submissions for your assigned classes.");
            setLoading(false);
            return;
          }
        }

        setHomework(hw);

        const [subRes, stuRes] = await Promise.all([
          submissionService.getSubmissionsByHomework(userData.madrassaId, params.id, undefined, 500),
          studentService.searchStudents(userData.madrassaId, { classId: hw.classId }, 500),
        ]);

        const subByStudentId = new Map(subRes.submissions.map((s) => [s.studentId, s]));

        // Include ACTIVE students plus any non-active student who already submitted, sorted by Roll No
        const relevantStudents = sortStudentsByRoll(
          stuRes.students.filter((s) => s.status === "ACTIVE" || subByStudentId.has(s.studentId))
        );

        const mergedSubmissions = relevantStudents.map((student) => {
          const existingSub = subByStudentId.get(student.studentId);
          const rollTag = isValidRollNumber(student.rollNumber) ? `Roll #${student.rollNumber} · ` : "";
          if (existingSub) {
            return {
              ...existingSub,
              studentName: student.name,
              admissionNo: `${rollTag}${student.admissionNo || student.studentId}`,
              parentId: student.parentId,
              isPlaceholder: false,
            };
          }
          return {
            id: `pending_${student.studentId}`,
            studentId: student.studentId,
            studentName: student.name,
            admissionNo: `${rollTag}${student.admissionNo || student.studentId}`,
            parentId: student.parentId,
            status: "PENDING",
            reviewed: false,
            isPlaceholder: true,
          };
        });

        setSubmissions(mergedSubmissions);
        setLoading(false);
      })
      .catch(() => {
        toast.error("Failed to load homework details");
        setLoading(false);
      });
  }, [params.id, userData]);

  const offlineCheckedSet = useMemo(
    () => new Set<string>(Array.isArray(homework?.offlineCheckedIds) ? homework.offlineCheckedIds : []),
    [homework?.offlineCheckedIds]
  );

  const stats = useMemo(() => {
    const total = submissions.length;
    const reviewed = submissions.filter(
      (s) => (!s.isPlaceholder && s.reviewed) || (s.isPlaceholder && offlineCheckedSet.has(s.studentId))
    ).length;
    const resubmit = submissions.filter((s) => !s.isPlaceholder && s.status === "RESUBMIT").length;
    const submittedNeedsReview = submissions.filter(
      (s) => !s.isPlaceholder && !s.reviewed && s.status !== "RESUBMIT"
    ).length;
    const pending = submissions.filter((s) => s.isPlaceholder && !offlineCheckedSet.has(s.studentId)).length;
    return { total, reviewed, resubmit, submittedNeedsReview, pending };
  }, [submissions, offlineCheckedSet]);

  const filteredSubmissions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return submissions.filter((s) => {
      const isOfflineChecked = s.isPlaceholder && offlineCheckedSet.has(s.studentId);
      const isResubmit = !s.isPlaceholder && s.status === "RESUBMIT";
      const isDone = (!s.isPlaceholder && s.reviewed) || isOfflineChecked;

      if (statusFilter === "PENDING" && (!s.isPlaceholder || isOfflineChecked)) return false;
      if (statusFilter === "REVIEWED" && !isDone) return false;
      if (statusFilter === "RESUBMIT" && !isResubmit) return false;
      if (statusFilter === "SUBMITTED" && (s.isPlaceholder || s.reviewed || isResubmit)) return false;

      if (q) {
        const matchName = (s.studentName || "").toLowerCase().includes(q);
        const matchAdm = (s.admissionNo || "").toLowerCase().includes(q);
        if (!matchName && !matchAdm) return false;
      }
      return true;
    });
  }, [submissions, searchTerm, statusFilter, offlineCheckedSet]);

  const handleToggleOfflineCheck = async (studentId: string) => {
    const actorUid = userData?.uid || user?.uid || (userData as any)?.id;
    if (!homework?.id || !actorUid) return;
    const nextChecked = !offlineCheckedSet.has(studentId);
    setTogglingCheckId(studentId);
    try {
      await homeworkService.toggleOfflineChecked(homework.id, studentId, nextChecked, actorUid);
      setHomework((prev: any) => {
        const current: string[] = Array.isArray(prev?.offlineCheckedIds) ? prev.offlineCheckedIds : [];
        const updated = nextChecked
          ? Array.from(new Set([...current, studentId]))
          : current.filter((id) => id !== studentId);
        return { ...prev, offlineCheckedIds: updated };
      });
      toast.success(nextChecked ? "Marked checked in class" : "Removed checked mark");
    } catch {
      toast.error("Failed to update checked status");
    } finally {
      setTogglingCheckId(null);
    }
  };

  const handleWhatsAppRemind = async (sub: any) => {
    if (!homework || !sub.parentId) {
      toast.error("No parent account linked for this student.");
      return;
    }
    setRemindingId(sub.studentId);
    try {
      let mobile = parentMobileCacheRef.current.get(sub.parentId);
      if (mobile === undefined) {
        const parentSnap = await getDoc(doc(db, "parents", sub.parentId));
        mobile = parentSnap.exists() ? (parentSnap.data()?.mobile as string | undefined) || null : null;
        parentMobileCacheRef.current.set(sub.parentId, mobile);
      }

      if (!formatWhatsAppPhone(mobile)) {
        toast.error(`No valid parent phone number found for ${sub.studentName}.`);
        return;
      }

      const msg = buildHomeworkReminderMessage({
        madrassaName: madrassa?.name,
        studentName: sub.studentName,
        homeworkTitle: homework.title,
        dueDateText: formatDate(homework.dueDate),
      });

      if (openWhatsAppChat(mobile, msg)) {
        setRemindedIds((prev) => new Set(prev).add(sub.studentId));
      }
    } catch {
      toast.error("Failed to fetch parent contact number.");
    } finally {
      setRemindingId(null);
    }
  };

  const handleReview = async (outcome: "REVIEWED" | "RESUBMIT") => {
    const actorUid = userData?.uid || user?.uid || (userData as any)?.id;
    if (!selectedSubmission || !actorUid) return;
    try {
      setIsReviewing(true);
      await submissionService.reviewSubmission(selectedSubmission.id, { remarks }, actorUid, outcome);

      const finalRemarks =
        remarks.trim() || (outcome === "RESUBMIT" ? "Please review teacher feedback and resubmit." : "");
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id
            ? {
                ...s,
                reviewed: outcome === "REVIEWED",
                remarks: finalRemarks,
                status: outcome,
              }
            : s
        )
      );

      toast.success(
        outcome === "RESUBMIT" ? "Resubmission requested from student" : "Submission approved & reviewed"
      );
      setDialogOpen(false);
    } catch {
      toast.error("Failed to submit review");
    } finally {
      setIsReviewing(false);
    }
  };

  const columns = [
    {
      header: "Student",
      accessorKey: "studentName",
      cell: ({ row }: any) => (
        <div>
          <div className="font-semibold">{row.original.studentName}</div>
          <div className="text-xs text-muted-foreground">{row.original.admissionNo}</div>
        </div>
      ),
    },
    {
      header: "Submitted At",
      accessorKey: "submittedAt",
      cell: ({ row }: any) =>
        row.original.submittedAt ? formatDateTime(row.original.submittedAt) : "-",
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }: any) => {
        const sub = row.original;
        if (sub.isPlaceholder) {
          if (offlineCheckedSet.has(sub.studentId)) {
            return (
              <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-0">
                CHECKED IN CLASS
              </Badge>
            );
          }
          return <Badge variant="secondary">NOT SUBMITTED</Badge>;
        }
        if (sub.status === "RESUBMIT") {
          return (
            <Badge className="bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-300 border-0">
              RESUBMIT NEEDED
            </Badge>
          );
        }
        return (
          <Badge variant={sub.reviewed ? "default" : "outline"}>
            {sub.reviewed ? "REVIEWED" : "SUBMITTED"}
          </Badge>
        );
      },
    },
    {
      header: "Actions",
      id: "actions",
      cell: ({ row }: any) => {
        const sub = row.original;
        const isOfflineChecked = offlineCheckedSet.has(sub.studentId);
        return (
          <div className="flex items-center justify-end gap-1.5">
            {sub.isPlaceholder ? (
              <>
                <Button
                  type="button"
                  variant={isOfflineChecked ? "default" : "outline"}
                  size="sm"
                  disabled={togglingCheckId === sub.studentId}
                  onClick={() => handleToggleOfflineCheck(sub.studentId)}
                  className="rounded-lg text-xs h-8 gap-1"
                  title="Mark offline/notebook homework as checked in class"
                >
                  {togglingCheckId === sub.studentId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5" />
                  )}
                  {isOfflineChecked ? "Checked" : "Mark Checked"}
                </Button>
                {!isOfflineChecked && sub.parentId && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={remindingId === sub.studentId}
                    onClick={() => handleWhatsAppRemind(sub)}
                    className={`rounded-lg text-xs h-8 gap-1 ${
                      remindedIds.has(sub.studentId)
                        ? "border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30"
                        : "text-[#25D366] border-[#25D366]/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                    }`}
                  >
                    {remindingId === sub.studentId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : remindedIds.has(sub.studentId) ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <MessageCircle className="h-3.5 w-3.5" />
                    )}
                    Remind
                  </Button>
                )}
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg text-xs h-8"
                onClick={() => {
                  setSelectedSubmission(sub);
                  setRemarks(sub.remarks || "");
                  setDialogOpen(true);
                }}
              >
                Review
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm">Loading submissions...</p>
      </div>
    );
  }

  if (permissionError) {
    return (
      <div className="max-w-md mx-auto my-12 p-6 bg-card border rounded-lg text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-foreground">Access Restricted</h3>
          <p className="text-sm text-muted-foreground">{permissionError}</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/homework">Return to Homework List</Link>
        </Button>
      </div>
    );
  }

  if (!homework) return null;

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/homework">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Back
            </Link>
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Submissions: {homework.title}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Due: {formatDate(homework.dueDate)} · Status: {homework.status}
            </p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border bg-card p-3.5">
          <p className="text-xs text-muted-foreground font-medium">Total Students</p>
          <p className="text-xl font-bold mt-0.5">{stats.total}</p>
        </div>
        <div className="rounded-xl border bg-card p-3.5">
          <p className="text-xs text-muted-foreground font-medium">Needs Review</p>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {stats.submittedNeedsReview}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-3.5">
          <p className="text-xs text-muted-foreground font-medium">Reviewed / Checked</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {stats.reviewed}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-3.5">
          <p className="text-xs text-muted-foreground font-medium">Pending</p>
          <p className="text-xl font-bold text-muted-foreground mt-0.5">
            {stats.pending + stats.resubmit}
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search student name or ID..."
            className="pl-9 h-9 rounded-xl text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "ALL", label: `All (${stats.total})` },
              { key: "SUBMITTED", label: `Needs Review (${stats.submittedNeedsReview})` },
              { key: "REVIEWED", label: `Done (${stats.reviewed})` },
              { key: "RESUBMIT", label: `Resubmit (${stats.resubmit})` },
              { key: "PENDING", label: `Pending (${stats.pending})` },
            ] as { key: SubFilter; label: string }[]
          ).map((tab) => (
            <Button
              key={tab.key}
              type="button"
              size="sm"
              variant={statusFilter === tab.key ? "default" : "outline"}
              onClick={() => setStatusFilter(tab.key)}
              className="h-8 px-3 rounded-xl text-xs font-semibold"
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Mobile Submission Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:hidden">
        {filteredSubmissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground bg-card border rounded-xl">
            No matching submissions.
          </div>
        ) : (
          filteredSubmissions.map((sub) => {
            const isOfflineChecked = sub.isPlaceholder && offlineCheckedSet.has(sub.studentId);
            return (
              <div key={sub.id} className="p-3.5 rounded-xl border bg-card space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-foreground truncate">{sub.studentName}</p>
                    <p className="text-xs text-muted-foreground">
                      {isOfflineChecked
                        ? "Checked in class"
                        : sub.submittedAt
                          ? formatDateTime(sub.submittedAt)
                          : "Not submitted yet"}
                    </p>
                  </div>
                  {!sub.isPlaceholder && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs rounded-xl shrink-0"
                      onClick={() => {
                        setSelectedSubmission(sub);
                        setRemarks(sub.remarks || "");
                        setDialogOpen(true);
                      }}
                    >
                      {sub.status === "RESUBMIT"
                        ? "Resubmit"
                        : sub.reviewed
                          ? "Reviewed"
                          : "Review"}
                    </Button>
                  )}
                </div>

                {sub.isPlaceholder && (
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant={isOfflineChecked ? "default" : "outline"}
                      size="sm"
                      disabled={togglingCheckId === sub.studentId}
                      onClick={() => handleToggleOfflineCheck(sub.studentId)}
                      className="flex-1 h-8 text-xs rounded-xl gap-1"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                      {isOfflineChecked ? "Checked" : "Mark Checked"}
                    </Button>
                    {!isOfflineChecked && sub.parentId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={remindingId === sub.studentId}
                        onClick={() => handleWhatsAppRemind(sub)}
                        className="h-8 px-3 text-xs rounded-xl text-[#25D366] border-[#25D366]/40 gap-1"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Remind
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop DataTable */}
      <div className="hidden sm:block bg-card border rounded-xl overflow-hidden">
        <DataTable columns={columns} data={filteredSubmissions} hideActions={true} />
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review Submission - {selectedSubmission?.studentName}</DialogTitle>
          </DialogHeader>

          {selectedSubmission && (
            <div className="space-y-6 pt-4">
              {selectedSubmission.submissionText && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Student Remarks / Text</h4>
                  <div className="p-4 bg-muted rounded-md text-sm whitespace-pre-wrap">
                    {selectedSubmission.submissionText}
                  </div>
                </div>
              )}

              {selectedSubmission.attachments && selectedSubmission.attachments.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Attachments</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedSubmission.attachments.map((att: any, i: number) => (
                      <FilePreview key={i} attachment={att} showDownload={true} />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-4 border-t">
                <h4 className="text-sm font-semibold">Teacher Remarks (Optional)</h4>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_FEEDBACK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setRemarks(chip)}
                      className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                        remarks === chip
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/40 text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <Textarea
                  placeholder="Add feedback for the student..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  disabled={isReviewing}
                />
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isReviewing}>
                  Close
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleReview("RESUBMIT")}
                  disabled={isReviewing}
                  className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Request Resubmit
                </Button>
                <Button type="button" onClick={() => handleReview("REVIEWED")} disabled={isReviewing}>
                  <CheckCircle className="mr-1.5 h-4 w-4" />
                  Approve &amp; Review
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
