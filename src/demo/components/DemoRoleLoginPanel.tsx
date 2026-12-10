"use client";

import { useEffect, useState } from "react";
import { Sparkles, RotateCcw, Loader2, Shield, UserCheck, BookOpen, Users, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authService } from "@/features/auth/services/authService";
import { DEMO_PERSONAS, DemoPersona } from "../config";
import { demoStore } from "../store";
import { toast } from "sonner";

const ROLE_ICONS: Record<DemoPersona["role"], React.ReactNode> = {
  MANAGEMENT: <Shield className="h-4 w-4 text-[#473C33] dark:text-[#ABC270]" />,
  PRINCIPAL: <UserCheck className="h-4 w-4 text-[#473C33] dark:text-[#ABC270]" />,
  TEACHER: <BookOpen className="h-4 w-4 text-[#473C33] dark:text-[#ABC270]" />,
  PARENT: <Users className="h-4 w-4 text-[#473C33] dark:text-[#ABC270]" />,
  ALUMNI: <GraduationCap className="h-4 w-4 text-[#473C33] dark:text-[#ABC270]" />,
};

export function DemoRoleLoginPanel() {
  const [loadingUid, setLoadingUid] = useState<string | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
        .catch(() => {});
    }
  }, []);

  const handleDemoLogin = async (persona: DemoPersona) => {
    setLoadingUid(persona.uid);
    try {
      await authService.login({ email: persona.email, password: "demo" });
      toast.success(`Signed in as ${persona.label} (${persona.displayName})`);
    } catch {
      toast.error("Failed to start demo session");
      setLoadingUid(null);
    }
  };

  const handleResetDemo = () => {
    demoStore.reset();
    toast.success("Demo data reset to initial sample dataset");
  };

  return (
    <div className="rounded-2xl sm:rounded-3xl border border-[#ABC270]/50 bg-card/95 shadow-sm p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#473C33] dark:text-[#ABC270] bg-[#ABC270]/20 px-2.5 py-0.5 rounded-full">
            <Sparkles className="h-3 w-3" />
            Interactive Browser Demo
          </div>
          <h2 className="text-sm font-bold text-foreground">
            1-Click Role Preview
          </h2>
          <p className="text-xs text-muted-foreground">
            Explore every workflow instantly. Changes are saved only in your browser.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleResetDemo}
          className="h-8 rounded-xl text-xs gap-1.5 shrink-0 border-[#E3DED4]"
          title="Restore sample demo data"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {DEMO_PERSONAS.map((persona) => {
          const isLoading = loadingUid === persona.uid;
          return (
            <button
              key={persona.uid}
              type="button"
              disabled={loadingUid !== null}
              onClick={() => handleDemoLogin(persona)}
              className="flex items-start gap-2.5 p-3 rounded-xl border border-[#E3DED4] dark:border-border bg-background hover:bg-[#ABC270]/10 hover:border-[#ABC270] transition-all text-left disabled:opacity-60"
            >
              <div className="mt-0.5 p-1.5 rounded-lg bg-[#ABC270]/20 shrink-0">
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#473C33] dark:text-[#ABC270]" />
                ) : (
                  ROLE_ICONS[persona.role]
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">
                  {persona.label}
                </div>
                <div className="text-[11px] text-muted-foreground leading-snug line-clamp-2 mt-0.5">
                  {persona.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
