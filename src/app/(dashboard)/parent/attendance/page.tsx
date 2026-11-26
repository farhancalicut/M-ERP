"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { studentService } from "@/features/students/services/studentService";
import { attendanceReportService } from "@/features/reports/services/attendanceReportService";
import { ParentStudentSwitcher } from "@/components/shared/ParentStudentSwitcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format, parseISO } from "date-fns";
import { useSearchParams, useRouter } from "next/navigation";
import { Attendance } from "@/types/schema";
import { Student } from "@/features/students/types";
import { Loader2, CalendarDays, CheckCircle2, XCircle, CalendarOff, Clock, BarChart2 } from "lucide-react";

export default function ParentAttendancePage() {
  const { userData, currentAcademicYear } = useAuthStore();
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialStudentId = searchParams.get("studentId") || "";

  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(initialStudentId);
  const [attendanceDocs, setAttendanceDocs] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userData?.madrassaId && userData?.role === "PARENT") {
      const parentIdentifier = (userData as any).domainId || (userData as any).uid || userData.id;
      studentService.getStudentsByParent(userData.madrassaId, parentIdentifier).then(myStudents => {
        setStudents(myStudents as Student[]);
        if (myStudents.length > 0 && !selectedStudentId) {
          const firstId = myStudents[0]?.studentId;
          setSelectedStudentId(firstId ?? "");
        } else if (myStudents.length === 0) {
          setLoading(false);
        }
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData]);

  useEffect(() => {
    if (selectedStudentId && userData?.madrassaId && currentAcademicYear?.id) {
      setLoading(true);
      // Fetch attendance for the selected student
      attendanceReportService.generateStudentAttendanceReport(
        userData.madrassaId,
        selectedStudentId,
        currentAcademicYear.id
      ).then(docs => {
        setAttendanceDocs(docs);
        setLoading(false);
      }).catch(err => {
        console.error("Failed to load attendance", err);
        setLoading(false);
      });

      // Update URL silently
      const url = new URL(window.location.href);
      url.searchParams.set("studentId", selectedStudentId);
      window.history.replaceState({}, '', url.toString());
    }
  }, [selectedStudentId, userData, currentAcademicYear]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-muted-foreground text-sm">Loading attendance records…</p>
    </div>
  );

  // Compute stats
  let totalDays = 0;
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let lateDays = 0;

  const records = attendanceDocs.map(doc => {
    const record = doc.attendance[selectedStudentId];
    if (record) {
      totalDays++;
      if (record.status === "PRESENT") presentDays++;
      if (record.status === "ABSENT") absentDays++;
      if (record.status === "LEAVE") leaveDays++;
      if ((record.status as any) === "LATE") lateDays++;
    }
    return {
      date: doc.date,
      status: record?.status || "UNKNOWN",
      remarks: record?.remarks || "-"
    };
  }).filter(r => r.status !== "UNKNOWN");

  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <CalendarDays className="h-6 w-6 text-[#ABC270]" />
            Attendance Register
          </h1>
          <p className="text-muted-foreground text-sm mt-1 font-medium">View your child&apos;s daily attendance and attendance history.</p>
        </div>
        <ParentStudentSwitcher 
          students={students} 
          selectedStudentId={selectedStudentId} 
          onStudentChange={setSelectedStudentId} 
        />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        <Card className="col-span-2 sm:col-span-1 rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              <BarChart2 className="h-3.5 w-3.5 text-[#ABC270]" /> Overall
            </div>
            <div className="text-3xl font-extrabold text-[#473C33] dark:text-[#ABC270] tracking-tight">{attendancePct}%</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">{totalDays} recorded days</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#473C33] dark:text-[#ABC270] mb-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#ABC270]" /> Present
            </div>
            <div className="text-3xl font-extrabold text-[#473C33] dark:text-[#ABC270] tracking-tight">{presentDays}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Days present</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FDA769] mb-1">
              <XCircle className="h-3.5 w-3.5 text-[#FDA769]" /> Absent
            </div>
            <div className="text-3xl font-extrabold text-[#FDA769] tracking-tight">{absentDays}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Days absent</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              <CalendarOff className="h-3.5 w-3.5 text-[#FEC868]" /> Leave
            </div>
            <div className="text-3xl font-extrabold text-foreground tracking-tight">{leaveDays}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Excused leave</p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-border bg-card shadow-xs">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              <Clock className="h-3.5 w-3.5 text-[#FEC868]" /> Late
            </div>
            <div className="text-3xl font-extrabold text-foreground tracking-tight">{lateDays}</div>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Late entries</p>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/60">
          <CardTitle className="text-base font-bold text-foreground">Attendance Records</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {records.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border/80 bg-muted/30">
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground pl-6">Date</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    <TableHead className="hidden sm:table-cell font-semibold text-xs uppercase tracking-wider text-muted-foreground pr-6">Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {records.map((r, i) => (
                    <TableRow key={i} className="hover:bg-muted/20 transition-colors">
                      <TableCell className="whitespace-nowrap font-medium text-foreground text-sm pl-6">{format(parseISO(r.date), "dd MMM yyyy")}</TableCell>
                      <TableCell>
                        <Badge className={`text-[11px] font-semibold border-0 ${
                          r.status === "PRESENT" ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]" : 
                          r.status === "ABSENT" ? "bg-[#FDA769]/20 text-[#FDA769]" : 
                          r.status === "LEAVE" ? "bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868]" : 
                          "bg-muted text-muted-foreground"
                        }`}>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground pr-6">{r.remarks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center text-muted-foreground">
              <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No attendance records found for this student in the current academic year.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
