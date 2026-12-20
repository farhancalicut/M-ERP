"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Class, Exam, ExamSubject } from "@/types/schema";
import { formatDate } from "@/utils/date";
import { formatTime12h } from "@/features/timetable/services/timetableService";
import { CalendarDays, Clock, Download } from "lucide-react";
import { toast } from "sonner";

interface ExamScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exam: Exam | null;
  classes?: Class[];
  madrassaName?: string | undefined;
  restrictClassId?: string | undefined;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function ExamScheduleDialog({
  open,
  onOpenChange,
  exam,
  classes = [],
  madrassaName,
  restrictClassId,
}: ExamScheduleDialogProps) {
  const availableClassIds = useMemo(() => {
    if (!exam) return [];
    if (restrictClassId) return [restrictClassId];
    return exam.classIds || [];
  }, [exam, restrictClassId]);

  const [selectedClassId, setSelectedClassId] = useState<string>("");

  useEffect(() => {
    if (availableClassIds.length > 0 && (!selectedClassId || !availableClassIds.includes(selectedClassId))) {
      setSelectedClassId(availableClassIds[0] || "");
    }
  }, [availableClassIds, selectedClassId]);

  if (!exam) return null;

  const activeClassId = selectedClassId || availableClassIds[0] || "";
  const className =
    classes.find((c) => c.id === activeClassId)?.name || activeClassId || "Class";

  const subjects: ExamSubject[] = (
    exam.classSubjects?.[activeClassId] ||
    exam.subjects ||
    []
  )
    .slice()
    .sort((a, b) => {
      if (a.examDate && b.examDate) return a.examDate.localeCompare(b.examDate);
      if (a.examDate) return -1;
      if (b.examDate) return 1;
      return 0;
    });

  const showCE = Boolean(exam.includeCE && exam.maxCEMarks && exam.maxCEMarks > 0);

  const handleDownloadJpg = () => {
    try {
      const width = 1080;
      const paddingX = 56;
      const contentWidth = width - paddingX * 2;
      const headerHeight = 144;
      const tableHeaderH = 52;
      const rowH = 62;
      const rowsCount = Math.max(1, subjects.length);
      const totalHeight = headerHeight + 36 + tableHeaderH + rowsCount * rowH + 80;

      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = totalHeight * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported");
      ctx.scale(scale, scale);

      ctx.fillStyle = "#FAF8F5";
      ctx.fillRect(0, 0, width, totalHeight);

      // Header
      ctx.fillStyle = "#473C33";
      ctx.fillRect(0, 0, width, headerHeight);
      ctx.fillStyle = "#ABC270";
      ctx.fillRect(0, headerHeight - 8, width, 8);

      ctx.fillStyle = "#ABC270";
      ctx.font = "bold 15px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText((madrassaName || "MADRASSA").toUpperCase(), paddingX, 42);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 32px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(`${exam.name} — Timetable`, paddingX, 86);

      ctx.fillStyle = "#E7E2D8";
      ctx.font = "600 16px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${className}  •  ${formatDate(exam.startDate)} – ${formatDate(exam.endDate)}`,
        paddingX,
        118
      );

      // Table
      const tableY = headerHeight + 36;
      const tableH = tableHeaderH + rowsCount * rowH;
      drawRoundedRect(ctx, paddingX, tableY, contentWidth, tableH, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E3DED4";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.save();
      drawRoundedRect(ctx, paddingX, tableY, contentWidth, tableH, 16);
      ctx.clip();

      ctx.fillStyle = "#EDE8DF";
      ctx.fillRect(paddingX, tableY, contentWidth, tableHeaderH);

      const colDate = paddingX + 24;
      const colSubject = paddingX + 210;
      const colTime = paddingX + 560;
      const colMax = width - paddingX - 24;

      ctx.fillStyle = "#473C33";
      ctx.font = "bold 14px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("DATE", colDate, tableY + 32);
      ctx.fillText("SUBJECT", colSubject, tableY + 32);
      ctx.fillText("TIME", colTime, tableY + 32);
      const maxHdr = "MAX MARKS";
      ctx.fillText(maxHdr, colMax - ctx.measureText(maxHdr).width, tableY + 32);

      let ry = tableY + tableHeaderH;
      if (subjects.length === 0) {
        ctx.fillStyle = "#78716C";
        ctx.font = "500 17px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText("No subjects configured for this class.", colDate, ry + 38);
      } else {
        subjects.forEach((sub, idx) => {
          if (idx % 2 === 1) {
            ctx.fillStyle = "#FAF8F5";
            ctx.fillRect(paddingX, ry, contentWidth, rowH);
          }
          ctx.strokeStyle = "#EFECE5";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(paddingX, ry);
          ctx.lineTo(paddingX + contentWidth, ry);
          ctx.stroke();

          ctx.fillStyle = "#473C33";
          ctx.font = "bold 17px Inter, system-ui, -apple-system, sans-serif";
          ctx.fillText(sub.examDate ? formatDate(sub.examDate) : "TBA", colDate, ry + 37);

          ctx.fillStyle = "#1F2937";
          ctx.font = "bold 18px Inter, system-ui, -apple-system, sans-serif";
          ctx.fillText(sub.subjectName, colSubject, ry + 37);

          const timeLabel =
            sub.startTime && sub.endTime
              ? `${formatTime12h(sub.startTime)} – ${formatTime12h(sub.endTime)}`
              : sub.startTime
                ? formatTime12h(sub.startTime)
                : "TBA";
          ctx.fillStyle = "#57534E";
          ctx.font = "500 16px Inter, system-ui, -apple-system, sans-serif";
          ctx.fillText(timeLabel, colTime, ry + 37);

          const maxVal = String(sub.totalMarks + (showCE ? exam.maxCEMarks || 0 : 0));
          ctx.fillStyle = "#1F2937";
          ctx.font = "bold 17px Inter, system-ui, -apple-system, sans-serif";
          ctx.fillText(maxVal, colMax - ctx.measureText(maxVal).width, ry + 37);

          ry += rowH;
        });
      }
      ctx.restore();

      ctx.fillStyle = "#78716C";
      ctx.font = "500 14px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText("HikmaERP • Examination Timetable", paddingX, totalHeight - 28);

      const url = canvas.toDataURL("image/jpeg", 0.95);
      const link = document.createElement("a");
      const safeExam = exam.name.replace(/[\\/:*?"<>|\s]+/g, "_");
      const safeClass = className.replace(/[\\/:*?"<>|\s]+/g, "_");
      link.download = `${safeClass}_${safeExam}_Timetable.jpg`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Exam timetable saved as JPG");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download schedule");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            {exam.name} — Exam Schedule
          </DialogTitle>
          <DialogDescription>
            {formatDate(exam.startDate)} – {formatDate(exam.endDate)} · {exam.examType}
          </DialogDescription>
        </DialogHeader>

        {availableClassIds.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {availableClassIds.map((cid) => {
              const name = classes.find((c) => c.id === cid)?.name || cid;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setSelectedClassId(cid)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                    cid === activeClassId
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-muted/40 text-foreground border-border hover:bg-muted"
                  }`}
                >
                  {name}
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-2.5 mt-1">
          {subjects.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground border rounded-xl">
              No subjects configured for {className}.
            </div>
          ) : (
            subjects.map((sub) => (
              <div
                key={sub.subjectName}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl border bg-muted/20"
              >
                <div>
                  <p className="font-bold text-sm text-foreground">{sub.subjectName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Max Marks: {sub.totalMarks + (showCE ? exam.maxCEMarks || 0 : 0)} · Pass:{" "}
                    {sub.passMarks}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="gap-1 font-semibold">
                    <CalendarDays className="h-3 w-3" />
                    {sub.examDate ? formatDate(sub.examDate) : "Date TBA"}
                  </Badge>
                  {(sub.startTime || sub.endTime) && (
                    <Badge variant="secondary" className="gap-1 font-medium">
                      <Clock className="h-3 w-3" />
                      {sub.startTime && sub.endTime
                        ? `${formatTime12h(sub.startTime)} – ${formatTime12h(sub.endTime)}`
                        : formatTime12h(sub.startTime || sub.endTime || "")}
                    </Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t">
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadJpg} className="rounded-xl gap-1.5">
            <Download className="h-4 w-4" />
            Download JPG
          </Button>
          <Button type="button" size="sm" onClick={() => onOpenChange(false)} className="rounded-xl">
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
