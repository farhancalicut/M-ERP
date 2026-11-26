"use client";

import { useRole } from "../hooks/useRole";
import { Role } from "@/types/enums";
import { LoadingScreen } from "@/components/shared/LoadingScreen";
import { NoPermission } from "@/components/shared/NoPermission";

interface RoleGuardProps {
  allowedRoles: Role | Role[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showFallbackMessage?: boolean;
}

export function RoleGuard({ 
  allowedRoles, 
  children, 
  fallback, 
  showFallbackMessage = true 
}: RoleGuardProps) {
  const { hasRole, isInitialized } = useRole();

  if (!isInitialized) {
    if (fallback !== undefined) return <>{fallback}</>;
    return (
      <div className="py-12 flex flex-col items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasRole(allowedRoles)) {
    if (fallback !== undefined) return <>{fallback}</>;
    if (showFallbackMessage) return <NoPermission />;
    return null;
  }

  return <>{children}</>;
}
