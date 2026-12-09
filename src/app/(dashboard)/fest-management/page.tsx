"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { FestManagementClient } from "@/features/fest/components/FestManagementClient";

export default function FestManagementPage() {
  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "SUPER_ADMIN"]}>
      <FestManagementClient />
    </RoleGuard>
  );
}
