"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/authStore";
import { useUIStore } from "@/stores/uiStore";
import { cn } from "@/lib/utils";
import { Home, Building2, FileText, Settings, ChevronUp, LogOut, X, Wallet } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const navItems = [
  { title: "Dashboard", href: "/super-admin", icon: Home },
  { title: "Madrassas", href: "/super-admin/madrassas", icon: Building2 },
  { title: "Finance", href: "/super-admin/finance", icon: Wallet },
  { title: "Question papers", href: "/super-admin/question-papers", icon: FileText },
];

export function SuperAdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { userData, isInitialized } = useAuthStore();
  const { isSidebarOpen, setSidebarOpen } = useUIStore();

  if (!isInitialized || !userData) {
    return (
      <aside className="w-64 md:w-72 border-r border-border h-full bg-card flex flex-col shrink-0">
        <div className="p-6">
          <div className="animate-pulse bg-muted h-9 w-36 rounded-xl"></div>
        </div>
      </aside>
    );
  }

  const handleLinkClick = () => {
    // Automatically close mobile drawer when an item is selected
    setSidebarOpen(false);
  };

  return (
    <aside className="w-full h-full border-r border-border bg-card flex flex-col shrink-0 select-none transition-colors">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-border/60">
        <Link 
          href="/super-admin" 
          onClick={handleLinkClick}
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
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ABC270] inline-block shrink-0"></span>
              Super Admin Portal
            </span>
          </div>
        </Link>
        {isSidebarOpen && (
          <button
            onClick={() => setSidebarOpen(false)}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center ml-2 shrink-0 md:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      
      {/* Navigation Section */}
      <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href || (pathname.startsWith(`${item.href}/`) && item.href !== '/super-admin');
          const Icon = item.icon;
          
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={handleLinkClick}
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
      
      {/* Bottom Settings & User Card */}
      <div className="p-3 border-t border-border/80 bg-muted/20 space-y-2">
        <Link
          href="/super-admin/settings"
          onClick={handleLinkClick}
          className={cn(
            "flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 min-h-[44px]",
            pathname.startsWith("/super-admin/settings")
              ? "bg-[#ABC270] text-[#473C33] shadow-xs font-bold dark:bg-[#ABC270] dark:text-[#271F18]"
              : "text-[#5C5047] dark:text-foreground/80 hover:bg-muted hover:text-foreground"
          )}
        >
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0",
            pathname.startsWith("/super-admin/settings") ? "bg-white/40 text-[#473C33]" : "text-muted-foreground"
          )}>
            <Settings className="h-4 w-4" />
          </div>
          <span className="truncate">Settings</span>
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-muted transition-colors text-left outline-none min-h-[48px] border border-border/50 bg-card">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#FEC868]/40 border border-[#FEC868] flex items-center justify-center text-xs font-bold text-[#473C33] shrink-0">
                  {userData.displayName ? userData.displayName.charAt(0).toUpperCase() : "S"}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">
                    {userData.displayName || "Super Admin"}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {userData.email}
                  </p>
                </div>
              </div>
              <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 ml-1" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56 mb-2" align="start" side="top">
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
              className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-900/20"
            >
              <LogOut className="mr-2 h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  );
}
