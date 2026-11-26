"use client";

import { useEffect, useState, Suspense } from "react";
import { studentService } from "@/features/students/services/studentService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { paymentService } from "@/features/fees/services/paymentService";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { classService } from "@/features/academic/services/classService";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/authStore";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CreditCard, History, Loader2, Wallet } from "lucide-react";
import { format } from "date-fns";
import dynamic from "next/dynamic";

const ReceiptModal = dynamic(
  () => import("@/features/fees/components/ReceiptModal").then(m => ({ default: m.ReceiptModal })),
  { ssr: false }
);

function ParentFeesDashboardContent() {
  const { userData, currentAcademicYear, madrassa } = useAuthStore();
  const searchParams = useSearchParams();
  const requestedStudentId = searchParams?.get("studentId");

  const [students, setStudents] = useState<any[]>([]);
  const [activeStudent, setActiveStudent] = useState<any>(null);
  const [feeSummary, setFeeSummary] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudent, setLoadingStudent] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<any | null>(null);

  // Load children list on mount
  useEffect(() => {
    async function init() {
      if (!userData?.madrassaId || !currentAcademicYear?.id || userData.role !== "PARENT") {
        if (userData) setLoading(false);
        return;
      }
      try {
        const parentIdentifier = (userData as any).domainId || userData.id;
        const myStudents = await studentService.getStudentsByParent(userData.madrassaId, parentIdentifier);
        setStudents(myStudents);
        let target = myStudents[0];
        if (requestedStudentId) {
          const found = myStudents.find((s: any) => (s.id || s.studentId) === requestedStudentId);
          if (found) target = found;
        }
        if (target) await loadStudentData(target, myStudents);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [userData, currentAcademicYear]);

  const loadStudentData = async (student: any, allStudents?: any[]) => {
    if (!userData?.madrassaId || !currentAcademicYear?.id) return;
    const stuList = allStudents || students;
    setLoadingStudent(true);
    try {
      const studentId = student.id || student.studentId;

      const [fees, pmts, feeCatsResult, classesResult] = await Promise.all([
        studentFeeService.getStudentFees(studentId, currentAcademicYear.id),
        paymentService.getStudentPayments(userData.madrassaId, studentId, currentAcademicYear.id),
        feeCategoryService.getFeeCategories(userData.madrassaId, undefined, 100),
        classService.getClasses(userData.madrassaId, undefined, undefined, 100),
      ]);

      const feeCatMap = new Map(feeCatsResult.categories.map((c: any) => [c.id, c.name]));
      const classMap = new Map(classesResult.classes.map((c: any) => [c.id, c.name]));

      const enrichedStudent = { ...student };
      if (student.classId) enrichedStudent.className = classMap.get(student.classId) || student.classId;
      pmts.forEach((p: any) => {
        if (p.feeCategoryId && !p.feeName) p.feeName = feeCatMap.get(p.feeCategoryId) || p.feeCategoryId;
      });

      setActiveStudent(enrichedStudent);
      setFeeSummary(fees);
      setPayments(pmts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStudent(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-muted-foreground text-sm">Loading fee dashboard...</p>
    </div>
  );
  if (!currentAcademicYear?.id) return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center text-muted-foreground">
      <Wallet className="h-10 w-10 opacity-30" />
      <p className="text-sm">No active academic year found.</p>
    </div>
  );
  if (!activeStudent) return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-center text-muted-foreground">
      <Wallet className="h-10 w-10 opacity-30" />
      <p className="text-sm">No student records found for your account.</p>
    </div>
  );

  // FIX: Use assignedFees (not fees)
  const outstandingFees = feeSummary?.assignedFees?.filter((f: any) => f.dueAmount > 0) || [];
  const totalDue = feeSummary?.dueAmount || 0;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <CreditCard className="h-6 w-6 text-[#ABC270]" />
            Fee Account
          </h1>
          <p className="text-muted-foreground mt-1 text-sm font-medium">
            {madrassa?.name || "Institution"} · {currentAcademicYear.name}
          </p>
        </div>

        {/* Child selector (clean, consistent with other pages) */}
        {students.length > 1 && (
          <div className="w-full sm:w-auto">
            <div className="inline-flex p-1 bg-muted/50 rounded-2xl border border-border gap-1 w-full sm:w-auto overflow-x-auto">
              {students.map((s: any) => {
                const sid = s.id || s.studentId;
                const isActive = activeStudent?.id === sid || activeStudent?.studentId === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => { setActiveStudent(s); loadStudentData(s); }}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 shrink-0 ${isActive
                      ? "bg-[#ABC270] text-[#473C33] shadow-xs font-bold"
                      : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                      }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${isActive ? "bg-[#473C33]" : "bg-muted-foreground/30"}`} />
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {loadingStudent ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[#ABC270]" />
        </div>
      ) : (
        <>
          {/* Student info card */}
          <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
            <CardContent className="p-5 sm:p-6">
              <div className="flex items-center gap-3.5 mb-5">
                <div className="h-12 w-12 rounded-xl bg-[#ABC270]/20 flex items-center justify-center text-[#473C33] font-bold text-lg border border-[#ABC270]/30 shrink-0">
                  {activeStudent.name?.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h2 className="font-bold text-lg sm:text-xl text-foreground tracking-tight">{activeStudent.name}</h2>
                  <p className="text-sm text-muted-foreground font-medium">{activeStudent.className || "Class Not Assigned"}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-muted/40 border border-border/80 rounded-xl p-3.5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Fee</p>
                  <p className="font-bold text-lg text-foreground mt-1">Rs.{(feeSummary?.totalAmount || 0).toLocaleString("en-IN")}</p>
                </div>
                <div className="bg-[#ABC270]/15 border border-[#ABC270]/30 rounded-xl p-3.5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#473C33] dark:text-[#ABC270]">Paid Amount</p>
                  <p className="font-bold text-lg text-[#473C33] dark:text-[#ABC270] mt-1">Rs.{(feeSummary?.paidAmount || 0).toLocaleString("en-IN")}</p>
                </div>
                <div className={`rounded-xl p-3.5 text-center border ${totalDue > 0
                  ? "bg-[#FDA769]/15 border-[#FDA769]/40 text-[#FDA769]"
                  : "bg-muted/30 border-border text-muted-foreground"
                  }`}>
                  <p className={`text-xs font-semibold uppercase tracking-wider ${totalDue > 0 ? "text-[#FDA769]" : "text-muted-foreground"}`}>Pending Due</p>
                  <p className={`font-bold text-lg mt-1 ${totalDue > 0 ? "text-[#FDA769]" : "text-foreground"}`}>
                    Rs.{totalDue.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Outstanding dues */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#ABC270]" />
              <h2 className="text-lg font-bold text-foreground">Outstanding Dues</h2>
            </div>
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardContent className="p-0">
                {outstandingFees.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-[#ABC270]/20 flex items-center justify-center text-[#ABC270] mb-3">
                      <CheckCircle2 className="w-6 h-6 text-[#ABC270]" />
                    </div>
                    <h3 className="font-bold text-base text-foreground">All dues are cleared!</h3>
                    <p className="text-sm text-muted-foreground mt-1 max-w-sm">
                      There are no pending fee installments for {activeStudent.name}.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {outstandingFees.map((fee: any) => (
                      <div key={fee.id} className="flex justify-between items-center p-4 sm:p-5 hover:bg-muted/20 transition-colors">
                        <div>
                          <h3 className="font-bold text-sm sm:text-base text-foreground">{fee.feeName}</h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            Total: Rs.{fee.amount?.toLocaleString("en-IN")} · Paid: Rs.{fee.paidAmount?.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-0.5">Due</p>
                          <p className="font-bold text-[#FDA769] text-base sm:text-lg">Rs.{fee.dueAmount.toLocaleString("en-IN")}</p>
                        </div>
                      </div>
                    ))}
                    <div className="p-4 sm:p-5 flex justify-between items-center bg-muted/40 font-semibold">
                      <span className="text-foreground">Total Outstanding</span>
                      <span className="font-bold text-[#FDA769] text-lg sm:text-xl">Rs.{totalDue.toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            {totalDue > 0 && (
              <p className="text-xs sm:text-sm text-muted-foreground text-center font-medium">
                Please visit the institution office to complete cash/card fee payments.
              </p>
            )}
          </section>

          {/* Payment history */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-[#ABC270]" />
              <h2 className="text-lg font-bold text-foreground">Payment History</h2>
            </div>
            <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden">
              <CardContent className="p-0">
                {payments.length === 0 ? (
                  <div className="text-center py-10 px-4 text-muted-foreground text-sm font-medium">
                    No payment history recorded yet.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {payments.map((p: any) => (
                      <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 gap-3 hover:bg-muted/20 transition-colors">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-base text-foreground">Rs.{p.amount.toLocaleString("en-IN")}</p>
                            <Badge className="text-[11px] font-semibold border-0 bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
                              {p.feeName || "Fee"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground font-medium">
                            {p.createdAt?.toMillis ? format(new Date(p.createdAt.toMillis()), "dd MMM yyyy") : "—"} · {p.paymentMethod} · #{p.paymentNo || p.receiptNo || p.id}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 px-4 text-xs font-semibold rounded-xl border-border hover:bg-muted"
                            onClick={() => setReceiptPayment(p)}
                          >
                            View Receipt
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}

      {/* Receipt download modal */}
      <ReceiptModal
        payment={receiptPayment}
        studentName={activeStudent?.name}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );
}

export default function ParentFeesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground animate-pulse">Loading dashboard...</div>}>
      <ParentFeesDashboardContent />
    </Suspense>
  );
}