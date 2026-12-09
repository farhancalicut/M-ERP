"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  HelpCircle,
  Info,
  Languages,
  ListChecks,
  Navigation,
  Search,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { useRole } from "@/features/auth/hooks/useRole";
import { GuideItem, GuideLanguage, GuideRole } from "../types";

const UI_TEXT = {
  en: {
    pageTitle: "How to Use — ERP User Guide",
    pageSubtitle:
      "Complete step-by-step instructions tailored to your role, from first login to daily tasks.",
    roleLabel: "Your Role",
    previewRoleLabel: "Preview Role Guide",
    searchPlaceholder: "Search guides, buttons, or topics...",
    allCategories: "All Topics",
    guidesCount: "guides",
    stepByStepTitle: "Step-by-Step Instructions",
    purposeTitle: "1. Purpose",
    accessTitle: "2. Where to Find It",
    instructionsTitle: "3. Step-by-Step Instructions",
    expectedTitle: "4. Expected Result",
    notesTitle: "5. Important Notes & Tips",
    expandAll: "Expand All",
    collapseAll: "Collapse All",
    previousGuide: "Previous Guide",
    nextGuide: "Next Guide",
    markDone: "Mark as Learned",
    learned: "Learned",
    noResultsTitle: "No matching guides found",
    noResultsDesc: "Try another search keyword or clear your category filter.",
    clearFilters: "Clear Filters",
    loadingGuides: "Loading your role guide...",
    topicListTitle: "Topics",
    stepPrefix: "Step",
    roles: {
      MANAGEMENT: "Management",
      PRINCIPAL: "Principal",
      TEACHER: "Teacher",
      PARENT: "Parent",
    },
  },
  ml: {
    pageTitle: "ഉപയോഗിക്കേണ്ട വിധം — സമ്പൂർണ്ണ ഗൈഡ്",
    pageSubtitle:
      "ആദ്യ ലോഗിൻ മുതൽ ദൈനംദിന കാര്യങ്ങൾ വരെ നിങ്ങളുടെ റോളിനനുസരിച്ചുള്ള ലളിതമായ ഘട്ടം ഘട്ടമായുള്ള നിർദ്ദേശങ്ങൾ.",
    roleLabel: "നിങ്ങളുടെ വിഭാഗം",
    previewRoleLabel: "റോൾ ഗൈഡ് തിരഞ്ഞെടുക്കുക",
    searchPlaceholder: "വിഷയം, പേജ് അല്ലെങ്കിൽ ബട്ടൺ തിരയുക...",
    allCategories: "എല്ലാ വിഷയങ്ങളും",
    guidesCount: "ഗൈഡുകൾ",
    stepByStepTitle: "ഘട്ടം ഘട്ടമായുള്ള നിർദ്ദേശങ്ങൾ",
    purposeTitle: "1. ലക്ഷ്യം (Purpose)",
    accessTitle: "2. എവിടെ കാണാം (Access)",
    instructionsTitle: "3. ചെയ്യേണ്ട ഘട്ടങ്ങൾ (Instructions)",
    expectedTitle: "4. ലഭിക്കുന്ന ഫലം (Expected Result)",
    notesTitle: "5. ശ്രദ്ധിക്കേണ്ട പ്രധാന കാര്യങ്ങൾ",
    expandAll: "എല്ലാം തുറക്കുക",
    collapseAll: "എല്ലാം ചുരുക്കുക",
    previousGuide: "മുൻപത്തെ ഗൈഡ്",
    nextGuide: "അടുത്ത ഗൈഡ്",
    markDone: "പഠിച്ചു കഴിഞ്ഞു",
    learned: "പൂർത്തിയാക്കി",
    noResultsTitle: "തിരച്ചിലിന് അനുയോജ്യമായ ഗൈഡുകൾ കണ്ടെത്തിയില്ല",
    noResultsDesc: "മറ്റൊരു വാക്ക് നൽകി തിരയുകയോ ഫിൽട്ടർ മാറ്റുകയോ ചെയ്യുക.",
    clearFilters: "ഫിൽട്ടർ മാറ്റുക",
    loadingGuides: "ഗൈഡുകൾ ലോഡ് ചെയ്യുന്നു...",
    topicListTitle: "വിഷയങ്ങൾ",
    stepPrefix: "ഘട്ടം",
    roles: {
      MANAGEMENT: "മാനേജ്‌മെന്റ് (Management)",
      PRINCIPAL: "പ്രിൻസിപ്പൽ (Principal)",
      TEACHER: "അധ്യാപകൻ (Teacher)",
      PARENT: "രക്ഷിതാവ് (Parent)",
    },
  },
} as const;

