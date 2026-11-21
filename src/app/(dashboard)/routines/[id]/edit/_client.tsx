"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { RoutineTemplateForm } from "@/features/routines/components/RoutineTemplateForm";

export default function EditRoutinePage() {
  return (
    <RoleGuard allowedRoles={["PRINCIPAL"]}>
      <div className="space-y-6 pb-10 max-w-5xl mx-auto">
        <RoutineTemplateForm />
      </div>
    </RoleGuard>
  );
}
