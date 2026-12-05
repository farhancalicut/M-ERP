import { ClassTimetable, TimetableDayKey, TimetableSlot } from "@/types/schema";
import { formatTime12h, TIMETABLE_DAYS } from "@/features/timetable/services/timetableService";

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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

/**
 * Renders the full weekly class timetable onto an HTML5 Canvas and triggers a .jpg download.
 */
export function downloadTimetableAsJpg({
  timetable,
  madrassaName,
  weekendDays = [],
}: {
  timetable: ClassTimetable;
  madrassaName?: string;
  weekendDays?: number[];
}) {
  const weekendSet = new Set(weekendDays);

  // Include all days that have slots OR are not configured as weekend holidays
  const activeDays = TIMETABLE_DAYS.filter((d) => {
    const slots = timetable.days[d.key] || [];
    return slots.length > 0 || !weekendSet.has(d.jsDay);
  });

  const daysToDraw = activeDays.length > 0 ? activeDays : TIMETABLE_DAYS;
  const maxSlots = Math.max(
    1,
    ...daysToDraw.map((d) => (timetable.days[d.key] || []).length)
  );

  const colCount = daysToDraw.length;
  const paddingX = 48;
  const headerHeight = 130;
  const dayHeaderHeight = 52;
  const slotHeight = 104;
  const slotGap = 12;
  const colGap = 14;
  const footerHeight = 52;

  const colWidth = Math.max(195, Math.floor((1560 - paddingX * 2 - colGap * (colCount - 1)) / colCount));
  const width = paddingX * 2 + colWidth * colCount + colGap * (colCount - 1);
  const gridBodyHeight = maxSlots * slotHeight + Math.max(0, maxSlots - 1) * slotGap;
  const height = headerHeight + 28 + dayHeaderHeight + 16 + gridBodyHeight + 28 + footerHeight;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not supported in this browser.");
  }

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = "#FAF8F5";
  ctx.fillRect(0, 0, width, height);

  // Header Banner
  ctx.fillStyle = "#473C33";
  ctx.fillRect(0, 0, width, headerHeight);

  // Green Accent Bar at bottom of header
  ctx.fillStyle = "#ABC270";
  ctx.fillRect(0, headerHeight - 8, width, 8);

  // Header Text
  ctx.fillStyle = "#ABC270";
  ctx.font = "bold 15px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText((madrassaName || "MADRASSA").toUpperCase(), paddingX, 42);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 34px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText(`${timetable.className} — Weekly Timetable`, paddingX, 86);

  // Right side badge in header
  const dateLabel = `Updated: ${new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}`;
  ctx.font = "600 14px Inter, system-ui, -apple-system, sans-serif";
  const badgeW = ctx.measureText(dateLabel).width + 28;
  drawRoundedRect(ctx, width - paddingX - badgeW, 50, badgeW, 34, 10);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fill();
  ctx.fillStyle = "#F5F3EF";
  ctx.fillText(dateLabel, width - paddingX - badgeW + 14, 72);

  // Columns
  const startY = headerHeight + 28;
  daysToDraw.forEach((day, colIdx) => {
    const x = paddingX + colIdx * (colWidth + colGap);
    const slots: TimetableSlot[] = timetable.days[day.key as TimetableDayKey] || [];
    const isWeekend = weekendSet.has(day.jsDay);

    // Day Header Pill
    drawRoundedRect(ctx, x, startY, colWidth, dayHeaderHeight, 12);
    ctx.fillStyle = isWeekend ? "#FFE4E6" : "#ABC270";
    ctx.fill();

    ctx.fillStyle = isWeekend ? "#9F1239" : "#2D251E";
    ctx.font = "bold 17px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(day.label, x + 16, startY + 32);

    ctx.font = "600 12px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillStyle = isWeekend ? "#BE123C" : "#473C33";
    const countTxt = slots.length > 0 ? `${slots.length}p` : isWeekend ? "Off" : "—";
    const countW = ctx.measureText(countTxt).width;
    ctx.fillText(countTxt, x + colWidth - 16 - countW, startY + 31);

    // Slots
    const slotsStartY = startY + dayHeaderHeight + 16;
    if (slots.length === 0) {
      drawRoundedRect(ctx, x, slotsStartY, colWidth, slotHeight, 12);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E3DED4";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#9CA3AF";
      ctx.font = "600 13px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(isWeekend ? "Weekly Holiday" : "No classes", x + 16, slotsStartY + 56);
    } else {
      slots.forEach((slot, idx) => {
        const sy = slotsStartY + idx * (slotHeight + slotGap);
        drawRoundedRect(ctx, x, sy, colWidth, slotHeight, 12);
        ctx.fillStyle = slot.isBreak ? "#FFF8EB" : "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = slot.isBreak ? "#F5D08A" : "#E3DED4";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Left colored accent strip
        drawRoundedRect(ctx, x, sy, 5, slotHeight, 3);
        ctx.fillStyle = slot.isBreak ? "#FEC868" : "#88A344";
        ctx.fill();

        // Time text
        ctx.fillStyle = slot.isBreak ? "#92400E" : "#5A7224";
        ctx.font = "bold 11.5px Inter, system-ui, -apple-system, sans-serif";
        const timeStr = `${formatTime12h(slot.startTime)} – ${formatTime12h(slot.endTime)}`;
        ctx.fillText(timeStr, x + 14, sy + 24);

        // Subject Title
        ctx.fillStyle = "#1F2937";
        ctx.font = "bold 15px Inter, system-ui, -apple-system, sans-serif";
        const lines = wrapText(ctx, slot.subjectName, colWidth - 26);
        lines.forEach((line, li) => {
          ctx.fillText(line, x + 14, sy + 48 + li * 18);
        });

        // Teacher / Room
        const metaParts = [slot.teacherName, slot.room].filter(Boolean);
        if (metaParts.length > 0) {
          ctx.fillStyle = "#6B7280";
          ctx.font = "500 12px Inter, system-ui, -apple-system, sans-serif";
          const metaLine = wrapText(ctx, metaParts.join(" · "), colWidth - 26)[0] || "";
          ctx.fillText(metaLine, x + 14, sy + 90);
        }
      });
    }
  });

  // Footer
  ctx.fillStyle = "#78716C";
  ctx.font = "500 13px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("HikmaERP • Class Timetable", paddingX, height - 20);

  // Trigger Download
  const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
  const link = document.createElement("a");
  const safeName = timetable.className.replace(/[^a-zA-Z0-9_-]+/g, "_");
  link.download = `${safeName}_Timetable.jpg`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
