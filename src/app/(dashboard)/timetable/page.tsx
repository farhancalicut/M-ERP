"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { TimetableClient } from "@/features/timetable/components/TimetableClient";

export default function TimetablePage() {
  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT"]}>
      <TimetableClient />
    </RoleGuard>
  );
}
