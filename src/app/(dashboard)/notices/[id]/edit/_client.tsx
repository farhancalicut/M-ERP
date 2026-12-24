"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { noticeService } from "@/features/notifications/services/noticeService";
import { classService } from "@/features/academic/services/classService";
import { NoticeFormValues } from "@/features/notifications/schemas/notificationSchemas";
import { NoticeForm } from "@/features/notifications/components/NoticeForm";
import { PageHeader } from "@/components/layouts/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { Class, Notice } from "@/types/schema";
import { Timestamp } from "firebase/firestore";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EditNoticePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { userData } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [classes, setClasses] = useState<Class[]>([]);

  const isTeacher = userData?.role === "TEACHER";
  const myUid = userData?.uid || (userData as { id?: string } | null)?.id || "";

  useEffect(() => {
    async function load() {
      const [data, classesRes] = await Promise.all([
        noticeService.getNotice(params.id),
        userData?.madrassaId
          ? classService.getClasses(userData.madrassaId, "ACTIVE", undefined, 200)
          : Promise.resolve({ classes: [] as Class[] }),
      ]);
      setNotice(data);
      setClasses(classesRes.classes || []);
    }
    load();
  }, [params.id, userData?.madrassaId]);

  const assignedSet = new Set(userData?.assignedClassIds || []);
  const visibleClasses = isTeacher
    ? classes.filter(
        (c) =>
          (c.id && assignedSet.has(c.id)) ||
          (Boolean(myUid) && c.classTeacherId === myUid)
      )
    : classes;

  const handleSubmit = async (data: NoticeFormValues) => {
    if (!userData || !notice) return;
    setIsSubmitting(true);
    setError(undefined);

    const effectiveRoles = isTeacher ? ["PARENT"] : data.targetRoles;
    const effectiveClasses = isTeacher
      ? (data.targetClasses || []).filter((cid) => visibleClasses.some((c) => c.id === cid))
      : data.targetClasses || [];

    try {
      await noticeService.updateNotice(params.id, {
        title: data.title,
        description: data.description,
        attachments: data.attachments || [],
        targetRoles: effectiveRoles as any[],
        targetClasses: effectiveClasses,
        targetStudentIds: data.targetStudentIds,
        expiryDate: Timestamp.fromDate(data.expiryDate),
        pinned: data.pinned,
        status: data.status as any,
        updatedBy: myUid || "SYSTEM",
      });

      if (data.status === "PUBLISHED" && notice.status !== "PUBLISHED") {
        await noticeService.publishNotice(params.id, myUid || "SYSTEM", {
          ...notice,
          ...data,
          madrassaId: userData.madrassaId,
          targetRoles: effectiveRoles as any[],
          targetClasses: effectiveClasses,
          expiryDate: Timestamp.fromDate(data.expiryDate),
        } as any);
      }

      router.push("/notices");
    } catch (err: any) {
      setError(err.message || "Failed to update notice");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!notice) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
        <span className="text-sm font-medium">Loading notice details...</span>
      </div>
    );
  }

  if (isTeacher && notice.createdBy !== myUid) {
    return (
      <div className="space-y-4 py-12 max-w-2xl mx-auto text-center">
        <p className="text-sm font-medium text-muted-foreground">
          You can only edit notices that you created.
        </p>
        <Button variant="outline" onClick={() => router.push("/notices")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Notices
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 max-w-4xl mx-auto">
      <div>
        <Button variant="ghost" className="mb-4 -ml-4" onClick={() => router.push("/notices")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Notices
        </Button>
        <PageHeader
          title="Edit Notice"
          description="Update announcement details"
        />
      </div>
      <NoticeForm
        classes={visibleClasses}
        isTeacher={isTeacher}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
        error={error}
        defaultValues={{
          title: notice.title,
          description: notice.description,
          attachments: notice.attachments,
          targetRoles: notice.targetRoles,
          targetClasses: notice.targetClasses,
          targetStudentIds: notice.targetStudentIds,
          expiryDate: notice.expiryDate?.toDate(),
          pinned: notice.pinned,
          status: notice.status as any,
        }}
      />
    </div>
  );
}
