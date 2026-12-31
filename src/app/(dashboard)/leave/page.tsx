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
import { CalendarOff, Clock, CheckCircle2, XCircle, Users, UserCheck, User, PlusCircle, Search, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import {
  MobileViewToggle,
  useMobileViewPreference,
} from "@/components/shared/MobileViewToggle";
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
      <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-xs font-semibold px-2.5 py-0.5">
        <CheckCircle2 className="h-3 w-3 mr-1 text-[#ABC270]" />
        Approved
      </Badge>
    );
  }
  if (status === "REJECTED") {
    return (
      <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 text-xs font-semibold px-2.5 py-0.5">
        <XCircle className="h-3 w-3 mr-1 text-[#FDA769]" />
        Rejected
      </Badge>
    );
  }
  return (
    <Badge className="bg-[#FEC868]/30 text-[#473C33] dark:text-[#FEC868] border-0 text-xs font-semibold px-2.5 py-0.5">
      <Clock className="h-3 w-3 mr-1 text-[#FEC868]" />
      Pending
    </Badge>
  );
}

function formatDateRange(from: any, to: any) {
  const f = from?.toDate ? from.toDate() : new Date(from);
  const t = to?.toDate ? to.toDate() : new Date(to);
  if (format(f, "yyyy-MM-dd") === format(t, "yyyy-MM-dd")) return format(f, "dd/MM/yyyy");
  return `${format(f, "dd/MM/yyyy")} – ${format(t, "dd/MM/yyyy")}`;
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
  const [mobileView, setMobileView] = useMobileViewPreference("leave_mobile_view");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const toggleExpand = (id: string) =>
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));

  if (requests.length === 0) {
    return (
      <div className="py-12 px-4 text-center text-muted-foreground my-2">
        <CalendarOff className="h-10 w-10 mx-auto mb-3 opacity-30 text-muted-foreground" />
        <p className="font-bold text-base text-foreground">No leave requests found</p>
        <p className="text-xs text-muted-foreground mt-1">There are no leave records matching your filter criteria.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Mobile Toolbar + Card/List View (shown below md) */}
      <div className="md:hidden space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {requests.length} request{requests.length === 1 ? "" : "s"}
          </span>
          <MobileViewToggle value={mobileView} onChange={setMobileView} />
        </div>

        {mobileView === "list" ? (
          <div className="rounded-2xl border border-border bg-card divide-y divide-border overflow-hidden">
            {requests.map((r) => {
              const rowKey = r.id || `${r.requesterName}-${formatDateRange(r.fromDate, r.toDate)}`;
              const isExpanded = !!expandedIds[rowKey];
              return (
                <div key={rowKey} className="px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleExpand(rowKey)}
                    className="w-full flex items-center gap-2.5 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-sm text-foreground truncate">{r.requesterName}</span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {formatDateRange(r.fromDate, r.toDate)} · {r.leaveType}
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 pt-2.5 border-t border-border/60 space-y-2 text-xs">
                      {r.reason && (
                        <p className="text-foreground/85 bg-muted/40 px-2.5 py-1.5 rounded-lg">{r.reason}</p>
                      )}
                      {r.reviewerNote && (
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-foreground">Note: </span>{r.reviewerNote}
                        </p>
                      )}
                      {showReview && (
                        <div className="flex items-center justify-between pt-0.5">
                          <span className="text-muted-foreground">
                            {r.reviewerName ? `By: ${r.reviewerName}` : "Pending review"}
                          </span>
                          {r.status === "PENDING" && onReview && (
                            <Button
                              size="sm"
                              onClick={() => onReview(r)}
                              className="rounded-lg h-7 px-3 text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33]"
                            >
                              Review
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {requests.map(r => (
              <div key={r.id} className="p-4 rounded-xl border border-border bg-card shadow-2xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-base text-foreground leading-snug">{r.requesterName}</h4>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">{formatDateRange(r.fromDate, r.toDate)}</p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="rounded-lg text-[11px] font-medium border-border">
                    {r.leaveType}
                  </Badge>
                  {r.reason && (
                    <p className="text-xs text-foreground/80 line-clamp-2 bg-muted/40 px-2.5 py-1 rounded-lg flex-1">
                      {r.reason}
                    </p>
                  )}
                </div>

                {r.reviewerNote && (
                  <p className="text-xs text-muted-foreground bg-muted/20 p-2 rounded-lg border border-border/60">
                    <span className="font-semibold text-foreground">Note: </span>{r.reviewerNote}
                  </p>
                )}

                {showReview && (
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{r.reviewerName ? `By: ${r.reviewerName}` : "Pending review"}</span>
                    {r.status === "PENDING" && onReview ? (
                      <Button size="sm" onClick={() => onReview(r)} className="rounded-xl h-9 px-4 text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] shadow-xs">
                        Review Request
                      </Button>
                    ) : null}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Desktop Table View (hidden on mobile) */}
      <div className="hidden md:block overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 border-b border-border/80">
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground pl-6">Name</TableHead>
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Dates</TableHead>
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Type</TableHead>
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Reason</TableHead>
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
              <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Reviewer Note</TableHead>
              {showReview && <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground pr-6">Action</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {requests.map(r => (
              <TableRow key={r.id} className="hover:bg-muted/20 transition-colors">
                <TableCell className="font-bold text-foreground text-sm pl-6">{r.requesterName}</TableCell>
                <TableCell className="text-sm font-medium whitespace-nowrap text-foreground">{formatDateRange(r.fromDate, r.toDate)}</TableCell>
                <TableCell><Badge variant="outline" className="rounded-lg text-xs font-medium border-border">{r.leaveType}</Badge></TableCell>
                <TableCell className="text-sm max-w-[200px] truncate text-muted-foreground" title={r.reason}>{r.reason}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate" title={r.reviewerNote || ""}>
                  {r.reviewerNote || "—"}
                </TableCell>
                {showReview && (
                  <TableCell className="text-right pr-6">
                    {r.status === "PENDING" && onReview ? (
                      <Button size="sm" onClick={() => onReview(r)} className="rounded-xl h-8 px-3 text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] shadow-xs cursor-pointer">
                        Review
                      </Button>
                    ) : (
                      <span className="text-xs font-medium text-muted-foreground">{r.reviewerName || "—"}</span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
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
        showMyLeave
          ? leaveService.getLeaveRequests(userData.madrassaId, { type: "STAFF", requesterId: userData.uid }, 50)
          : Promise.resolve({ requests: [] as LeaveRequest[], lastDoc: null }),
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <CalendarOff className="h-6 w-6 text-[#ABC270]" />
            Leave Management
          </h1>
          <p className="text-muted-foreground text-sm mt-1 font-medium">Review, approve, and track staff and student leaves.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            className="w-full pl-10 rounded-xl border-border bg-card h-10 text-sm"
            placeholder="Search by name..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Tabs defaultValue="staff" className="space-y-4">
        <div className="w-full overflow-x-auto pb-1">
          <TabsList className="inline-flex w-full sm:w-auto min-w-full sm:min-w-0 h-auto p-1.5 gap-1.5 bg-muted/60 rounded-2xl border border-border">
            <TabsTrigger 
              value="staff" 
              className="gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all flex-1 sm:flex-initial whitespace-nowrap justify-center"
            >
              <UserCheck className="h-4 w-4 shrink-0" />
              <span>Staff Leave</span>
              {pendingStaff > 0 && (
                <span className="bg-[#FEC868] text-[#473C33] font-bold text-[11px] ml-1 h-5 min-w-5 rounded-full px-1.5 flex items-center justify-center shrink-0">
                  {pendingStaff}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger 
              value="students" 
              className="gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all flex-1 sm:flex-initial whitespace-nowrap justify-center"
            >
              <Users className="h-4 w-4 shrink-0" />
              <span>Student Leave</span>
            </TabsTrigger>
            {showMyLeave && (
              <TabsTrigger 
                value="my-leave" 
                className="gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all flex-1 sm:flex-initial whitespace-nowrap justify-center"
              >
                <User className="h-4 w-4 shrink-0" />
                <span>My Leave</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        <TabsContent value="staff">
          <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <CardTitle className="text-base font-bold text-foreground">Staff Leave Requests</CardTitle>
              <CardDescription className="text-xs text-muted-foreground font-medium">Teacher and Principal leave requests pending your approval.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-5">
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
                  <p className="text-sm font-medium text-muted-foreground">Loading leave requests...</p>
                </div>
              ) : (
                <LeaveTable requests={filteredStaff} showReview onReview={setReviewTarget} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students">
          <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <CardTitle className="text-base font-bold text-foreground">Student Leave Requests</CardTitle>
              <CardDescription className="text-xs text-muted-foreground font-medium">Read-only view. Student leaves are approved by their class teachers.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-5">
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
                  <p className="text-sm font-medium text-muted-foreground">Loading leave requests...</p>
                </div>
              ) : (
                <LeaveTable requests={filteredStudents} showReview={false} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {showMyLeave && (
          <TabsContent value="my-leave">
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 pb-3 border-b border-border/60">
                <div>
                  <CardTitle className="text-base font-bold text-foreground">My Leave Requests</CardTitle>
                  <CardDescription className="text-xs text-muted-foreground font-medium">Your submitted leave requests and their status.</CardDescription>
                </div>
                <Button onClick={() => setOwnDialogOpen(true)} className="gap-2 rounded-xl self-start sm:self-auto bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs h-9 px-4 text-xs">
                  <PlusCircle className="h-4 w-4" />
                  Request Leave
                </Button>
              </CardHeader>
              <CardContent className="p-0 sm:p-5">
                {loading ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-2 text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
                    <p className="text-sm font-medium text-muted-foreground">Loading your leave requests...</p>
                  </div>
                ) : myRequests.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <User className="h-10 w-10 mx-auto mb-3 opacity-30 text-muted-foreground" />
                    <p className="font-bold text-base text-foreground">No personal leave requests</p>
                    <p className="text-xs text-muted-foreground mt-1">You have not submitted any leave requests yet.</p>
                  </div>
                ) : (
                  <LeaveTable requests={myRequests} showReview={false} />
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
