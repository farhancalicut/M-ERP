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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            Attendance
          </h1>
          <p className="text-muted-foreground text-sm mt-1">View your child&apos;s daily attendance records.</p>
        </div>
        <ParentStudentSwitcher 
          students={students} 
          selectedStudentId={selectedStudentId} 
          onStudentChange={setSelectedStudentId} 
        />
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        <Card className="col-span-2 sm:col-span-1">
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <BarChart2 className="h-3.5 w-3.5" /> Overall
            </div>
            <div className="text-3xl font-extrabold text-primary">{attendancePct}%</div>
            <p className="text-xs text-muted-foreground mt-1">{totalDays} school days</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-2 text-emerald-600 text-xs mb-1">
              <CheckCircle2 className="h-3.5 w-3.5" /> Present
            </div>
            <div className="text-3xl font-extrabold text-emerald-600">{presentDays}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-2 text-red-600 text-xs mb-1">
              <XCircle className="h-3.5 w-3.5" /> Absent
            </div>
            <div className="text-3xl font-extrabold text-red-600">{absentDays}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-2 text-blue-600 text-xs mb-1">
              <CalendarOff className="h-3.5 w-3.5" /> Leave
            </div>
            <div className="text-3xl font-extrabold text-blue-600">{leaveDays}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4 px-4">
            <div className="flex items-center gap-2 text-amber-600 text-xs mb-1">
              <Clock className="h-3.5 w-3.5" /> Late
            </div>
            <div className="text-3xl font-extrabold text-amber-600">{lateDays}</div>
          </CardContent>
        </Card>
      </div>

      {/* History Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Attendance History</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length > 0 ? (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden sm:table-cell">Remarks</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="whitespace-nowrap">{format(parseISO(r.date), "dd MMM yyyy")}</TableCell>
                      <TableCell>
                        <Badge variant={
                          (r.status === "PRESENT" ? "success" : 
                           r.status === "ABSENT" ? "destructive" : 
                           r.status === "LEAVE" ? "secondary" : 
                           "outline") as any
                        }>
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{r.remarks}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground border rounded-lg border-dashed">
              <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="text-sm">No attendance records found for this student in the current academic year.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
