"use client";

export interface AbsentAlertParams {
  madrassaName?: string;
  studentName: string;
  className?: string;
  dateText: string;
}

export interface FeeDueReminderParams {
  madrassaName?: string;
  studentName: string;
  className?: string;
  dueAmount: number;
  academicYearName?: string;
}

export interface FeeReceiptShareParams {
  madrassaName?: string;
  studentName?: string;
  receiptNo: string;
  feeTitle: string;
  amount: number;
  dateText: string;
  paymentMethod?: string;
  status?: string;
}

export interface LoginCredentialsShareParams {
  madrassaName?: string;
  recipientName?: string;
  studentNames?: string;
  loginId: string;
  tempPassword?: string;
  roleLabel?: string;
  appUrl?: string;
}

export interface ExamResultShareParams {
  madrassaName?: string | undefined;
  studentName: string;
  className?: string | undefined;
  examName: string;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  grade: string;
  resultStatus: "PASS" | "FAIL";
  rank?: number | undefined;
  remark?: string | undefined;
}

export interface HomeworkReminderParams {
  madrassaName?: string | undefined;
  studentName: string;
  homeworkTitle: string;
  dueDateText?: string | undefined;
}

const DEFAULT_APP_URL = "https://hikmaerp.vercel.app";
const MAX_WHATSAPP_MESSAGE_LENGTH = 1500;

/**
 * Normalizes a phone number into international digits suitable for `https://wa.me/<digits>`.
 * Defaults 10-digit Indian numbers to country code 91. Returns null if invalid.
 */
