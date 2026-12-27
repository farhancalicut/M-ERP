"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuthStore } from "@/stores/authStore";
import { leaveService, CreateStudentLeaveData } from "@/features/leave/services/leaveService";
import { CalendarEvent, LeaveRequest, LeaveType } from "@/types/schema";
import { studentService } from "@/features/students/services/studentService";
import { calendarService } from "@/features/calendar/services/calendarService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { resolveDayHolidayStatus } from "@/features/calendar/utils/holidayUtils";
import { Student } from "@/features/students/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, CalendarOff, Clock, CheckCircle2, XCircle, Loader2, AlertTriangle } from "lucide-react";
import { format, parseISO, eachDayOfInterval } from "date-fns";
import { toast } from "sonner";

const LEAVE_TYPES: { value: LeaveType; label: string }[] = [
  { value: "SICK", label: "Sick Leave" },
  { value: "PERSONAL", label: "Personal" },
  { value: "FAMILY", label: "Family Event" },
  { value: "OTHER", label: "Other" },
];

function StatusBadge({ status }: { status: string }) {
  if (status === "APPROVED") return <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold"><CheckCircle2 className="h-3 w-3 mr-1 text-[#ABC270]" />Approved</Badge>;
  if (status === "REJECTED") return <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 font-semibold"><XCircle className="h-3 w-3 mr-1 text-[#FDA769]" />Rejected</Badge>;
  return <Badge className="bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868] border-0 font-semibold"><Clock className="h-3 w-3 mr-1 text-[#FEC868]" />Pending</Badge>;
}

function formatDateRange(from: any, to: any) {
  const f = from?.toDate ? from.toDate() : new Date(from);
  const t = to?.toDate ? to.toDate() : new Date(to);
  if (format(f, "yyyy-MM-dd") === format(t, "yyyy-MM-dd")) return format(f, "dd/MM/yyyy");
  return `${format(f, "dd/MM/yyyy")} – ${format(t, "dd/MM/yyyy")}`;
}

export default function ParentLeavePage() {
  const { userData } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [weekendDays, setWeekendDays] = useState<number[]>([0, 6]);
  const today = format(new Date(), "yyyy-MM-dd");

  const [form, setForm] = useState({
    studentId: "",
    leaveType: "SICK" as LeaveType,
    fromDate: today,
    toDate: today,
    reason: "",
  });

  const loadData = async () => {
    if (!userData?.madrassaId || userData.role !== "PARENT") return;
    setLoading(true);
    try {
      const myStudents = await studentService.getStudentsByParent(userData.madrassaId, (userData as any).domainId || userData.uid);
      setStudents(myStudents as Student[]);
      if (myStudents.length > 0 && !form.studentId) {
        setForm(f => ({ ...f, studentId: myStudents[0]!.studentId }));
      }
      const [{ requests: reqs }, events, attSettings] = await Promise.all([
        leaveService.getLeaveRequests(
          userData.madrassaId,
          { type: "STUDENT", parentUserId: userData.uid },
          50
        ),
        calendarService.getEvents(userData.madrassaId).catch(() => [] as CalendarEvent[]),
        attendanceSettingsService.getAttendanceSettings(userData.madrassaId).catch(() => null),
      ]);
      setRequests(reqs);
      setCalendarEvents(events);
      if (attSettings?.weekendDays) setWeekendDays(attSettings.weekendDays);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [userData]);

  const holidayOverlapInfo = useMemo(() => {
    if (!form.fromDate || !form.toDate || form.toDate < form.fromDate) {
      return { holidayDates: [] as string[], allHoliday: false, titles: [] as string[] };
    }
    const student = students.find((s) => s.studentId === form.studentId);
    const days = eachDayOfInterval({
      start: parseISO(form.fromDate),
      end: parseISO(form.toDate),
    });
    const holidayDates: string[] = [];
    const titleSet = new Set<string>();

    days.forEach((d) => {
      const dateStr = format(d, "yyyy-MM-dd");
      const status = resolveDayHolidayStatus({
        dateStr,
        ...(student?.classId ? { classId: student.classId } : {}),
        events: calendarEvents,
        weekendDays,
      });
      if (status.status === "FULL_HOLIDAY" || status.status === "WEEKLY_HOLIDAY") {
        holidayDates.push(format(d, "dd/MM/yyyy"));
        titleSet.add(status.title);
      }
    });

    return {
      holidayDates,
      allHoliday: days.length > 0 && holidayDates.length === days.length,
      titles: Array.from(titleSet),
    };
  }, [form.fromDate, form.toDate, form.studentId, students, calendarEvents, weekendDays]);

  const handleSubmit = async () => {
    if (!userData?.madrassaId) return;
    if (!form.studentId || !form.reason.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    const student = students.find(s => s.studentId === form.studentId);
    if (!student) return;

    setSubmitting(true);
    try {
      const data: CreateStudentLeaveData = {
        madrassaId: userData.madrassaId,
        studentId: student.studentId,
        studentName: student.name,
        classId: student.classId,
        parentUserId: userData.uid,
        leaveType: form.leaveType,
        fromDate: parseISO(form.fromDate),
        toDate: parseISO(form.toDate),
        reason: form.reason.trim(),
        createdBy: userData.uid,
      };
      await leaveService.createStudentLeave(data);
      toast.success("Leave request submitted successfully!");
      setDialogOpen(false);
      setForm({ studentId: students[0]?.studentId || "", leaveType: "SICK", fromDate: today, toDate: today, reason: "" });
      await loadData();
    } catch (e: any) {
      toast.error(e.message || "Failed to submit leave request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <CalendarOff className="h-6 w-6 text-[#ABC270]" />
            Leave Requests
          </h1>
          <p className="text-muted-foreground text-sm mt-1 font-medium">Request and track leave for your child.</p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="gap-2 w-full sm:w-auto bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl shadow-xs h-10 px-5">
          <PlusCircle className="h-4 w-4" />
          Request Leave
        </Button>
      </div>

      <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="border-b border-border/60">
          <CardTitle className="text-base font-bold text-foreground">Leave History</CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-medium">All submitted leave requests and their current status.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-[#ABC270]" />
              <p className="text-sm font-medium">Loading leave requests...</p>
            </div>
          ) : requests.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <CalendarOff className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p className="font-medium text-sm">No leave requests submitted yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border/80 bg-muted/30">
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground pl-6">Student</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Dates</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Type</TableHead>
                    <TableHead className="hidden md:table-cell font-semibold text-xs uppercase tracking-wider text-muted-foreground">Reason</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    <TableHead className="hidden sm:table-cell font-semibold text-xs uppercase tracking-wider text-muted-foreground pr-6">Note</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {requests.map(r => (
                    <TableRow key={r.id} className="hover:bg-muted/20 transition-colors">
                      <TableCell className="font-bold text-foreground text-sm pl-6">{r.requesterName}</TableCell>
                      <TableCell className="text-sm font-medium whitespace-nowrap text-foreground">{formatDateRange(r.fromDate, r.toDate)}</TableCell>
                      <TableCell><Badge variant="outline" className="border-border text-xs font-semibold">{r.leaveType}</Badge></TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate hidden md:table-cell text-muted-foreground">{r.reason}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                      <TableCell className="text-sm text-muted-foreground hidden sm:table-cell pr-6">{r.reviewerNote || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Request Leave Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request Leave</DialogTitle>
            <DialogDescription>
              Submit a leave request for your child. Only today and future dates are allowed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {students.length > 1 && (
              <div className="space-y-1.5">
                <Label>Student</Label>
                <Select value={form.studentId} onValueChange={v => setForm(f => ({ ...f, studentId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select student" /></SelectTrigger>
                  <SelectContent>
                    {students.map(s => <SelectItem key={s.studentId} value={s.studentId}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Leave Type</Label>
              <Select value={form.leaveType} onValueChange={v => setForm(f => ({ ...f, leaveType: v as LeaveType }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LEAVE_TYPES.map(lt => <SelectItem key={lt.value} value={lt.value}>{lt.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>From Date</Label>
                <Input type="date" min={today} value={form.fromDate} onChange={e => setForm(f => ({ ...f, fromDate: e.target.value, toDate: e.target.value >= f.toDate ? e.target.value : f.toDate }))} />
              </div>
              <div className="space-y-1.5">
                <Label>To Date</Label>
                <Input type="date" min={form.fromDate} value={form.toDate} onChange={e => setForm(f => ({ ...f, toDate: e.target.value }))} />
              </div>
            </div>
            {holidayOverlapInfo.holidayDates.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <span className="font-semibold">
                    {holidayOverlapInfo.allHoliday
                      ? "Selected date(s) are already a holiday"
                      : "Includes holiday date(s)"}
                    :
                  </span>{" "}
                  {holidayOverlapInfo.holidayDates.join(", ")} ({holidayOverlapInfo.titles.join(", ")}).{" "}
                  {holidayOverlapInfo.allHoliday && "Leave is not needed on declared holidays."}
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Reason <span className="text-red-500">*</span></Label>
              <Textarea
                placeholder="Describe the reason for leave..."
                value={form.reason}
                onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter className="mt-2 flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" className="w-full sm:w-auto" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button className="w-full sm:w-auto" onClick={handleSubmit} disabled={submitting}>
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Submitting...</> : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
