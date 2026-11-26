"use client";

import { Menu } from "lucide-react";
import { useUIStore } from "@/stores/uiStore";
import { useAuthStore } from "@/stores/authStore";
import { NotificationDropdown } from "@/features/notifications/components/NotificationDropdown";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

export function Header() {
  const { toggleSidebar } = useUIStore();
  const { madrassa } = useAuthStore();

  return (
    <header className="h-16 md:h-[68px] border-b border-border bg-card/90 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between px-4 md:px-6 transition-colors shadow-xs">
      <div className="flex items-center flex-1 gap-3">
        {/* Mobile Menu Toggle Button */}
        <button
          onClick={toggleSidebar}
          className="md:hidden p-2.5 -ml-2 text-foreground/80 hover:text-foreground hover:bg-muted rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Institution Brand & Name */}
        <div className="flex items-center gap-3">
          {madrassa?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img 
              src={madrassa.logoUrl} 
              alt="Madrassa Logo" 
              className="w-8 h-8 md:w-9 md:h-9 object-contain rounded-xl border border-border shadow-xs bg-white p-0.5" 
            />
          ) : (
            <div className="w-8 h-8 md:w-9 md:h-9 bg-[#ABC270]/20 border border-[#ABC270]/30 rounded-xl flex items-center justify-center shadow-xs">
              <span className="text-sm md:text-base font-bold text-[#5A7224] dark:text-[#ABC270]">
                {madrassa?.name ? madrassa.name.charAt(0).toUpperCase() : "M"}
              </span>
            </div>
          )}
          <div className="flex flex-col">
            <span 
              className="font-bold text-sm md:text-base tracking-tight text-foreground truncate max-w-[200px] sm:max-w-[320px] md:max-w-[420px]" 
              title={madrassa?.name || "Madrassa ERP"}
            >
              {madrassa?.name || "Madrassa ERP"}
            </span>
            <span className="hidden sm:inline-block text-[11px] text-muted-foreground font-medium">
              School Management System
            </span>
          </div>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 md:gap-3">
        <ThemeToggle />
        <NotificationDropdown />
      </div>
    </header>
  );
}
