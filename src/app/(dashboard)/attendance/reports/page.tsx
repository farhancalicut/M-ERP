"use client";

import { AttendanceReportGenerator } from "@/features/reports/components/AttendanceReportGenerator";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function AttendanceReportsPage() {
  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" asChild className="rounded-xl">
            <Link href="/attendance">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Attendance
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Attendance Reports</h1>
            <p className="text-sm text-muted-foreground">
              Generate detailed attendance registers and threshold reports.
            </p>
          </div>
        </div>
      </div>

      <AttendanceReportGenerator />
    </div>
  );
}
