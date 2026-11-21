"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/stores/authStore";
import { leaveService, CreateStaffLeaveData } from "@/features/leave/services/leaveService";
import { LeaveRequest, LeaveType } from "@/types/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { CalendarOff, Clock, CheckCircle2, XCircle, Users, UserCheck, User, PlusCircle, Search, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

const LEAVE_TYPES: { value: LeaveType; label: string }[] = [
  { value: "SICK", label: "Sick Leave" },
  { value: "PERSONAL", label: "Personal" },
  { value: "FAMILY", label: "Family Event" },
  { value: "OTHER", label: "Other" },
];

function StatusBadge({ status }: { status: string }) {
  if (status === "APPROVED") {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100">
        <CheckCircle2 className="h-3 w-3 mr-1" />
        Approved
      </Badge>
    );
  }
  if (status === "REJECTED") {
    return (
      <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100">
        <XCircle className="h-3 w-3 mr-1" />
        Rejected
      </Badge>
    );
  }
  return (
    <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-800 hover:bg-amber-100">
      <Clock className="h-3 w-3 mr-1" />
      Pending
    </Badge>
  );
}

function formatDateRange(from: any, to: any) {
  const f = from?.toDate ? from.toDate() : new Date(from);
  const t = to?.toDate ? to.toDate() : new Date(to);
  if (format(f, "yyyy-MM-dd") === format(t, "yyyy-MM-dd")) return format(f, "dd MMM yyyy");
  return `${format(f, "dd MMM")} – ${format(t, "dd MMM yyyy")}`;
}

