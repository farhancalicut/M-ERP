"use client";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { ParentRoutineForm } from "@/features/routines/components/ParentRoutineForm";
import { ListTodo } from "lucide-react";

export default function ParentRoutinesPage() {
  return (
    <RoleGuard allowedRoles={["PARENT"]}>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <ListTodo className="h-6 w-6 text-primary" />
            Daily Routine
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Track and submit your child&apos;s daily routine tasks.</p>
        </div>

        <ParentRoutineForm />
      </div>
    </RoleGuard>
  );
}
