"use client";

import { useState, useEffect } from "react";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ShieldAlert, CheckCircle2, CalendarDays } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { db } from "@/lib/firebase/firestore";
import { doc, getDoc } from "firebase/firestore";

export function SubscriptionCard() {
  const { userData } = useAuthStore();
  const [initialLoading, setInitialLoading] = useState(true);
  const [madrassaStatus, setMadrassaStatus] = useState<string>("ACTIVE");
  const [plan, setPlan] = useState<string>("FREE");
  const [expiryDate, setExpiryDate] = useState<Date | null>(null);

  useEffect(() => {
    async function loadData() {
      if (userData?.madrassaId) {
        try {
          const docRef = doc(db, "madrassas", userData.madrassaId);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            const data = snap.data();
            setMadrassaStatus(data.subscriptionStatus || "ACTIVE");
            setPlan(data.subscriptionPlan || "FREE");
            if (data.subscriptionExpiry?.toDate) {
              setExpiryDate(data.subscriptionExpiry.toDate());
            }
          }
        } catch {
          toast.error("Failed to load subscription info");
        } finally {
          setInitialLoading(false);
        }
      } else {
        setInitialLoading(false);
      }
    }
    loadData();
  }, [userData?.madrassaId]);

  if (initialLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card className={madrassaStatus === "LOCKED" ? "border-red-500" : ""}>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Subscription Overview</CardTitle>
            <CardDescription className="mt-0.5">
              View your active plan, validity, and subscription status.
            </CardDescription>
          </div>
          {madrassaStatus === "LOCKED" ? (
            <div className="inline-flex items-center text-red-600 bg-red-100 dark:bg-red-950/50 dark:text-red-400 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold self-start sm:self-auto">
              <ShieldAlert className="w-4 h-4 mr-1.5 shrink-0" />
              SYSTEM LOCKED
            </div>
          ) : (
            <div className="inline-flex items-center text-[#473C33] dark:text-[#ABC270] bg-[#ABC270]/20 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold self-start sm:self-auto">
              <CheckCircle2 className="w-4 h-4 mr-1.5 shrink-0" />
              ACTIVE
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="p-4 bg-muted/60 border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground">Current Plan</p>
            <p className="text-xl font-bold mt-1 uppercase">{plan}</p>
          </div>
          <div className="p-4 bg-muted/60 border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground">System Status</p>
            <p
              className={`text-xl font-bold mt-1 ${
                madrassaStatus === "LOCKED" ? "text-red-600" : "text-emerald-600"
              }`}
            >
              {madrassaStatus}
            </p>
          </div>
          <div className="p-4 bg-muted/60 border rounded-xl">
            <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" /> Valid Until
            </p>
            <p className="text-xl font-bold mt-1">
              {expiryDate ? format(expiryDate, "dd MMM yyyy") : "N/A"}
            </p>
          </div>
        </div>

        <p className="text-xs text-muted-foreground bg-muted/40 border rounded-xl p-3.5">
          Plan upgrades, renewals, and access controls are managed by your HikmaERP administrator.
        </p>
      </CardContent>
    </Card>
  );
}
