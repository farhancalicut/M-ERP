import { format } from "date-fns";

export type DateInput =
  | Date
  | number
  | string
  | { toDate?: () => Date; seconds?: number }
  | null
  | undefined;

export function toValidDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "object") {
    if (typeof value.toDate === "function") {
      const d = value.toDate();
      return isNaN(d.getTime()) ? null : d;
    }
    if (typeof value.seconds === "number") {
      const d = new Date(value.seconds * 1000);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

export function formatDate(
  date: DateInput,
  formatStr = "dd/MM/yyyy",
  fallback = "-"
): string {
  const parsed = toValidDate(date);
  if (!parsed) return fallback;
  return format(parsed, formatStr);
}

export function formatDateTime(
  date: DateInput,
  formatStr = "dd/MM/yyyy, hh:mm a",
  fallback = "-"
): string {
  const parsed = toValidDate(date);
  if (!parsed) return fallback;
  return format(parsed, formatStr);
}