export function formatWhatsAppPhone(
  rawMobile: string | null | undefined,
  defaultCountryCode = "91"
): string | null {
  if (!rawMobile) return null;

  let digits = String(rawMobile).replace(/\D/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (digits.length === 10) {
    digits = `${defaultCountryCode}${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return null;
  }

  return digits;
}

function sanitizeWhatsAppText(raw: string): string {
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, MAX_WHATSAPP_MESSAGE_LENGTH);
}

/**
 * Builds a safe WhatsApp Click-to-Chat URL (`https://wa.me/...`).
 * Returns null if the mobile number is invalid or empty.
 */
export function buildWhatsAppUrl(
  rawMobile: string | null | undefined,
  message: string
): string | null {
  const phone = formatWhatsAppPhone(rawMobile);
  if (!phone) return null;

  const cleanText = sanitizeWhatsAppText(message);
  if (!cleanText) return `https://wa.me/${phone}`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(cleanText)}`;
}

/**
 * Opens WhatsApp in a new tab safely with `noopener,noreferrer`.
 * Returns true if a valid URL was opened, false if phone is invalid or blocked.
 */
export function openWhatsAppChat(
  rawMobile: string | null | undefined,
  message: string
): boolean {
  if (typeof window === "undefined") return false;
  const url = buildWhatsAppUrl(rawMobile, message);
  if (!url) return false;

  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (!opened) {
    // Fallback navigation on mobile browsers that block window.open inside async callbacks
    window.location.href = url;
  }
  return true;
}

export function buildAbsentAlertMessage({
  madrassaName,
  studentName,
  className,
  dateText,
}: AbsentAlertParams): string {
  const inst = madrassaName?.trim() || "Madrassa";
  const clsPart = className?.trim() ? ` (${className.trim()})` : "";
  return [
    `*Attendance Alert - ${inst}*`,
    ``,
    `Assalamu Alaikum,`,
    `Your child *${studentName}*${clsPart} was marked *Absent* on *${dateText}*.`,
    ``,
    `If your child is on leave, please inform the class teacher or submit a leave note in HikmaERP.`,
    `App: ${DEFAULT_APP_URL}`,
  ].join("\n");
}

export function buildFeeDueReminderMessage({
  madrassaName,
  studentName,
  className,
  dueAmount,
  academicYearName,
}: FeeDueReminderParams): string {
  const inst = madrassaName?.trim() || "Madrassa";
  const clsPart = className?.trim() ? ` (${className.trim()})` : "";
  const yearPart = academicYearName?.trim() ? ` for ${academicYearName.trim()}` : "";
  const formattedDue = Number(dueAmount || 0).toLocaleString("en-IN");

  return [
    `*Fee Reminder - ${inst}*`,
    ``,
    `Assalamu Alaikum,`,
    `This is a gentle reminder that *${studentName}*${clsPart} has a pending fee balance of *Rs. ${formattedDue}*${yearPart}.`,
    ``,
    `Please check details or pay via HikmaERP: ${DEFAULT_APP_URL}`,
  ].join("\n");
}

export function buildFeeReceiptMessage({
  madrassaName,
  studentName,
  receiptNo,
  feeTitle,
  amount,
  dateText,
  paymentMethod,
  status,
}: FeeReceiptShareParams): string {
  const inst = madrassaName?.trim() || "Madrassa";
  const formattedAmt = Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
  });

  const lines = [
    `*Fee Payment Receipt - ${inst}*`,
    ``,
    `Receipt No: *${receiptNo}*`,
  ];
  if (studentName?.trim()) lines.push(`Student: *${studentName.trim()}*`);
  lines.push(`Fee / Details: ${feeTitle}`);
  lines.push(`Amount Paid: *Rs. ${formattedAmt}*`);
  lines.push(`Date: ${dateText}`);
  if (paymentMethod?.trim()) {
    lines.push(`Method: ${paymentMethod.replace(/_/g, " ")}`);
  }
  if (status?.trim()) {
    lines.push(`Status: ${status === "ACTIVE" ? "PAID" : status}`);
  }
  lines.push(``);
  lines.push(`Thank you.`);
  return lines.join("\n");
}

export function buildLoginCredentialsMessage({
  madrassaName,
  recipientName,
  studentNames,
  loginId,
  tempPassword,
  roleLabel = "Parent",
  appUrl = DEFAULT_APP_URL,
}: LoginCredentialsShareParams): string {
  const inst = madrassaName?.trim() || "HikmaERP";
  const lines = [`*${inst} — ${roleLabel} Login Details*`, ``];
  if (recipientName?.trim()) lines.push(`Name: ${recipientName.trim()}`);
  if (studentNames?.trim()) lines.push(`Student(s): ${studentNames.trim()}`);
  lines.push(`App Link: ${appUrl}`);
  lines.push(`Login ID: ${loginId}`);
  if (tempPassword?.trim()) {
    lines.push(`Temporary Password: *${tempPassword.trim()}*`);
    lines.push(``);
    lines.push(`Open the app link above and sign in with these details to activate your account and set your password.`);
  } else {
    lines.push(``);
    lines.push(`Open the app link above to sign in. Use "Forgot password?" on the login screen if you need to reset your password.`);
  }
  return lines.join("\n");
}

export function buildExamResultMessage({
  madrassaName,
  studentName,
  className,
  examName,
  obtainedMarks,
  totalMarks,
  percentage,
  grade,
  resultStatus,
  rank,
  remark,
}: ExamResultShareParams): string {
  const inst = madrassaName?.trim() || "Madrassa";
  const clsPart = className?.trim() ? ` (${className.trim()})` : "";
  const lines = [
    `*Exam Result - ${inst}*`,
    ``,
    `Assalamu Alaikum,`,
    `Result for *${studentName}*${clsPart} in *${examName}*:`,
    `• Marks: *${obtainedMarks} / ${totalMarks}* (${percentage}%)`,
    `• Grade: *${grade}*`,
    `• Result: *${resultStatus === "PASS" ? "PASSED" : "NEEDS ATTENTION"}*`,
  ];
  if (resultStatus === "PASS" && rank && rank > 0) {
    lines.push(`• Class Rank: *#${rank}*`);
  }
  if (remark?.trim()) {
    lines.push(`• Teacher Remark: ${remark.trim()}`);
  }
  lines.push(``);
  lines.push(`View & download full report card on HikmaERP: ${DEFAULT_APP_URL}`);
  return lines.join("\n");
}

export function buildHomeworkReminderMessage({
  madrassaName,
  studentName,
  homeworkTitle,
  dueDateText,
}: HomeworkReminderParams): string {
  const inst = madrassaName?.trim() || "Madrassa";
  const lines = [
    `*Homework Reminder - ${inst}*`,
    ``,
    `Assalamu Alaikum,`,
    `This is a gentle reminder for *${studentName}* regarding the homework: *${homeworkTitle}*.`,
  ];
  if (dueDateText && dueDateText !== "-") {
    lines.push(`Due Date: *${dueDateText}*`);
  }
  lines.push(``);
  lines.push(`Please complete and submit it on HikmaERP: ${DEFAULT_APP_URL}`);
  return lines.join("\n");
}