function ReviewDialog({
  request,
  onClose,
  onDone,
}: {
  request: LeaveRequest | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { userData } = useAuthStore();
  const [action, setAction] = useState<"APPROVED" | "REJECTED" | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const handleReview = async () => {
    if (!action || !request?.id || !userData) return;
    if (action === "REJECTED" && !note.trim()) {
      toast.error("Please provide a reason for rejection.");
      return;
    }
    setLoading(true);
    try {
      const uid = userData.uid || (userData as any).id || "SYSTEM";
      await leaveService.reviewLeave(request.id, action, uid, userData.displayName, note.trim() || undefined);
      toast.success(`Leave request ${action.toLowerCase()} successfully.`);
      onDone();
      onClose();
    } catch (e: any) {
      toast.error(e.message || "Failed to review leave.");
    } finally {
      setLoading(false);
      setAction(null);
      setNote("");
    }
  };

  return (
    <Dialog open={!!request} onOpenChange={() => { onClose(); setAction(null); setNote(""); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Review Staff Leave Request</DialogTitle>
          <DialogDescription>
            {request && `${request.requesterName} — ${formatDateRange(request.fromDate, request.toDate)}`}
          </DialogDescription>
        </DialogHeader>
        {request && (
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 p-3 space-y-1.5 text-sm">
              <div className="flex gap-2"><span className="text-muted-foreground w-20">Type:</span><Badge variant="outline">{request.leaveType}</Badge></div>
              <div className="flex gap-2"><span className="text-muted-foreground w-20">Reason:</span><span>{request.reason}</span></div>
            </div>
            <div className="space-y-2">
              <Label>Decision</Label>
              <div className="flex gap-2">
                <Button variant={action === "APPROVED" ? "default" : "outline"} className="flex-1 gap-2" onClick={() => setAction("APPROVED")}>
                  <CheckCircle2 className="h-4 w-4" /> Approve
                </Button>
                <Button variant={action === "REJECTED" ? "destructive" : "outline"} className="flex-1 gap-2" onClick={() => setAction("REJECTED")}>
                  <XCircle className="h-4 w-4" /> Reject
                </Button>
              </div>
            </div>
            {action && (
              <div className="space-y-1.5">
                <Label>{action === "REJECTED" ? "Rejection Reason *" : "Note (Optional)"}</Label>
                <Textarea
                  placeholder={action === "REJECTED" ? "Explain the reason..." : "Any optional note..."}
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  rows={2}
                />
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => { onClose(); setAction(null); setNote(""); }}>Cancel</Button>
          <Button onClick={handleReview} disabled={!action || loading}>
            {loading ? "Saving..." : "Confirm Decision"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LeaveTable({
  requests,
  showReview,
  onReview,
}: {
  requests: LeaveRequest[];
  showReview: boolean;
  onReview?: (r: LeaveRequest) => void;
}) {
  if (requests.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground bg-muted/10 rounded-xl border border-dashed my-2">
        <CalendarOff className="h-10 w-10 mx-auto mb-3 opacity-30 text-muted-foreground" />
        <p className="font-medium text-sm text-foreground">No leave requests found.</p>
        <p className="text-xs text-muted-foreground mt-0.5">There are no leave records matching your filter criteria.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[650px]">
        <TableHeader>
          <TableRow className="bg-muted/40">
            <TableHead>Name</TableHead>
            <TableHead>Dates</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Reviewer Note</TableHead>
            {showReview && <TableHead className="text-right">Action</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map(r => (
            <TableRow key={r.id}>
              <TableCell className="font-medium">{r.requesterName}</TableCell>
              <TableCell className="text-sm whitespace-nowrap">{formatDateRange(r.fromDate, r.toDate)}</TableCell>
              <TableCell><Badge variant="outline" className="rounded-lg">{r.leaveType}</Badge></TableCell>
              <TableCell className="text-sm max-w-[200px] truncate" title={r.reason}>{r.reason}</TableCell>
              <TableCell><StatusBadge status={r.status} /></TableCell>
              <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate" title={r.reviewerNote || ""}>
                {r.reviewerNote || "—"}
              </TableCell>
              {showReview && (
                <TableCell className="text-right">
                  {r.status === "PENDING" && onReview ? (
                    <Button size="sm" variant="outline" onClick={() => onReview(r)} className="rounded-lg h-8 text-xs">
                      Review
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">{r.reviewerName || "—"}</span>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function ManagementLeavePage() {
  const { userData } = useAuthStore();
  const [staffRequests, setStaffRequests] = useState<LeaveRequest[]>([]);
  const [studentRequests, setStudentRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewTarget, setReviewTarget] = useState<LeaveRequest | null>(null);
  const [search, setSearch] = useState("");
  const [myRequests, setMyRequests] = useState<LeaveRequest[]>([]);
  const [ownDialogOpen, setOwnDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const today = format(new Date(), "yyyy-MM-dd");
  const [form, setForm] = useState({ leaveType: "SICK" as LeaveType, fromDate: today, toDate: today, reason: "" });
  
  const showMyLeave = userData?.role !== "MANAGEMENT" && userData?.role !== "SUPER_ADMIN";

  const loadData = async () => {
    if (!userData?.madrassaId) return;
    setLoading(true);
    try {
      const [staffRes, studentRes, myRes] = await Promise.all([
        leaveService.getLeaveRequests(userData.madrassaId, { type: "STAFF" }, 100),
        leaveService.getLeaveRequests(userData.madrassaId, { type: "STUDENT" }, 100),
        leaveService.getLeaveRequests(userData.madrassaId, { type: "STAFF", requesterId: userData.uid }, 50),
      ]);
      setStaffRequests(staffRes.requests);
      setStudentRequests(studentRes.requests);
      setMyRequests(myRes.requests);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [userData]);

  const handleOwnSubmit = async () => {
    if (!userData?.madrassaId || !form.reason.trim()) {
      toast.error("Please provide a reason.");
      return;
    }
    setSubmitting(true);
    try {
      const uid = userData.uid || (userData as any).id || "SYSTEM";
      const data: CreateStaffLeaveData = {
        madrassaId: userData.madrassaId,
        userId: uid,
        staffName: userData.displayName,
        role: userData.role,
        leaveType: form.leaveType,
        fromDate: new Date(form.fromDate),
        toDate: new Date(form.toDate),
        reason: form.reason.trim(),
        createdBy: uid,
      };
      await leaveService.createStaffLeave(data);
      toast.success("Leave request submitted.");
      setOwnDialogOpen(false);
      setForm({ leaveType: "SICK", fromDate: today, toDate: today, reason: "" });
      await loadData();
    } catch (e: any) {
      toast.error(e.message || "Failed to submit leave.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStaff = staffRequests.filter(r =>
    !search || r.requesterName.toLowerCase().includes(search.toLowerCase())
  );
  const filteredStudents = studentRequests.filter(r =>
    !search || r.requesterName.toLowerCase().includes(search.toLowerCase())
  );

  const pendingStaff = staffRequests.filter(r => r.status === "PENDING").length;

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <CalendarOff className="h-6 w-6 text-primary" />
            Leave Management
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Review and manage all leave requests.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="w-full pl-9 rounded-xl"
            placeholder="Search by name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Tabs defaultValue="staff" className="space-y-4">
        <TabsList className="w-full sm:w-auto flex flex-wrap h-auto p-1 gap-1 bg-muted/60 rounded-xl">
          <TabsTrigger value="staff" className="gap-2 rounded-lg flex-1 sm:flex-initial">
            <UserCheck className="h-4 w-4" />
            <span>Staff Leave</span>
            {pendingStaff > 0 && (
              <Badge className="bg-amber-500 text-white text-xs ml-1 h-5 min-w-5 rounded-full px-1.5 py-0 flex items-center justify-center">
                {pendingStaff}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="students" className="gap-2 rounded-lg flex-1 sm:flex-initial">
            <Users className="h-4 w-4" />
            <span>Student Leave</span>
          </TabsTrigger>
          {showMyLeave && (
            <TabsTrigger value="my-leave" className="gap-2 rounded-lg flex-1 sm:flex-initial">
              <User className="h-4 w-4" />
              <span>My Leave</span>
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="staff">
          <Card className="rounded-xl shadow-xs">
            <CardHeader>
              <CardTitle className="text-base">Staff Leave Requests</CardTitle>
              <CardDescription>Teacher and Principal leave requests pending your approval.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading leave requests...</p>
                </div>
              ) : (
                <LeaveTable requests={filteredStaff} showReview onReview={setReviewTarget} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card className="rounded-xl shadow-xs">
            <CardHeader>
              <CardTitle className="text-base">Student Leave Requests</CardTitle>
              <CardDescription>Read-only view. Student leaves are approved by their class teachers.</CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground">Loading leave requests...</p>
                </div>
              ) : (
                <LeaveTable requests={filteredStudents} showReview={false} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showMyLeave && (
          <TabsContent value="my-leave">
            <Card className="rounded-xl shadow-xs">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">My Leave Requests</CardTitle>
                  <CardDescription>Your submitted leave requests and their status.</CardDescription>
                </div>
                <Button onClick={() => setOwnDialogOpen(true)} className="gap-2 rounded-xl self-start sm:self-auto">
                  <PlusCircle className="h-4 w-4" />
                  Request Leave
                </Button>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                {loading ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                    <Loader2 className="h-7 w-7 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Loading your leave requests...</p>
                  </div>
                ) : myRequests.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground bg-muted/10 rounded-xl border border-dashed my-2">
                    <User className="h-10 w-10 mx-auto mb-3 opacity-30 text-muted-foreground" />
                    <p className="font-medium text-sm text-foreground">You have not submitted any leave requests yet.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table className="min-w-[600px]">
                      <TableHeader>
                        <TableRow className="bg-muted/40">
                          <TableHead>Dates</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Reviewer Note</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {myRequests.map(r => (
                          <TableRow key={r.id}>
                            <TableCell className="text-sm whitespace-nowrap">{formatDateRange(r.fromDate, r.toDate)}</TableCell>
                            <TableCell><Badge variant="outline" className="rounded-lg">{r.leaveType}</Badge></TableCell>
                            <TableCell className="text-sm max-w-[200px] truncate" title={r.reason}>{r.reason}</TableCell>
                            <TableCell><StatusBadge status={r.status} /></TableCell>
                            <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate" title={r.reviewerNote || ""}>
                              {r.reviewerNote || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      <ReviewDialog request={reviewTarget} onClose={() => setReviewTarget(null)} onDone={loadData} />

      <Dialog open={ownDialogOpen} onOpenChange={setOwnDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request My Leave</DialogTitle>
            <DialogDescription>Your request will be reviewed by Management.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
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
                <Input type="date" min={today} value={form.fromDate} onChange={e => setForm(f => ({ ...f, fromDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>To Date</Label>
                <Input type="date" min={form.fromDate} value={form.toDate} onChange={e => setForm(f => ({ ...f, toDate: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reason <span className="text-red-500">*</span></Label>
              <Textarea 
                placeholder="Briefly explain your reason for leave..." 
                value={form.reason}
                onChange={e => setForm(f => ({ ...f, reason: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOwnDialogOpen(false)} disabled={submitting}>Cancel</Button>
            <Button onClick={handleOwnSubmit} disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
