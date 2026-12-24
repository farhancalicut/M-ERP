import { ExamSubject, StudentResult, SubjectMark } from "@/types/schema";
import { formatDate } from "@/utils/date";

export interface ExportResultCardPayload {
  madrassaName: string;
  madrassaLocation?: string | undefined;
  academicYearName?: string | undefined;
  studentName: string;
  admissionNo: string;
  rollNumber?: number | null | undefined;
  className?: string | undefined;
  examName: string;
  examType: string;
  examDateLabel: string;
  studentResult: StudentResult;
  rank?: number | undefined;
  subjects: ExamSubject[];
  subjectMarks?: Record<string, SubjectMark> | undefined;
  includeCE?: boolean | undefined;
  maxCEMarks?: number | undefined;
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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 2
): string[] {
  const clean = (text || "").trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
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
  if (lines.length <= maxLines) return lines;

  const trimmed = lines.slice(0, maxLines);
  let last = trimmed[maxLines - 1] || "";
  while (last.length > 1 && ctx.measureText(`${last}...`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  trimmed[maxLines - 1] = `${last}...`;
  return trimmed;
}

function sanitizeFilenamePart(value: string, fallback: string): string {
  const cleaned = (value || "")
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || fallback;
}

function buildResultCardCanvas(payload: ExportResultCardPayload): HTMLCanvasElement {
  const {
    madrassaName,
    madrassaLocation,
    academicYearName,
    studentName,
    admissionNo,
    rollNumber,
    className,
    examName,
    examType,
    examDateLabel,
    studentResult,
    rank,
    subjects,
    subjectMarks,
    includeCE,
    maxCEMarks,
  } = payload;

  const width = 1080;
  const paddingX = 56;
  const contentWidth = width - paddingX * 2;
  const showCE = Boolean(includeCE && maxCEMarks && maxCEMarks > 0);
  const isPassed = studentResult.resultStatus === "PASS";

  // Pre-measure heights for dynamic layout
  const probeCanvas = document.createElement("canvas");
  const probeCtx = probeCanvas.getContext("2d");
  if (!probeCtx) {
    throw new Error("Canvas is not supported in this browser.");
  }

  probeCtx.font = "bold 36px Inter, system-ui, -apple-system, sans-serif";
  const madrassaLines = wrapText(probeCtx, madrassaName || "Madrassa", contentWidth - 230, 2);
  const headerHeight = 128 + Math.max(0, madrassaLines.length - 1) * 44;

  const studentCardHeight = 166;
  const kpiHeight = 118;
  const tableHeaderHeight = 52;
  const rowHeight = 56;
  const rowsCount = Math.max(1, subjects.length);
  const tableHeight = tableHeaderHeight + rowsCount * rowHeight;

  const hasPromoBanner = studentResult.isPromoted !== undefined;
  const hasFailNote = studentResult.failedSubjects.length > 0;
  const hasRemark = Boolean(studentResult.remark && studentResult.remark.trim().length > 0);
  const calloutParts = [
    hasFailNote ? 68 : 0,
    hasRemark ? 68 : 0,
    hasPromoBanner ? 58 : 0,
  ].filter((h) => h > 0);
  const calloutHeight =
    calloutParts.reduce((sum, h) => sum + h, 0) +
    Math.max(0, calloutParts.length - 1) * 12;

  const footerHeight = 68;
  const totalHeight =
    headerHeight +
    32 +
    studentCardHeight +
    24 +
    kpiHeight +
    28 +
    40 + // Section heading
    tableHeight +
    (calloutHeight > 0 ? 24 + calloutHeight : 0) +
    32 +
    footerHeight;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas is not supported in this browser.");
  }
  ctx.scale(scale, scale);

  // Page Background
  ctx.fillStyle = "#FAF8F5";
  ctx.fillRect(0, 0, width, totalHeight);

  // Subtle Outer Card Border
  drawRoundedRect(ctx, 18, 18, width - 36, totalHeight - 36, 24);
  ctx.strokeStyle = "#E3DED4";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header Banner
  ctx.fillStyle = "#473C33";
  ctx.fillRect(0, 0, width, headerHeight);

  // Accent Strip
  ctx.fillStyle = "#ABC270";
  ctx.fillRect(0, headerHeight - 8, width, 8);

  // Top Subtitle
  ctx.fillStyle = "#ABC270";
  ctx.font = "bold 16px Inter, system-ui, -apple-system, sans-serif";
  const topLabel = academicYearName
    ? `EXAMINATION REPORT CARD  •  ${academicYearName.toUpperCase()}`
    : "EXAMINATION REPORT CARD";
  ctx.fillText(topLabel, paddingX, 44);

  // Madrassa Name
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 36px Inter, system-ui, -apple-system, sans-serif";
  madrassaLines.forEach((line, idx) => {
    ctx.fillText(line, paddingX, 88 + idx * 44);
  });

  if (madrassaLocation) {
    ctx.fillStyle = "#E7E2D8";
    ctx.font = "500 15px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(madrassaLocation, paddingX, 88 + madrassaLines.length * 44 - 14);
  }

  // Status Pill on Top Right
  const statusLabel = isPassed ? "PASSED" : "NEEDS ATTENTION";
  ctx.font = "bold 16px Inter, system-ui, -apple-system, sans-serif";
  const pillWidth = Math.max(136, ctx.measureText(statusLabel).width + 44);
  const pillX = width - paddingX - pillWidth;
  const pillY = Math.round((headerHeight - 46) / 2);
  drawRoundedRect(ctx, pillX, pillY, pillWidth, 42, 21);
  ctx.fillStyle = isPassed ? "#ABC270" : "#FDA769";
  ctx.fill();
  ctx.fillStyle = isPassed ? "#2D251E" : "#3B1D0A";
  const labelW = ctx.measureText(statusLabel).width;
  ctx.fillText(statusLabel, pillX + (pillWidth - labelW) / 2, pillY + 27);

  // Student & Exam Info Card
  let cursorY = headerHeight + 32;
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, studentCardHeight, 18);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E3DED4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const colLeftX = paddingX + 28;
  const colRightX = paddingX + Math.round(contentWidth * 0.56);
  const colLeftMaxW = colRightX - colLeftX - 24;
  const colRightMaxW = width - paddingX - 28 - colRightX;

  // Row 1: Student Name | Admission No
  ctx.fillStyle = "#78716C";
  ctx.font = "bold 13px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("STUDENT NAME", colLeftX, cursorY + 34);
  ctx.fillText("ADMISSION NO.", colRightX, cursorY + 34);

  ctx.fillStyle = "#1F2937";
  ctx.font = "bold 24px Inter, system-ui, -apple-system, sans-serif";
  const studentNameLine = wrapText(ctx, studentName || "Student", colLeftMaxW, 1)[0] || studentName;
  ctx.fillText(studentNameLine, colLeftX, cursorY + 66);

  ctx.font = "bold 22px Inter, system-ui, -apple-system, sans-serif";
  const admText =
    typeof rollNumber === "number" && Number.isInteger(rollNumber) && rollNumber >= 1
      ? `Roll #${rollNumber}  •  ${admissionNo || "—"}`
      : admissionNo || "—";
  const admLine = wrapText(ctx, admText, colRightMaxW, 1)[0] || "—";
  ctx.fillText(admLine, colRightX, cursorY + 66);

  // Divider inside student box
  ctx.strokeStyle = "#F0ECE3";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(paddingX + 24, cursorY + 88);
  ctx.lineTo(width - paddingX - 24, cursorY + 88);
  ctx.stroke();

  // Row 2: Examination | Class
  ctx.fillStyle = "#78716C";
  ctx.font = "bold 13px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("EXAMINATION", colLeftX, cursorY + 114);
  ctx.fillText("CLASS", colRightX, cursorY + 114);

  ctx.fillStyle = "#2D251E";
  ctx.font = "bold 20px Inter, system-ui, -apple-system, sans-serif";
  const examMeta = `${examName} (${examType} • ${examDateLabel})`;
  const examLine = wrapText(ctx, examMeta, colLeftMaxW, 1)[0] || examName;
  ctx.fillText(examLine, colLeftX, cursorY + 144);

  const classText =
    rank && isPassed
      ? `${className || "—"}  •  Rank #${rank}`
      : className || "—";
  const classLine = wrapText(ctx, classText, colRightMaxW, 1)[0] || "—";
  ctx.fillText(classLine, colRightX, cursorY + 144);

  // 4 Summary KPI Boxes
  cursorY += studentCardHeight + 24;
  const kpiGap = 16;
  const kpiW = (contentWidth - kpiGap * 3) / 4;
  const kpis = [
    {
      label: "TOTAL MARKS",
      value: `${studentResult.obtainedMarks} / ${studentResult.totalMarks}`,
      bg: "#FFFFFF",
      border: "#E3DED4",
      labelColor: "#78716C",
      valColor: "#1F2937",
    },
    {
      label: "PERCENTAGE",
      value: `${studentResult.percentage}%`,
      bg: "#FFFFFF",
      border: "#E3DED4",
      labelColor: "#78716C",
      valColor: "#1F2937",
    },
    {
      label: "GRADE",
      value: studentResult.grade || "—",
      bg: "#F1F5E6",
      border: "#C7D89E",
      labelColor: "#473C33",
      valColor: "#3F5317",
    },
    {
      label: "RESULT",
      value: isPassed ? "PASS" : "FAIL",
      bg: isPassed ? "#EBF5DF" : "#FFF1E6",
      border: isPassed ? "#ABC270" : "#FDA769",
      labelColor: isPassed ? "#3F5317" : "#9A3412",
      valColor: isPassed ? "#2D4A0F" : "#C2410C",
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = paddingX + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, x, cursorY, kpiW, kpiHeight, 16);
    ctx.fillStyle = kpi.bg;
    ctx.fill();
    ctx.strokeStyle = kpi.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = kpi.labelColor;
    ctx.font = "bold 13px Inter, system-ui, -apple-system, sans-serif";
    const lw = ctx.measureText(kpi.label).width;
    ctx.fillText(kpi.label, x + (kpiW - lw) / 2, cursorY + 40);

    ctx.fillStyle = kpi.valColor;
    ctx.font = "bold 28px Inter, system-ui, -apple-system, sans-serif";
    const vw = ctx.measureText(kpi.value).width;
    ctx.fillText(kpi.value, x + (kpiW - vw) / 2, cursorY + 84);
  });

  // Subject-wise Section Heading
  cursorY += kpiHeight + 28;
  ctx.fillStyle = "#473C33";
  ctx.font = "bold 18px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("SUBJECT-WISE MARKS", paddingX, cursorY + 22);
  cursorY += 40;

  // Marks Table Container
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, tableHeight, 16);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = "#E3DED4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Clip inner table rows to rounded frame
  ctx.save();
  drawRoundedRect(ctx, paddingX, cursorY, contentWidth, tableHeight, 16);
  ctx.clip();

  // Table Header Row
  ctx.fillStyle = "#EDE8DF";
  ctx.fillRect(paddingX, cursorY, contentWidth, tableHeaderHeight);

  const colSubjectX = paddingX + 24;
  const col1X = paddingX + (showCE ? 500 : 510);
  const col2X = paddingX + (showCE ? 670 : 655);
  const col3X = paddingX + (showCE ? 810 : 790);
  const colStatusRightX = width - paddingX - 24;

  ctx.fillStyle = "#473C33";
  ctx.font = "bold 14px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("SUBJECT", colSubjectX, cursorY + 32);
  if (showCE) {
    ctx.fillText("EXAM", col1X, cursorY + 32);
    ctx.fillText("CE", col2X, cursorY + 32);
  } else {
    ctx.fillText("OBTAINED", col1X, cursorY + 32);
    ctx.fillText("MAX", col2X, cursorY + 32);
    ctx.fillText("PASS", col3X, cursorY + 32);
  }
  const stHeader = "STATUS";
  ctx.fillText(stHeader, colStatusRightX - ctx.measureText(stHeader).width, cursorY + 32);

  let rowY = cursorY + tableHeaderHeight;

  if (subjects.length === 0) {
    ctx.fillStyle = "#78716C";
    ctx.font = "500 17px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("Subject breakdown is not configured for this exam.", colSubjectX, rowY + 34);
  } else {
    subjects.forEach((sub, idx) => {
      const m = subjectMarks?.[sub.subjectName];
      const isAbsent = Boolean(m?.absent);
      const isFailed = studentResult.failedSubjects.includes(sub.subjectName);

      if (isFailed) {
        ctx.fillStyle = "#FFF5EE";
        ctx.fillRect(paddingX, rowY, contentWidth, rowHeight);
      } else if (idx % 2 === 1) {
        ctx.fillStyle = "#FAF8F5";
        ctx.fillRect(paddingX, rowY, contentWidth, rowHeight);
      }

      // Row divider
      ctx.strokeStyle = "#EFECE5";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(paddingX, rowY);
      ctx.lineTo(paddingX + contentWidth, rowY);
      ctx.stroke();

      // Subject Name
      ctx.fillStyle = "#1F2937";
      ctx.font = "600 18px Inter, system-ui, -apple-system, sans-serif";
      const subText = wrapText(ctx, sub.subjectName, col1X - colSubjectX - 20, 1)[0] || sub.subjectName;
      ctx.fillText(subText, colSubjectX, rowY + 34);

      if (showCE) {
        const examScoreText = isAbsent
          ? "AB"
          : m?.marksObtained !== null && m?.marksObtained !== undefined
            ? `${m.marksObtained} / ${sub.totalMarks}`
            : `— / ${sub.totalMarks}`;
        const ceScoreText = isAbsent
          ? "—"
          : m?.ceMarksObtained !== null && m?.ceMarksObtained !== undefined
            ? `${m.ceMarksObtained} / ${maxCEMarks}`
            : `— / ${maxCEMarks}`;

        ctx.fillStyle = isFailed ? "#C2410C" : "#1F2937";
        ctx.font = "bold 17px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText(examScoreText, col1X, rowY + 34);

        ctx.fillStyle = "#475569";
        ctx.font = "600 17px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText(ceScoreText, col2X, rowY + 34);
      } else {
        const obtainedText = isAbsent
          ? "AB"
          : m?.marksObtained !== null && m?.marksObtained !== undefined
            ? String(m.marksObtained)
            : "—";

        ctx.fillStyle = isFailed ? "#C2410C" : "#1F2937";
        ctx.font = "bold 18px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText(obtainedText, col1X, rowY + 34);

        ctx.fillStyle = "#57534E";
        ctx.font = "500 17px Inter, system-ui, -apple-system, sans-serif";
        ctx.fillText(String(sub.totalMarks), col2X, rowY + 34);
        ctx.fillText(String(sub.passMarks), col3X, rowY + 34);
      }

      const rowStatus = isAbsent ? "ABSENT" : isFailed ? "FAIL" : "PASS";
      ctx.fillStyle = isAbsent ? "#B45309" : isFailed ? "#C2410C" : "#3F6212";
      ctx.font = "bold 15px Inter, system-ui, -apple-system, sans-serif";
      const rsw = ctx.measureText(rowStatus).width;
      ctx.fillText(rowStatus, colStatusRightX - rsw, rowY + 34);

      rowY += rowHeight;
    });
  }

  ctx.restore();

  // Promotion / Failed Subjects / Teacher Remark Callout Banners
  cursorY += tableHeight;
  let hasDrawnCallout = false;
  if (hasFailNote) {
    cursorY += 24;
    hasDrawnCallout = true;
    drawRoundedRect(ctx, paddingX, cursorY, contentWidth, 68, 14);
    ctx.fillStyle = "#FFF4EC";
    ctx.fill();
    ctx.strokeStyle = "#FDBA74";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#C2410C";
    ctx.font = "bold 14px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("NEEDS IMPROVEMENT IN:", paddingX + 20, cursorY + 26);

    ctx.fillStyle = "#431407";
    ctx.font = "600 16px Inter, system-ui, -apple-system, sans-serif";
    const failList = wrapText(ctx, studentResult.failedSubjects.join(", "), contentWidth - 40, 1)[0] || "";
    ctx.fillText(failList, paddingX + 20, cursorY + 50);
    cursorY += 68;
  }

  if (hasRemark && studentResult.remark) {
    cursorY += hasDrawnCallout ? 12 : 24;
    hasDrawnCallout = true;
    drawRoundedRect(ctx, paddingX, cursorY, contentWidth, 68, 14);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "#D6D0C4";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#57534E";
    ctx.font = "bold 13px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("TEACHER'S REMARK:", paddingX + 20, cursorY + 25);

    ctx.fillStyle = "#1F2937";
    ctx.font = "600 16px Inter, system-ui, -apple-system, sans-serif";
    const remarkLine = wrapText(ctx, studentResult.remark, contentWidth - 40, 1)[0] || studentResult.remark;
    ctx.fillText(remarkLine, paddingX + 20, cursorY + 50);
    cursorY += 68;
  }

  if (hasPromoBanner) {
    cursorY += hasDrawnCallout ? 12 : 24;
    const promoOk = studentResult.isPromoted === true;
    drawRoundedRect(ctx, paddingX, cursorY, contentWidth, 58, 14);
    ctx.fillStyle = promoOk ? "#EEF5DF" : "#FFF4EC";
    ctx.fill();
    ctx.strokeStyle = promoOk ? "#ABC270" : "#FDA769";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = promoOk ? "#3F5317" : "#C2410C";
    ctx.font = "bold 18px Inter, system-ui, -apple-system, sans-serif";
    const promoText = promoOk
      ? "ANNUAL RESULT: PROMOTED TO NEXT CLASS"
      : "ANNUAL RESULT: RETAINED IN CURRENT CLASS";
    const pw = ctx.measureText(promoText).width;
    ctx.fillText(promoText, paddingX + (contentWidth - pw) / 2, cursorY + 36);
    cursorY += 58;
  }

  // Footer
  const footerY = totalHeight - 28;
  ctx.fillStyle = "#78716C";
  ctx.font = "500 14px Inter, system-ui, -apple-system, sans-serif";
  ctx.fillText("Generated via HikmaERP", paddingX, footerY);

  const generatedOn = `Downloaded: ${formatDate(new Date())}`;
  const gw = ctx.measureText(generatedOn).width;
  ctx.fillText(generatedOn, width - paddingX - gw, footerY);

  return canvas;
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string) {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
  const link = document.createElement("a");
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadResultCardAsJpg(payload: ExportResultCardPayload): void {
  const canvas = buildResultCardCanvas(payload);
  const studentPart = sanitizeFilenamePart(payload.studentName, "Student");
  const examPart = sanitizeFilenamePart(payload.examName, "Exam");
  triggerCanvasDownload(canvas, `${studentPart}_${examPart}_Result.jpg`);
}

export async function shareResultCardAsJpg(
  payload: ExportResultCardPayload
): Promise<"shared" | "downloaded" | "cancelled"> {
  const canvas = buildResultCardCanvas(payload);
  const studentPart = sanitizeFilenamePart(payload.studentName, "Student");
  const examPart = sanitizeFilenamePart(payload.examName, "Exam");
  const filename = `${studentPart}_${examPart}_Result.jpg`;

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.95)
  );

  if (
    blob &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    const file = new File([blob], filename, { type: "image/jpeg" });
    const canShareFiles =
      typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

    if (canShareFiles) {
      try {
        await navigator.share({
          files: [file],
          title: `${payload.studentName} — ${payload.examName}`,
          text: `${payload.madrassaName} | ${payload.examName} Result: ${payload.studentResult.percentage}% (${payload.studentResult.grade})`,
        });
        return "shared";
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return "cancelled";
        }
        // Fallback to direct download if browser share fails
      }
    }
  }

  triggerCanvasDownload(canvas, filename);
  return "downloaded";
}

export async function downloadResultCardAsPdf(payload: ExportResultCardPayload): Promise<void> {
  const canvas = buildResultCardCanvas(payload);
  const imgData = canvas.toDataURL("image/jpeg", 0.96);

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;

  const imgRatio = canvas.width / canvas.height;
  let renderW = maxW;
  let renderH = renderW / imgRatio;

  if (renderH > maxH) {
    renderH = maxH;
    renderW = renderH * imgRatio;
  }

  const offsetX = (pageWidth - renderW) / 2;
  const offsetY = margin;

  doc.addImage(imgData, "JPEG", offsetX, offsetY, renderW, renderH);

  const studentPart = sanitizeFilenamePart(payload.studentName, "Student");
  const examPart = sanitizeFilenamePart(payload.examName, "Exam");
  doc.save(`${studentPart}_${examPart}_Result.pdf`);
}