const ROLE_STORAGE_LANG_KEY = "erp_how_to_use_lang";
const LEARNED_STORAGE_KEY = "erp_how_to_use_learned";

async function loadGuidesByRole(guideRole: GuideRole): Promise<GuideItem[]> {
  switch (guideRole) {
    case "MANAGEMENT": {
      const mod = await import("../data/managementGuides");
      return mod.managementGuides;
    }
    case "PRINCIPAL": {
      const mod = await import("../data/principalGuides");
      return mod.principalGuides;
    }
    case "TEACHER": {
      const mod = await import("../data/teacherGuides");
      return mod.teacherGuides;
    }
    case "PARENT": {
      const mod = await import("../data/parentGuides");
      return mod.parentGuides;
    }
  }
}

export function HowToUseClient() {
  const { role, isInitialized } = useRole();

  const [language, setLanguage] = useState<GuideLanguage>("en");
  const [previewRole, setPreviewRole] = useState<GuideRole>("MANAGEMENT");
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [loadingGuides, setLoadingGuides] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [activeGuideId, setActiveGuideId] = useState<string>("");
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>({});
  const [learnedIds, setLearnedIds] = useState<Record<string, boolean>>({});
  const [mobileTopicsOpen, setMobileTopicsOpen] = useState<boolean>(false);

  const activeGuideRole: GuideRole = useMemo(() => {
    if (role === "MANAGEMENT" || role === "PRINCIPAL" || role === "TEACHER" || role === "PARENT") {
      return role;
    }
    return previewRole;
  }, [role, previewRole]);

  // Restore persisted language & learned markers once
  useEffect(() => {
    try {
      const savedLang = localStorage.getItem(ROLE_STORAGE_LANG_KEY);
      if (savedLang === "en" || savedLang === "ml") {
        setLanguage(savedLang);
      }
      const savedLearned = localStorage.getItem(LEARNED_STORAGE_KEY);
      if (savedLearned) {
        const parsed = JSON.parse(savedLearned) as Record<string, boolean>;
        setLearnedIds(parsed);
      }
    } catch {
      // Ignore storage errors safely
    }
  }, []);

  const handleLanguageChange = (nextLang: GuideLanguage) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem(ROLE_STORAGE_LANG_KEY, nextLang);
    } catch {
      // Ignore storage errors safely
    }
  };

  // Lazy-load only the active role's static documentation module
  useEffect(() => {
    if (!isInitialized) return;
    let isCancelled = false;
    setLoadingGuides(true);

    loadGuidesByRole(activeGuideRole)
      .then((loaded) => {
        if (isCancelled) return;
        setGuides(loaded);
        setSelectedCategory("ALL");
        setSearchQuery("");
        const first = loaded[0];
        if (first) {
          setActiveGuideId(first.id);
          const initialExpanded: Record<number, boolean> = {};
          first.steps.forEach((_, idx) => {
            initialExpanded[idx] = true;
          });
          setExpandedSteps(initialExpanded);
        } else {
          setActiveGuideId("");
          setExpandedSteps({});
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingGuides(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeGuideRole, isInitialized]);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const list: { key: string; label: string }[] = [];
    for (const g of guides) {
      if (!seen.has(g.category.en)) {
        seen.add(g.category.en);
        list.push({ key: g.category.en, label: g.category[language] });
      }
    }
    return list;
  }, [guides, language]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guides.filter((g) => {
      const matchesCat = selectedCategory === "ALL" || g.category.en === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;

      const haystack = [
        g.title.en,
        g.title.ml,
        g.category.en,
        g.category.ml,
        g.purpose.en,
        g.purpose.ml,
        g.menuPath.en,
        g.menuPath.ml,
        g.access.en,
        g.access.ml,
        g.expectedResult.en,
        g.expectedResult.ml,
        ...g.steps.flatMap((s) => [s.title.en, s.title.ml, s.detail.en, s.detail.ml]),
        ...g.notes.flatMap((n) => [n.en, n.ml]),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [guides, selectedCategory, searchQuery]);

  // Keep activeGuide aligned with filtered list
  const activeIndex = useMemo(() => {
    const idx = filteredGuides.findIndex((g) => g.id === activeGuideId);
    return idx >= 0 ? idx : 0;
  }, [filteredGuides, activeGuideId]);

  const activeGuide: GuideItem | undefined = filteredGuides[activeIndex];

  const selectGuide = (guide: GuideItem) => {
    setActiveGuideId(guide.id);
    const nextExpanded: Record<number, boolean> = {};
    guide.steps.forEach((_, idx) => {
      nextExpanded[idx] = true;
    });
    setExpandedSteps(nextExpanded);
    setMobileTopicsOpen(false);
  };

  const toggleStep = (index: number) => {
    setExpandedSteps((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const setAllStepsExpanded = (open: boolean) => {
    if (!activeGuide) return;
    const next: Record<number, boolean> = {};
    activeGuide.steps.forEach((_, idx) => {
      next[idx] = open;
    });
    setExpandedSteps(next);
  };

  const toggleLearned = (id: string) => {
    setLearnedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(LEARNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors safely
      }
      return next;
    });
  };

  const t = UI_TEXT[language];
  const learnedCount = useMemo(
    () => guides.filter((g) => learnedIds[g.id]).length,
    [guides, learnedIds]
  );

  if (!isInitialized || loadingGuides) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-[#ABC270]" />
        <p className="text-sm text-muted-foreground">{t.loadingGuides}</p>
      </div>
    );
  }

  const prevGuide = activeIndex > 0 ? filteredGuides[activeIndex - 1] : undefined;
  const nextGuide =
    activeIndex < filteredGuides.length - 1 ? filteredGuides[activeIndex + 1] : undefined;

  const menuBreadcrumbs = activeGuide
    ? activeGuide.menuPath[language]
        .split("->")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="space-y-6 pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#ABC270]/15 px-3 py-1 text-xs font-semibold text-[#473C33] dark:text-[#ABC270]">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>
                {role === "SUPER_ADMIN" ? t.previewRoleLabel : t.roleLabel}:{" "}
                <strong>{t.roles[activeGuideRole]}</strong>
              </span>
              <span className="opacity-50">•</span>
              <span>
                {learnedCount}/{guides.length} {t.learned}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {t.pageTitle}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">{t.pageSubtitle}</p>
          </div>

          {/* Language Switcher + Optional Super Admin Preview */}
          <div className="flex flex-wrap items-center gap-3">
            {role === "SUPER_ADMIN" && (
              <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-background p-1">
                {(["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT"] as GuideRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setPreviewRole(r)}
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      previewRole === r
                        ? "bg-[#473C33] text-white dark:bg-[#FEC868] dark:text-[#473C33]"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {r === "MANAGEMENT"
                      ? "Mgmt"
                      : r === "PRINCIPAL"
                        ? "Principal"
                        : r === "TEACHER"
                          ? "Teacher"
                          : "Parent"}
                  </button>
                ))}
              </div>
            )}

            <div
              className="inline-flex items-center gap-1 rounded-2xl border border-border bg-muted/50 p-1"
              role="group"
              aria-label="Language switcher"
            >
              <span className="pl-2 pr-1 text-muted-foreground">
                <Languages className="h-4 w-4" />
              </span>
              <button
                type="button"
                onClick={() => handleLanguageChange("en")}
                className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all ${
                  language === "en"
                    ? "bg-[#ABC270] text-[#473C33] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange("ml")}
                className={`rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-all ${
                  language === "ml"
                    ? "bg-[#ABC270] text-[#473C33] shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                മലയാളം
              </button>
            </div>
          </div>
        </div>

        {/* Search + Category Pills */}
        <div className="mt-5 pt-5 border-t border-border/70 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-2xl border border-border bg-background pl-10 pr-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#ABC270]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                selectedCategory === "ALL"
                  ? "bg-[#473C33] text-white dark:bg-[#FEC868] dark:text-[#473C33]"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {t.allCategories} ({guides.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat.key
                    ? "bg-[#473C33] text-white dark:bg-[#FEC868] dark:text-[#473C33]"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Empty Search Result */}
      {filteredGuides.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center space-y-3">
          <BookOpen className="h-10 w-10 mx-auto text-muted-foreground/60" />
          <h2 className="text-lg font-semibold text-foreground">{t.noResultsTitle}</h2>
          <p className="text-sm text-muted-foreground">{t.noResultsDesc}</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategory("ALL");
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#ABC270] px-4 py-2 text-sm font-semibold text-[#473C33] hover:opacity-90"
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Mobile Topic Drawer Toggle */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTopicsOpen((v) => !v)}
              className="w-full flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground shadow-sm"
            >
              <span className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-[#ABC270]" />
                {t.topicListTitle} ({activeIndex + 1}/{filteredGuides.length})
              </span>
              {mobileTopicsOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          </div>

          {/* Left Navigation List */}
          <aside
            className={`lg:col-span-4 xl:col-span-4 space-y-2 ${
              mobileTopicsOpen ? "block" : "hidden lg:block"
            }`}
          >
            <div className="rounded-3xl border border-border bg-card p-3 shadow-sm space-y-1.5">
              <div className="px-3 py-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span>{t.topicListTitle}</span>
                <span>
                  {filteredGuides.length} {t.guidesCount}
                </span>
              </div>

              <div className="space-y-1.5 max-h-[68vh] overflow-y-auto pr-1">
                {filteredGuides.map((guide, index) => {
                  const isActive = activeGuide?.id === guide.id;
                  const isDone = Boolean(learnedIds[guide.id]);

                  return (
                    <button
                      key={guide.id}
                      type="button"
                      onClick={() => selectGuide(guide)}
                      className={`w-full text-left rounded-2xl p-3 transition-all border ${
                        isActive
                          ? "bg-[#ABC270]/15 border-[#ABC270] shadow-xs"
                          : "bg-transparent border-transparent hover:bg-muted/60"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                            isActive
                              ? "bg-[#ABC270] text-[#473C33]"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-muted-foreground truncate">
                              {guide.category[language]}
                            </span>
                            {isDone && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#ABC270]" />
                            )}
                          </div>
                          <p
                            className={`text-sm font-semibold leading-snug mt-0.5 ${
                              isActive ? "text-foreground" : "text-foreground/85"
                            }`}
                          >
                            {guide.title[language]}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right Detail Panel */}
          {activeGuide && (
            <main className="lg:col-span-8 xl:col-span-8 space-y-5">
              <div className="rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-sm space-y-6">
                {/* Guide Title & Completion Pill */}
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-border/70">
                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEC868]/25 px-3 py-1 text-xs font-semibold text-[#473C33] dark:text-[#FEC868]">
                      <BookOpen className="h-3.5 w-3.5" />
                      {activeGuide.category[language]}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-foreground leading-snug">
                      {activeGuide.title[language]}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleLearned(activeGuide.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                      learnedIds[activeGuide.id]
                        ? "bg-[#ABC270]/20 border-[#ABC270] text-[#473C33] dark:text-[#ABC270]"
                        : "bg-background border-border text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {learnedIds[activeGuide.id] ? t.learned : t.markDone}
                  </button>
                </div>

                {/* Visual Menu Path Breadcrumb */}
                <div className="rounded-2xl border border-border/80 bg-muted/40 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Navigation className="h-3.5 w-3.5 text-[#ABC270]" />
                    <span>{t.accessTitle}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {menuBreadcrumbs.map((crumb, idx) => (
                      <React.Fragment key={`${crumb}-${idx}`}>
                        <span className="rounded-xl bg-background border border-border px-2.5 py-1 text-xs font-semibold text-foreground shadow-2xs">
                          {crumb}
                        </span>
                        {idx < menuBreadcrumbs.length - 1 && (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  <p className="text-sm text-foreground/90 pt-1">{activeGuide.access[language]}</p>
                </div>

                {/* 1. Purpose */}
                <div className="rounded-2xl border border-[#FEC868]/40 bg-[#FEC868]/10 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#473C33] dark:text-[#FEC868]">
                    <Target className="h-4 w-4 shrink-0" />
                    <span>{t.purposeTitle}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {activeGuide.purpose[language]}
                  </p>
                </div>

                {/* 3. Expandable Numbered Steps */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <Compass className="h-4 w-4 text-[#ABC270]" />
                      <span>{t.instructionsTitle}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setAllStepsExpanded(true)}
                        className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                      >
                        {t.expandAll}
                      </button>
                      <span className="text-border">|</span>
                      <button
                        type="button"
                        onClick={() => setAllStepsExpanded(false)}
                        className="text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                      >
                        {t.collapseAll}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {activeGuide.steps.map((step, idx) => {
                      const isOpen = Boolean(expandedSteps[idx]);
                      return (
                        <div
                          key={idx}
                          className="rounded-2xl border border-border bg-background/70 overflow-hidden transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => toggleStep(idx)}
                            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-muted/40 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#ABC270] text-xs font-bold text-[#473C33]">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  {t.stepPrefix} {idx + 1}
                                </span>
                                <span className="block text-sm font-semibold text-foreground leading-snug">
                                  {step.title[language]}
                                </span>
                              </div>
                            </div>
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                          </button>

                          {isOpen && (
                            <div className="px-4 pb-4 pt-1 pl-14 border-t border-border/50">
                              <p className="text-sm leading-relaxed text-foreground/90">
                                {step.detail[language]}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Expected Result */}
                <div className="rounded-2xl border border-[#ABC270]/45 bg-[#ABC270]/12 p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#473C33] dark:text-[#ABC270]">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    <span>{t.expectedTitle}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/90">
                    {activeGuide.expectedResult[language]}
                  </p>
                </div>

                {/* 5. Important Notes */}
                {activeGuide.notes.length > 0 && (
                  <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
                      <Info className="h-4 w-4 shrink-0" />
                      <span>{t.notesTitle}</span>
                    </div>
                    <ul className="space-y-1.5 text-sm text-foreground/90 list-disc pl-5">
                      {activeGuide.notes.map((note, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {note[language]}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Previous / Next Navigation */}
                <div className="pt-4 border-t border-border/70 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  {prevGuide ? (
                    <button
                      type="button"
                      onClick={() => selectGuide(prevGuide)}
                      className="flex items-center gap-2.5 rounded-2xl border border-border bg-background px-4 py-3 text-left hover:bg-muted/60 transition-colors sm:max-w-[48%]"
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {t.previousGuide}
                        </span>
                        <span className="block text-sm font-semibold text-foreground truncate">
                          {prevGuide.title[language]}
                        </span>
                      </div>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextGuide && (
                    <button
                      type="button"
                      onClick={() => selectGuide(nextGuide)}
                      className="flex items-center justify-end gap-2.5 rounded-2xl border border-[#ABC270]/60 bg-[#ABC270]/15 px-4 py-3 text-right hover:bg-[#ABC270]/25 transition-colors sm:max-w-[48%] sm:ml-auto"
                    >
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {t.nextGuide}
                        </span>
                        <span className="block text-sm font-semibold text-foreground truncate">
                          {nextGuide.title[language]}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#473C33] dark:text-[#ABC270]" />
                    </button>
                  )}
                </div>
              </div>
            </main>
          )}
        </div>
      )}
    </div>
  );
}
