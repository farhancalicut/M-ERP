"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sparkles, RotateCcw, ChevronUp, ChevronDown, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/stores/authStore";
import { authService } from "@/features/auth/services/authService";
import { getRoleRedirect } from "@/features/auth/utils/roleRedirect";
import { DEMO_PERSONAS, DemoPersona } from "../config";
import { demoStore } from "../store";
import { toast } from "sonner";

export function DemoBanner() {
  const pathname = usePathname();
  const router = useRouter();
  const { userData, clearUser } = useAuthStore();
  const [expanded, setExpanded] = useState(false);
  const [switchingUid, setSwitchingUid] = useState<string | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => regs.forEach((r) => r.unregister().catch(() => {})))
        .catch(() => {});
    }
  }, []);

  // Login & forgot-password already render DemoRoleLoginPanel
  if (!userData || pathname === "/login" || pathname === "/forgot-password") {
    return null;
  }

  const handleSwitchRole = async (persona: DemoPersona) => {
    if (switchingUid) return;
    setSwitchingUid(persona.uid);
    try {
      await authService.logout();
      clearUser();
      await authService.login({ email: persona.email, password: "demo" });
      setExpanded(false);
      router.replace(getRoleRedirect(persona.role));
      toast.success(`Switched to ${persona.label} (${persona.displayName})`);
    } catch {
      toast.error("Could not switch demo role");
    } finally {
      setSwitchingUid(null);
    }
  };

  const handleReset = () => {
    demoStore.reset();
    toast.success("Demo database reset to default sample data");
    window.location.reload();
  };

  const handleExitToLogin = async () => {
    await authService.logout();
    clearUser();
    setExpanded(false);
    router.replace("/login");
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {expanded && (
        <div className="w-72 rounded-2xl border border-[#E3DED4] dark:border-border bg-card shadow-xl p-3 space-y-2.5 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between border-b border-border/60 pb-2">
            <div>
              <p className="text-xs font-bold text-foreground">Switch Demo Role</p>
              <p className="text-[11px] text-muted-foreground">Data saved locally in browser</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
              title="Reset Demo Data"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {DEMO_PERSONAS.map((persona) => {
              const isCurrent = userData.role === persona.role;
              const isSwitching = switchingUid === persona.uid;
              return (
                <button
                  key={persona.uid}
                  type="button"
                  disabled={switchingUid !== null}
                  onClick={() => handleSwitchRole(persona)}
                  className={`px-2.5 py-2 rounded-xl text-left text-xs font-semibold border transition-colors flex items-center justify-between ${
                    isCurrent
                      ? "bg-[#ABC270]/25 border-[#ABC270] text-[#473C33] dark:text-[#ABC270]"
                      : "bg-background border-[#E3DED4] dark:border-border hover:bg-muted/60 text-foreground"
                  }`}
                >
                  <span className="truncate">{persona.label}</span>
                  {isSwitching && <Loader2 className="h-3 w-3 animate-spin shrink-0" />}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExitToLogin}
            className="w-full h-8 rounded-xl text-xs gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Demo Login Screen
          </Button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#473C33] text-[#F5F3EF] dark:bg-[#ABC270] dark:text-[#473C33] shadow-lg border border-black/10 text-xs font-bold hover:opacity-95 transition-opacity"
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>Demo: {userData.role.replace("_", " ")}</span>
        {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
