import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { RollNumberManager } from "@/features/students/components/RollNumberManager";

export default function RollNumbersPage() {
  return (
    <RoleGuard allowedRoles={["PRINCIPAL", "TEACHER"]}>
      <Suspense
        fallback={
          <div className="py-20 flex flex-col items-center justify-center text-muted-foreground">
            <Loader2 className="h-7 w-7 animate-spin text-primary mb-2" />
            <p className="text-sm">Loading roll numbers...</p>
          </div>
        }
      >
        <RollNumberManager />
      </Suspense>
    </RoleGuard>
  );
}
