"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { navigationConfig } from "@/config/navigation";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronUp, User, LogOut, Sparkles, X } from "lucide-react";
import dynamic from "next/dynamic";

const ProfileModal = dynamic(
  () => import("@/features/settings/components/ProfileModal").then((m) => m.ProfileModal)
);

interface SidebarProps {
  onClose?: () => void;
}

export function Sidebar({ onClose }: SidebarProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { userData, isInitialized } = useAuthStore();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  if (!isInitialized || !userData) {
    return (
      <aside className="w-full h-full border-r border-border bg-card flex flex-col shrink-0">
        <div className="p-6">
          <div className="animate-pulse bg-muted h-9 w-36 rounded-xl"></div>
        </div>
      </aside>
    );
  }

  const role = userData.role;
  const navItems = navigationConfig[role] || [];

  return (
    <>
      <aside className="w-full h-full border-r border-border bg-card flex flex-col shrink-0 select-none transition-colors">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-border/60">
          <Link 
            href={navItems[0]?.href || "/"} 
            onClick={() => onClose?.()}
            className="flex items-center gap-3 hover:opacity-90 transition-opacity min-w-0"
          >
            <div className="w-10 h-10 rounded-xl bg-white border border-border shadow-2xs flex items-center justify-center p-1 overflow-hidden shrink-0">
              <Image
                src="/logo.png"
                alt="HikmaERP"
                width={36}
                height={36}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-lg tracking-tight text-[#473C33] dark:text-foreground truncate">
                HikmaERP
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ABC270] inline-block shrink-0"></span>
                {role} Portal
              </span>
            </div>
          </Link>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center ml-2 shrink-0"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation Section */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (pathname.startsWith(`${item.href}/`) && item.href !== navItems[0]?.href);
            const Icon = item.icon;
            
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => onClose?.()}
                className={cn(
                  "flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all duration-150 min-h-[44px]",
                  {
                    "bg-[#ABC270] text-[#473C33] shadow-xs font-bold dark:bg-[#ABC270] dark:text-[#271F18]": isActive,
                    "text-[#5C5047] dark:text-foreground/80 hover:bg-muted hover:text-foreground": !isActive,
                  }
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0",
                  isActive ? "bg-white/40 text-[#473C33]" : "text-muted-foreground group-hover:text-foreground"
                )}>
                  <Icon className="h-4 w-4" />
                </div>
                <span className="truncate">{item.title}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Card & Profile Dropdown */}
        <div className="p-3 border-t border-border/80 bg-muted/20">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-muted transition-colors text-left outline-none min-h-[48px] border border-border/50 bg-card">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#FEC868]/40 border border-[#FEC868] flex items-center justify-center text-xs font-bold text-[#473C33] shrink-0">
                    {userData.displayName ? userData.displayName.charAt(0).toUpperCase() : "U"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">
                      {userData.displayName || "User"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {userData.email}
                    </p>
                  </div>
                </div>
                <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 ml-1" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-60 mb-2 p-1.5 rounded-xl shadow-lg border border-border bg-card" align="start" side="top">
              <DropdownMenuItem 
                onClick={() => {
                  if (userData.role === "PRINCIPAL") {
                    router.push("/principal/profile");
                  } else {
                    setIsProfileModalOpen(true);
                  }
                }} 
                className="cursor-pointer py-2.5 px-3 rounded-lg font-medium text-xs gap-2"
              >
                <User className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270]" />
                <span>My Profile</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1 bg-border/60" />
              <DropdownMenuItem 
                onClick={async () => {
                  try {
                    const { authService } = await import("@/features/auth/services/authService");
                    await authService.logout();
                    router.push("/login");
                  } catch (error) {
                    console.error("Logout failed", error);
                  }
                }} 
                className="cursor-pointer py-2.5 px-3 rounded-lg font-medium text-xs gap-2 text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/30"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>
      {isProfileModalOpen && (
        <ProfileModal open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen} />
      )}
    </>
  );
}
