"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LeaveRequest } from "@/types/schema";
import { leaveService } from "@/features/leave/services/leaveService";
import { useAuth } from "@/hooks/useAuth";
import { format } from "date-fns";
import { Loader2, ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export function PendingLeavesWidget() {
  const { userData } = useAuth();
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadLeaves() {
      if (!userData) return;
      try {
        const { requests } = await leaveService.getLeaveRequests(
          userData.madrassaId,
          { status: "PENDING" },
          5
        );
        setLeaves(requests);
      } catch (error) {
        console.error("Failed to load pending leaves", error);
      } finally {
        setLoading(false);
      }
    }
    loadLeaves();
  }, [userData]);

  if (loading) {
    return (
      <Card className="rounded-2xl border-border bg-card shadow-xs h-full">
        <CardHeader className="p-5 pb-3 border-b border-border/60">
          <CardTitle className="text-base font-bold text-foreground">Action Required</CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-medium">Pending leave requests</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-[#ABC270]" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl border-border bg-card shadow-xs h-full flex flex-col overflow-hidden">
      <CardHeader className="p-5 pb-3 border-b border-border/60">
        <CardTitle className="text-base font-bold text-foreground">Action Required</CardTitle>
        <CardDescription className="text-xs text-muted-foreground font-medium">Recent pending leave requests</CardDescription>
      </CardHeader>
      <CardContent className="p-5 max-h-[350px] overflow-y-auto space-y-4">
        {leaves.length === 0 ? (
          <div className="text-center py-8 text-sm text-muted-foreground rounded-xl border border-dashed border-border/80">
            No pending leave requests.
          </div>
        ) : (
          <div className="space-y-3">
            {leaves.map((leave) => (
              <div key={leave.id} className="flex items-start justify-between border-b border-border/60 pb-3 last:border-0 last:pb-0">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold text-foreground leading-none">{leave.requesterName}</p>
                    <Badge className="bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868] border-0 text-[10px] font-semibold px-2 py-0.5">
                      {leave.type}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-1 font-medium">
                    {leave.reason}
                  </p>
                  <p className="text-[11px] text-muted-foreground font-medium">
                    {format(leave.fromDate.toDate(), "MMM d, yyyy")} - {format(leave.toDate.toDate(), "MMM d, yyyy")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
      {leaves.length > 0 && (
        <div className="p-5 pt-0 mt-auto">
          <Button asChild variant="outline" className="w-full text-xs font-semibold rounded-xl border-border h-9 hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]">
            <Link href="/leave" className="flex items-center justify-center">
              View All <ArrowRight className="ml-2 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      )}
    </Card>
  );
}
