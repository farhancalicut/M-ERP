import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";

interface Action {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
}

interface QuickActionCardProps {
  title?: string;
  actions: Action[];
}

export function QuickActionCard({ title = "Quick Actions", actions }: QuickActionCardProps) {
  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
      <CardHeader className="p-5 pb-3 border-b border-border/60">
        <CardTitle className="text-base font-bold text-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {actions.map((action, i) => (
          <Button
            key={i}
            variant="outline"
            className="flex flex-col items-center justify-center h-24 p-3 rounded-2xl border-border bg-card hover:bg-[#ABC270]/15 hover:border-[#ABC270]/60 hover:text-[#473C33] dark:hover:text-[#ABC270] transition-all group shadow-xs cursor-pointer"
            onClick={action.onClick}
          >
            <div className="w-10 h-10 rounded-xl bg-muted/60 group-hover:bg-[#ABC270]/20 flex items-center justify-center mb-1.5 transition-colors">
              <action.icon className="h-5 w-5 text-muted-foreground group-hover:text-[#ABC270] transition-colors" />
            </div>
            <span className="text-xs font-semibold text-foreground group-hover:text-foreground text-center line-clamp-1">{action.label}</span>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
