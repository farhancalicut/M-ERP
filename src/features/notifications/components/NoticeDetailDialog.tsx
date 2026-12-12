"use client";

import { format } from "date-fns";
import { Calendar, ExternalLink, Megaphone, Paperclip, Pin } from "lucide-react";
import { Notice } from "@/types/schema";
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

function toDisplayDate(value: unknown): Date | null {
  if (!value) return null;
  if (typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  const d = new Date(value as string | number | Date);
  return Number.isNaN(d.getTime()) ? null : d;
}

interface NoticeDetailDialogProps {
  notice: Notice | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NoticeDetailDialog({
  notice,
  open,
  onOpenChange,
}: NoticeDetailDialogProps) {
  if (!notice) return null;

  const publishedDate = toDisplayDate(notice.publishedAt) || toDisplayDate(notice.createdAt);
  const expiryDate = toDisplayDate(notice.expiryDate);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl border-border">
        <DialogHeader className="px-6 py-4 bg-muted/30 border-b border-border/60 text-left space-y-0">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div className="flex items-start gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#FEC868]/20 text-[#855B00] dark:text-[#FEC868] flex items-center justify-center shrink-0">
                <Megaphone className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <DialogTitle className="text-base font-bold text-foreground">
                    Notice Details
                  </DialogTitle>
                  {notice.pinned && (
                    <Badge className="bg-[#FEC868] text-[#473C33] border-0 text-[10px] font-bold px-2 py-0.5 gap-1">
                      <Pin className="h-3 w-3 fill-current" /> Pinned
                    </Badge>
                  )}
                </div>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Announcement from your institution
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div>
            <h3 className="text-lg font-bold text-foreground leading-snug break-words">
              {notice.title}
            </h3>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground font-medium">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#ABC270]" />
                Published: {publishedDate ? format(publishedDate, "dd MMM yyyy") : "Recent"}
              </span>
              {expiryDate && (
                <span>· Valid until {format(expiryDate, "dd MMM yyyy")}</span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-muted/40 border border-border/70 p-4">
            <p className="text-sm text-foreground/95 whitespace-pre-wrap leading-relaxed break-words">
              {notice.description}
            </p>
          </div>

          {notice.attachments && notice.attachments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5" /> Attachments ({notice.attachments.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {notice.attachments.map((file, i) => (
                  <a
                    key={i}
                    href={file.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs bg-muted/60 hover:bg-[#ABC270]/20 text-foreground px-3 py-1.5 rounded-xl border border-border hover:border-[#ABC270]/60 max-w-full transition-colors font-medium"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate max-w-[220px]">{file.fileName}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 bg-muted/20 border-t border-border/60">
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 px-5 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33]"
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
