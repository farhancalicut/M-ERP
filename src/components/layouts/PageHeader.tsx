import { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  badge?: ReactNode;
  compact?: boolean;
}

export function PageHeader({ title, description, action, badge, compact = false }: PageHeaderProps) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 ${compact ? "mb-4" : "mb-6"}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className={`font-bold tracking-tight text-foreground ${compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"}`}>
            {title}
          </h1>
          {badge && <span className="shrink-0">{badge}</span>}
        </div>
        {description && (
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {action && (
        <div className="flex items-center gap-2 shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
