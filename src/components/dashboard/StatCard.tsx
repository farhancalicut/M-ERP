import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: {
    value?: number;
    isPositive?: boolean;
    label?: string;
  } | undefined;
  colorTheme?: "teal" | "tan" | "mint" | "gray" | "red";
}

export function StatCard({ title, value, description, icon: Icon, trend, colorTheme = "teal" }: StatCardProps) {
  
  const themeStyles = {
    teal: "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30",
    tan: "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/40",
    mint: "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30",
    gray: "bg-muted text-muted-foreground border border-border",
    red: "bg-[#FDA769]/20 text-[#FDA769] border border-[#FDA769]/30",
  };

  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs hover:border-[#ABC270]/50 transition-all overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex justify-between items-start mb-3 sm:mb-4">
          <div className={cn("p-2.5 rounded-xl flex items-center justify-center shrink-0", themeStyles[colorTheme])}>
            <Icon className="w-5 h-5" />
          </div>
          {trend && (
            <div className={cn(
              "text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full",
              trend.isPositive === true ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]" :
              trend.isPositive === false ? "bg-[#FDA769]/20 text-[#FDA769]" : "bg-muted text-muted-foreground"
            )}>
              {trend.label || (
                <>
                  {trend.isPositive ? "↗ " : trend.isPositive === false ? "↘ " : ""}
                  {trend.value}%
                </>
              )}
            </div>
          )}
        </div>
        <div>
          <h3 className="text-[10px] sm:text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-1">{title}</h3>
          <div className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight truncate" title={String(value)}>{value}</div>
          {description && (
             <p className="text-xs text-muted-foreground mt-1.5 font-medium">{description}</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
