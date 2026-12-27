import { CalendarEventCategory } from "@/types/enums";

export interface CategoryVisualConfig {
  value: CalendarEventCategory;
  label: string;
  shortLabel: string;
  dotClass: string;
  badgeClass: string;
  pillSolidClass: string;
  cellBgClass: string;
  topStripClass: string;
  borderAccentClass: string;
}

export const CALENDAR_CATEGORIES: CategoryVisualConfig[] = [
  {
    value: "MADRASSA_EVENT",
    label: "Madrassa Events",
    shortLabel: "Event",
    dotClass: "bg-[#88A344]",
    badgeClass:
      "bg-[#ABC270]/30 text-[#3B4A18] dark:text-[#ABC270] border-[#ABC270]/60",
    pillSolidClass: "bg-[#8AA647] text-white",
    cellBgClass: "bg-[#ABC270]/22 dark:bg-[#ABC270]/15",
    topStripClass: "bg-[#88A344]",
    borderAccentClass: "border-l-[#88A344]",
  },
  {
    value: "ISLAMIC_DAY",
    label: "Special Islamic Days",
    shortLabel: "Islamic",
    dotClass: "bg-emerald-600",
    badgeClass:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700",
    pillSolidClass: "bg-emerald-600 text-white",
    cellBgClass: "bg-emerald-100/70 dark:bg-emerald-950/35",
    topStripClass: "bg-emerald-600",
    borderAccentClass: "border-l-emerald-600",
  },
  {
    value: "HOLIDAY",
    label: "Madrassa Holidays",
    shortLabel: "Holiday",
    dotClass: "bg-rose-500",
    badgeClass:
      "bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-700",
    pillSolidClass: "bg-rose-500 text-white",
    cellBgClass: "bg-rose-100/75 dark:bg-rose-950/35",
    topStripClass: "bg-rose-500",
    borderAccentClass: "border-l-rose-500",
  },
  {
    value: "SPECIAL_HOLIDAY",
    label: "Special / Emergency Holiday",
    shortLabel: "Special",
    dotClass: "bg-red-600",
    badgeClass:
      "bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300 border-red-300 dark:border-red-700",
    pillSolidClass: "bg-red-600 text-white",
    cellBgClass: "bg-red-100/80 dark:bg-red-950/40",
    topStripClass: "bg-red-600",
    borderAccentClass: "border-l-red-600",
  },
  {
    value: "WORKING_DAY",
    label: "Special Working Day",
    shortLabel: "Working",
    dotClass: "bg-teal-600",
    badgeClass:
      "bg-teal-100 text-teal-900 dark:bg-teal-950/60 dark:text-teal-300 border-teal-300 dark:border-teal-700",
    pillSolidClass: "bg-teal-600 text-white",
    cellBgClass: "bg-teal-100/70 dark:bg-teal-950/35",
    topStripClass: "bg-teal-600",
    borderAccentClass: "border-l-teal-600",
  },
  {
    value: "EXAMINATION",
    label: "Examinations",
    shortLabel: "Exam",
    dotClass: "bg-[#F08A42]",
    badgeClass:
      "bg-[#FDA769]/25 text-[#8A3706] dark:text-[#FDA769] border-[#FDA769]/60",
    pillSolidClass: "bg-[#E8833A] text-white",
    cellBgClass: "bg-[#FDA769]/22 dark:bg-[#FDA769]/18",
    topStripClass: "bg-[#F08A42]",
    borderAccentClass: "border-l-[#F08A42]",
  },
  {
    value: "CELEBRATION",
    label: "Programmes & Celebrations",
    shortLabel: "Programme",
    dotClass: "bg-[#E0A422]",
    badgeClass:
      "bg-[#FEC868]/35 text-[#473C33] dark:text-[#FEC868] border-[#FEC868]/70",
    pillSolidClass: "bg-[#D4971C] text-white",
    cellBgClass: "bg-[#FEC868]/25 dark:bg-[#FEC868]/18",
    topStripClass: "bg-[#E0A422]",
    borderAccentClass: "border-l-[#E0A422]",
  },
  {
    value: "MEETING",
    label: "Meetings",
    shortLabel: "Meeting",
    dotClass: "bg-sky-600",
    badgeClass:
      "bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-300 border-sky-300 dark:border-sky-700",
    pillSolidClass: "bg-sky-600 text-white",
    cellBgClass: "bg-sky-100/70 dark:bg-sky-950/35",
    topStripClass: "bg-sky-600",
    borderAccentClass: "border-l-sky-600",
  },
  {
    value: "OTHER",
    label: "Other Important Events",
    shortLabel: "Other",
    dotClass: "bg-slate-600",
    badgeClass:
      "bg-slate-200/80 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700",
    pillSolidClass: "bg-slate-600 text-white",
    cellBgClass: "bg-slate-200/60 dark:bg-slate-800/45",
    topStripClass: "bg-slate-600",
    borderAccentClass: "border-l-slate-600",
  },
];

export const CATEGORY_CONFIG_MAP: Record<CalendarEventCategory, CategoryVisualConfig> =
  CALENDAR_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.value] = item;
      return acc;
    },
    {} as Record<CalendarEventCategory, CategoryVisualConfig>
  );
