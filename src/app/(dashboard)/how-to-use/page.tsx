"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { HowToUseClient } from "@/features/how-to-use/components/HowToUseClient";

export default function HowToUsePage() {
  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT", "SUPER_ADMIN"]}>
      <HowToUseClient />
    </RoleGuard>
  );
}
