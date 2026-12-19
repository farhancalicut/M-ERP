"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { format, parseISO } from "date-fns";
import { Check, Copy, Loader2, MessageCircle, PhoneOff } from "lucide-react";
import { db } from "@/lib/firebase/firestore";
import { Parent } from "@/types/schema";
import {
  buildAbsentAlertMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export interface AbsentStudentItem {
  studentId: string;
  name: string;
  admissionNo?: string;
  parentId?: string;
}

interface ParentContactInfo {
  fatherName?: string;
  motherName?: string;
  mobile?: string;
  error?: boolean;
}

interface AbsentWhatsAppModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  madrassaId: string;
  madrassaName?: string | undefined;
  classId: string;
  className: string;
  dateStr: string;
  absentStudents: AbsentStudentItem[];
  onDone?: (() => void) | undefined;
}

export function AbsentWhatsAppModal({
  open,
  onOpenChange,
  madrassaId,
  madrassaName,
  classId,
  className,
  dateStr,
  absentStudents,
  onDone,
}: AbsentWhatsAppModalProps) {
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [contactsByParentId, setContactsByParentId] = useState<
    Record<string, ParentContactInfo>
  >({});
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const parentCacheRef = useRef<Map<string, ParentContactInfo>>(new Map());

  const storageKey = `hikma_wa_absent_${madrassaId}_${classId}_${dateStr}`;

  const dateText = useMemo(() => {
    try {
      return format(parseISO(dateStr), "dd MMM yyyy");
    } catch {
      return dateStr;
    }
  }, [dateStr]);

  // Restore already-notified markers for today in this session
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setSentIds(new Set(parsed.map(String)));
        }
      } else {
        setSentIds(new Set());
      }
    } catch {
      setSentIds(new Set());
    }
  }, [open, storageKey]);

  // Fetch parent contact docs only for absent students (deduplicated & cached)
  useEffect(() => {
    if (!open || absentStudents.length === 0) return;

    const uniqueParentIds = Array.from(
      new Set(
        absentStudents
          .map((s) => s.parentId)
          .filter((pid): pid is string => Boolean(pid && pid.trim()))
      )
    );

    const missingIds = uniqueParentIds.filter(
      (pid) => !parentCacheRef.current.has(pid)
    );

    if (missingIds.length === 0) {
      const next: Record<string, ParentContactInfo> = {};
      uniqueParentIds.forEach((pid) => {
        const cached = parentCacheRef.current.get(pid);
        if (cached) next[pid] = cached;
      });
      setContactsByParentId(next);
      return;
    }

    let cancelled = false;
    setLoadingContacts(true);

    Promise.all(
      missingIds.map(async (pid) => {
        try {
          const snap = await getDoc(doc(db, "parents", pid));
          if (snap.exists()) {
            const p = snap.data() as Parent;
            const info: ParentContactInfo = {
              fatherName: p.fatherName,
              motherName: p.motherName,
              mobile: p.mobile,
            };
            parentCacheRef.current.set(pid, info);
          } else {
            parentCacheRef.current.set(pid, { error: true });
          }
        } catch {
          parentCacheRef.current.set(pid, { error: true });
        }
      })
    )
      .then(() => {
        if (cancelled) return;
        const next: Record<string, ParentContactInfo> = {};
        uniqueParentIds.forEach((pid) => {
          const cached = parentCacheRef.current.get(pid);
          if (cached) next[pid] = cached;
        });
        setContactsByParentId(next);
      })
      .finally(() => {
        if (!cancelled) setLoadingContacts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, absentStudents]);

  const markAsSent = (studentId: string) => {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(studentId);
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
      } catch {
        // Ignore storage failure
      }
      return next;
    });
  };

  const handleSendWhatsApp = (student: AbsentStudentItem) => {
    const contact = student.parentId ? contactsByParentId[student.parentId] : undefined;
    const message = buildAbsentAlertMessage({
      ...(madrassaName ? { madrassaName } : {}),
      studentName: student.name,
      className,
      dateText,
    });

    if (!contact?.mobile || !formatWhatsAppPhone(contact.mobile)) {
      toast.error(`No valid parent WhatsApp number found for ${student.name}`);
      return;
    }

    const opened = openWhatsAppChat(contact.mobile, message);
    if (opened) {
      markAsSent(student.studentId);
    }
  };

  const handleCopyMessage = async (student: AbsentStudentItem) => {
    const message = buildAbsentAlertMessage({
      ...(madrassaName ? { madrassaName } : {}),
      studentName: student.name,
      className,
      dateText,
    });
    try {
      await navigator.clipboard.writeText(message);
      setCopiedId(student.studentId);
      toast.success(`Message copied for ${student.name}`);
      setTimeout(() => setCopiedId((prev) => (prev === student.studentId ? null : prev)), 2000);
    } catch {
      toast.error("Failed to copy message");
    }
  };

  const handleCloseDone = () => {
    onOpenChange(false);
    if (onDone) onDone();
  };

  const sentCount = absentStudents.filter((s) => sentIds.has(s.studentId)).length;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen && onDone) onDone();
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[88vh] flex flex-col p-0 overflow-hidden rounded-2xl border-border">
        <DialogHeader className="px-5 py-4 bg-muted/30 border-b border-border/60 text-left">
          <div className="flex items-center gap-3 pr-6">
            <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold text-foreground">
                Notify Absent Parents on WhatsApp
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                {className} · {dateText} · {absentStudents.length} absent student{absentStudents.length === 1 ? "" : "s"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-4 sm:p-5 space-y-2.5 overflow-y-auto flex-1">
          {loadingContacts ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              <span>Loading parent phone numbers...</span>
            </div>
          ) : absentStudents.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No absent students found for this date.
            </div>
          ) : (
            absentStudents.map((student) => {
              const contact = student.parentId
                ? contactsByParentId[student.parentId]
                : undefined;
              const validPhone = formatWhatsAppPhone(contact?.mobile);
              const isSent = sentIds.has(student.studentId);
              const guardianLabel =
                contact?.fatherName || contact?.motherName || "Parent / Guardian";

              return (
                <div
                  key={student.studentId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-foreground">
                        {student.name}
                      </span>
                      {isSent && (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border-0 text-[10px] font-semibold px-2 py-0">
                          <Check className="h-3 w-3 mr-0.5" /> Sent
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {guardianLabel}
                      {contact?.mobile ? ` · ${contact.mobile}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleCopyMessage(student)}
                      className="h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground"
                      title="Copy absent alert message"
                    >
                      {copiedId === student.studentId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>

                    {validPhone ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSendWhatsApp(student)}
                        className={
                          isSent
                            ? "h-8 px-3 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                            : "h-8 px-3 rounded-xl text-xs font-bold bg-[#25D366] hover:bg-[#20BD5A] text-white shadow-2xs"
                        }
                      >
                        <MessageCircle className="h-3.5 w-3.5 mr-1.5" />
                        {isSent ? "Send Again" : "Send WhatsApp"}
                      </Button>
                    ) : (
                      <Badge
                        variant="outline"
                        className="h-8 px-2.5 text-[11px] font-medium text-muted-foreground gap-1 rounded-xl"
                      >
                        <PhoneOff className="h-3 w-3" /> No Number
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="px-5 py-3.5 bg-muted/20 border-t border-border/60 flex items-center justify-between sm:justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {sentCount} of {absentStudents.length} notified
          </span>
          <Button
            type="button"
            size="sm"
            onClick={handleCloseDone}
            className="h-9 px-5 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33]"
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
