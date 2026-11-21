"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ParentProfile } from "@/features/students/components/ParentProfile";
import { parentService } from "@/features/students/services/parentService";
import { Parent } from "@/features/students/types";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2 } from "lucide-react";

export default function ParentDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const [parent, setParent] = useState<Parent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof id === "string") {
      parentService.getParent(id).then((data) => {
        setParent(data);
        setLoading(false);
      });
    }
  }, [id]);

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL", "TEACHER", "PARENT"]}>
      <div className="space-y-6 pb-10 max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/parents")}
            className="gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Parents
          </Button>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Parent Details</h1>
          <p className="text-sm text-muted-foreground mt-0.5">View parent information and linked students.</p>
        </div>

        {loading ? (
          <div className="py-16 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Loading parent details...</p>
          </div>
        ) : parent ? (
          <ParentProfile parent={parent} />
        ) : (
          <div className="py-12 text-center border rounded-lg bg-card text-muted-foreground">
            Parent not found.
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
