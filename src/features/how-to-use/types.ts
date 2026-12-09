export type GuideLanguage = "en" | "ml";
export type GuideRole = "MANAGEMENT" | "PRINCIPAL" | "TEACHER" | "PARENT";

export interface BilingualText {
  en: string;
  ml: string;
}

export interface BilingualStep {
  title: BilingualText;
  detail: BilingualText;
}

export interface GuideItem {
  id: string;
  category: BilingualText;
  title: BilingualText;
  menuPath: BilingualText;
  purpose: BilingualText;
  access: BilingualText;
  steps: BilingualStep[];
  expectedResult: BilingualText;
  notes: BilingualText[];
}
