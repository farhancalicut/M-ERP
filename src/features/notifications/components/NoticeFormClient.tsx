"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Edit } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { NoticeFormValues } from "../schemas/notificationSchemas";
import { NoticeForm } from "./NoticeForm";
import { noticeService } from "../services/noticeService";
import { classService } from "@/features/academic/services/classService";
import { useAuth } from "@/hooks/useAuth";
import { Timestamp } from "firebase/firestore";
import { Class, Notice } from "@/types/schema";

interface NoticeFormClientProps {
  initialData?: Notice;
  classes?: Class[];
  onSuccess?: () => void;
  trigger?: React.ReactNode;
}

export function NoticeFormClient({ initialData, classes: propClasses, onSuccess, trigger }: NoticeFormClientProps) {
  const { userData } = useAuth();
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [fetchedClasses, setFetchedClasses] = useState<Class[]>([]);

  const isEdit = !!initialData;
  const isTeacher = userData?.role === "TEACHER";
  const myUid = userData?.uid || (userData as { id?: string } | null)?.id || "";

  useEffect(() => {
    if (!open || propClasses || !userData?.madrassaId) return;
    classService
      .getClasses(userData.madrassaId, "ACTIVE", undefined, 200)
      .then((res) => setFetchedClasses(res.classes || []))
      .catch(() => setFetchedClasses([]));
  }, [open, propClasses, userData?.madrassaId]);

  const allClasses = propClasses ?? fetchedClasses;
  const assignedSet = new Set(userData?.assignedClassIds || []);
  const visibleClasses = isTeacher
    ? allClasses.filter(
        (c) =>
          (c.id && assignedSet.has(c.id)) ||
          (Boolean(myUid) && c.classTeacherId === myUid)
      )
    : allClasses;

  const handleSubmit = async (data: NoticeFormValues) => {
    if (!userData) return;
    setIsSubmitting(true);
    setError(undefined);

    const effectiveRoles = isTeacher ? ["PARENT"] : data.targetRoles;
    const effectiveClasses = isTeacher
      ? (data.targetClasses || []).filter((cid) => visibleClasses.some((c) => c.id === cid))
      : data.targetClasses || [];

    try {
      if (isEdit) {
        await noticeService.updateNotice(initialData!.id, {
          title: data.title,
          description: data.description,
          attachments: data.attachments || [],
          targetRoles: effectiveRoles as any[],
          targetClasses: effectiveClasses,
          targetStudentIds: data.targetStudentIds,
          expiryDate: Timestamp.fromDate(data.expiryDate),
          pinned: data.pinned,
          status: data.status,
          updatedBy: myUid,
        });
        if (data.status === "PUBLISHED" && initialData?.status !== "PUBLISHED") {
          await noticeService.publishNotice(initialData!.id, myUid, {
            ...initialData,
            ...data,
            madrassaId: userData.madrassaId,
            targetRoles: effectiveRoles as any[],
            targetClasses: effectiveClasses,
            expiryDate: Timestamp.fromDate(data.expiryDate),
          } as any);
        }
      } else {
        const noticeId = await noticeService.createNotice({
          madrassaId: userData.madrassaId,
          createdBy: myUid,
          updatedBy: myUid,
          title: data.title,
          description: data.description,
          attachments: data.attachments || [],
          targetRoles: effectiveRoles as any[],
          targetClasses: effectiveClasses,
          targetStudentIds: data.targetStudentIds,
          expiryDate: Timestamp.fromDate(data.expiryDate),
          pinned: data.pinned,
          status: data.status,
        });
        if (data.status === "PUBLISHED") {
          await noticeService.publishNotice(noticeId, myUid, {
            madrassaId: userData.madrassaId,
            title: data.title,
            description: data.description,
            targetRoles: effectiveRoles as any[],
            targetClasses: effectiveClasses,
            pinned: data.pinned,
          } as any);
        }
      }

      setOpen(false);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to save notice");
    } finally {
      setIsSubmitting(false);
    }
  };

  const defaultValues = initialData ? {
    title: initialData.title,
    description: initialData.description,
    attachments: initialData.attachments || [],
    targetRoles: initialData.targetRoles,
    targetClasses: initialData.targetClasses,
    targetStudentIds: initialData.targetStudentIds,
    expiryDate: initialData.expiryDate.toDate(),
    pinned: initialData.pinned,
    status: initialData.status,
  } : undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ? trigger : (
          <Button>
            {isEdit ? <Edit className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
            {isEdit ? "Edit Notice" : "Create Notice"}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Notice" : "Create Notice"}</DialogTitle>
        </DialogHeader>
        <NoticeForm
          key={`${open}-${visibleClasses.length}-${initialData?.id || "new"}`}
          classes={visibleClasses}
          isTeacher={isTeacher}
          onSubmit={handleSubmit}
          onCancel={() => setOpen(false)}
          {...(defaultValues ? { defaultValues } : {})}
          isSubmitting={isSubmitting}
          error={error}
        />
      </DialogContent>
    </Dialog>
  );
}
