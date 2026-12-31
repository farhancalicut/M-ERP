"use client";

import { useEffect, useState } from "react";
import { LayoutGrid, List } from "lucide-react";

export type MobileViewMode = "grid" | "list";

export function useMobileViewPreference(
  storageKey: string,
  defaultMode: MobileViewMode = "grid"
): [MobileViewMode, (mode: MobileViewMode) => void] {
  const [mode, setMode] = useState<MobileViewMode>(defaultMode);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved === "grid" || saved === "list") {
        setMode(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const handleChange = (next: MobileViewMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // ignore storage errors
    }
  };

  return [mode, handleChange];
}

interface MobileViewToggleProps {
  value: MobileViewMode;
  onChange: (mode: MobileViewMode) => void;
  className?: string;
}

export function MobileViewToggle({
  value,
  onChange,
  className = "",
}: MobileViewToggleProps) {
  return (
    <div
      className={`inline-flex items-center h-8 p-0.5 rounded-lg border border-border bg-muted/40 shrink-0 ${className}`}
      role="group"
      aria-label="Mobile view mode"
    >
      <button
        type="button"
        onClick={() => onChange("grid")}
        className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition-colors ${
          value === "grid"
            ? "bg-card text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
        title="Card view"
        aria-label="Card view"
        aria-pressed={value === "grid"}
      >
        <LayoutGrid className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onChange("list")}
        className={`h-7 w-7 inline-flex items-center justify-center rounded-md transition-colors ${
          value === "list"
            ? "bg-card text-foreground shadow-2xs"
            : "text-muted-foreground hover:text-foreground"
        }`}
        title="List view"
        aria-label="List view"
        aria-pressed={value === "list"}
      >
        <List className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
