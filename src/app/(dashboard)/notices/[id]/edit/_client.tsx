"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { noticeService } from "@/features/notifications/services/noticeService";
import { NoticeFormValues } from "@/features/notifications/schemas/notificationSchemas";
import { NoticeForm } from "@/features/notifications/components/NoticeForm";
import { PageHeader } from "@/components/layouts/PageHeader";
import { useAuth } from "@/hooks/useAuth";
import { Notice } from "@/types/schema";
import { Timestamp } from "firebase/firestore";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EditNoticePage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { userData } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    async function load() {
      const data = await noticeService.getNotice(params.id);
      setNotice(data);
    }
    load();
  }, [params.id]);

  const handleSubmit = async (data: NoticeFormValues) => {
    if (!userData) return;
    setIsSubmitting(true);
    setError(undefined);

    try {
      await noticeService.updateNotice(params.id, {
        title: data.title,
        description: data.description,
        attachments: data.attachments || [],
        targetRoles: data.targetRoles as any[],
        targetClasses: data.targetClasses,
        targetStudentIds: data.targetStudentIds,
        expiryDate: Timestamp.fromDate(data.expiryDate),
        pinned: data.pinned,
        status: data.status as any,
      });

      if (data.status === "PUBLISHED") {
        const userId = (userData as any).id || userData.uid || "SYSTEM";
        await noticeService.publishNotice(params.id, userId);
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
