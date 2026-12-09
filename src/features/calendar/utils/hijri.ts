export interface HijriDateInfo {
  day: number;
  month: number; // 1-12
  year: number;
  monthName: string;
  shortMonthName: string;
  compactMonthName: string; // ultra-compact 3-char code for narrow mobile cells
  formatted: string; // e.g. "22 Jumada al-Thani 1448 AH"
  shortFormatted: string; // e.g. "22 Jum II"
}

export interface IslamicOccasion {
  key: string; // `${month}-${day}`
  title: string;
  description: string;
}

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Ula",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhul Qa'dah",
  "Dhul Hijjah",
] as const;

export const HIJRI_SHORT_MONTHS = [
  "Muh",
  "Saf",
  "Rab I",
  "Rab II",
  "Jum I",
  "Jum II",
  "Raj",
  "Sha",
  "Ram",
  "Shaw",
  "Dhu Q",
  "Dhu H",
] as const;

export const HIJRI_COMPACT_MONTHS = [
  "Muh",
  "Saf",
  "Rb1",
  "Rb2",
  "Jm1",
  "Jm2",
  "Raj",
  "Shb",
  "Ram",
  "Shw",
  "DhQ",
  "DhH",
] as const;

export const ISLAMIC_OCCASIONS: Record<string, IslamicOccasion> = {
  "1-1": {
    key: "1-1",
    title: "Islamic New Year",
    description: "1st of Muharram — Beginning of the new Hijri year.",
  },
  "1-10": {
    key: "1-10",
    title: "Day of Ashura",
    description: "10th of Muharram — Recommended day of fasting and reflection.",
  },
  "3-12": {
    key: "3-12",
    title: "Rabi' al-Awwal 12",
    description: "12th of Rabi' al-Awwal — Commemorating the birth of Prophet Muhammad (PBUH).",
  },
  "7-27": {
    key: "7-27",
    title: "Isra & Mi'raj",
    description: "27th of Rajab — The Night Journey and Ascension.",
  },
  "8-15": {
    key: "8-15",
    title: "15th Sha'ban (Shab-e-Barat)",
    description: "15th of Sha'ban — Night of forgiveness and prayer.",
  },
  "9-1": {
    key: "9-1",
    title: "First Day of Ramadan",
    description: "1st of Ramadan — Beginning of the blessed month of fasting.",
  },
  "9-27": {
    key: "9-27",
    title: "Laylat al-Qadr (27th Night)",
    description: "27th of Ramadan — Night of Decree observed during the last ten nights.",
  },
  "10-1": {
    key: "10-1",
    title: "Eid al-Fitr",
    description: "1st of Shawwal — Festival of breaking the fast.",
  },
  "12-9": {
    key: "12-9",
    title: "Day of Arafah",
    description: "9th of Dhul Hijjah — Day of Arafah during Hajj pilgrimage.",
  },
  "12-10": {
    key: "12-10",
    title: "Eid al-Adha",
    description: "10th of Dhul Hijjah — Festival of Sacrifice.",
  },
};

const islamicFormatter = (() => {
  try {
    return new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return null;
  }
})();

/**
 * Deterministic Kuwaiti/tabular Islamic fallback if an environment lacks islamic-umalqura Intl support.
 */
function fallbackGregorianToHijri(utcDate: Date): { day: number; month: number; year: number } {
  const day = utcDate.getUTCDate();
  const month = utcDate.getUTCMonth();
  const year = utcDate.getUTCFullYear();

  let m = month + 1;
  let y = year;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  let b = 2 - a + Math.floor(a / 4);
  if (y < 1583) b = 0;
  if (y === 1582) {
    if (m > 10) b = -10;
    if (m === 10) {
      b = 0;
      if (day > 4) b = -10;
    }
  }
  const jd =
    Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;

  const iyear = 10631 / 30;
  const epochastro = 1948084;
  const shift1 = 8.01 / 60;
  let z = jd - epochastro;
  const cyc = Math.floor(z / 10631);
  z = z - 10631 * cyc;
  const j = Math.floor((z - shift1) / iyear);
  const iy = 30 * cyc + j;
  z = z - Math.floor(j * iyear + shift1);
  let im = Math.floor((z + 28.5001) / 29.5);
  if (im === 13) im = 12;
  const id = z - Math.floor(29.5001 * im - 29);

  return { day: Math.max(1, id), month: Math.min(12, Math.max(1, im)), year: iy };
}

/**
 * Converts a local calendar Date to a HijriDateInfo using Umm al-Qura calendar
 * with an optional moon-sighting day offset (-3 to +3).
 */
export function getHijriDate(date: Date, hijriOffset: number = 0): HijriDateInfo {
  const safeOffset = Math.max(-3, Math.min(3, Math.trunc(hijriOffset || 0)));
  const utcDate = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + safeOffset)
  );

  let day = 1;
  let month = 1;
  let year = 1448;

  if (islamicFormatter) {
    try {
      const parts = islamicFormatter.formatToParts(utcDate);
      const dPart = parts.find((p) => p.type === "day")?.value;
      const mPart = parts.find((p) => p.type === "month")?.value;
      const yPart = parts.find((p) => p.type === "year")?.value;
      if (dPart && mPart && yPart) {
        day = parseInt(dPart, 10);
        month = parseInt(mPart, 10);
        year = parseInt(yPart, 10);
      } else {
        const fb = fallbackGregorianToHijri(utcDate);
        day = fb.day;
        month = fb.month;
        year = fb.year;
      }
    } catch {
      const fb = fallbackGregorianToHijri(utcDate);
      day = fb.day;
      month = fb.month;
      year = fb.year;
    }
  } else {
    const fb = fallbackGregorianToHijri(utcDate);
    day = fb.day;
    month = fb.month;
    year = fb.year;
  }

  const monthIndex = Math.min(11, Math.max(0, month - 1));
  const monthName = HIJRI_MONTHS[monthIndex] ?? "Muharram";
  const shortMonthName = HIJRI_SHORT_MONTHS[monthIndex] ?? "Muh";
  const compactMonthName = HIJRI_COMPACT_MONTHS[monthIndex] ?? "Muh";

  return {
    day,
    month,
    year,
    monthName,
    shortMonthName,
    compactMonthName,
    formatted: `${day} ${monthName} ${year} AH`,
    shortFormatted: `${day} ${shortMonthName}`,
  };
}

export function getIslamicOccasion(hijri: HijriDateInfo): IslamicOccasion | null {
  return ISLAMIC_OCCASIONS[`${hijri.month}-${hijri.day}`] || null;
}

/**
 * Returns the Hijri month span label for a Gregorian month (e.g. "Jumada al-Thani – Rajab 1448 AH").
 */
export function getHijriMonthSpanLabel(year: number, monthIndex: number, hijriOffset: number = 0): string {
  const firstDay = getHijriDate(new Date(year, monthIndex, 1), hijriOffset);
  const lastDay = getHijriDate(new Date(year, monthIndex + 1, 0), hijriOffset);

  if (firstDay.month === lastDay.month && firstDay.year === lastDay.year) {
    return `${firstDay.monthName} ${firstDay.year} AH`;
  }
  if (firstDay.year === lastDay.year) {
    return `${firstDay.monthName} – ${lastDay.monthName} ${firstDay.year} AH`;
  }
  return `${firstDay.monthName} ${firstDay.year} – ${lastDay.monthName} ${lastDay.year} AH`;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map((n) => parseInt(n, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}
