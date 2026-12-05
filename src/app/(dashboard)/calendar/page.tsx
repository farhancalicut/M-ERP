"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { MadrassaCalendarClient } from "@/features/calendar/components/MadrassaCalendarClient";

export default function CalendarPage() {
  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT", "ALUMNI"]}>
      <MadrassaCalendarClient />
    </RoleGuard>
  );
}
