"use client";

import { useState, useEffect, useMemo } from "react";
import { FeeCategory, AssignedFee } from "@/types/schema";
import { Class } from "@/types/schema";
import { studentService } from "@/features/students/services/studentService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { classService } from "@/features/academic/services/classService";
import { useAuthStore } from "@/stores/authStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Loader2, Search, CheckCircle2, AlertTriangle, Clock, Zap, BookOpen, Users } from "lucide-react";
import { QuickCollectSheet } from "./QuickCollectSheet";
import { toast } from "sonner";

interface StudentFeeSearchClientProps {
  classes?: Class[]; // optional — loaded internally if not provided
}

// -----------------------------------------------
// Inline "Generate fees for this specific category"
// -----------------------------------------------
function GenerateFeeDialog({ category, madrassaId, academicYearId, onSuccess }: {
  category: FeeCategory;
  madrassaId: string;
  academicYearId: string;
  onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(new Date().getMonth().toString());
  const [loading, setLoading] = useState(false);
  const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const currentYear = new Date().getFullYear();

  const handleGenerate = async () => {
    try {
      setLoading(true);
      const count = await studentFeeService.generateMonthlyFees(
        madrassaId,
        academicYearId,
        null,
        category,
        parseInt(month) + 1,
        currentYear
      );
      if (count > 0) {
        toast.success(`Generated ${category.name} for ${count} students.`);
      } else {
        toast.info("Already generated or no active students found.");
      }
      setOpen(false);
      onSuccess();
    } catch (err: any) {
      toast.error(err.message || "Failed to generate fees.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        className="h-8 text-xs border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-400"
        onClick={() => setOpen(true)}
      >
        <Zap className="h-3 w-3 mr-1" /> Generate
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[340px]">
          <DialogHeader>
            <DialogTitle>Generate {category.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Select the billing month to generate <strong>{category.name}</strong> for all active students.
            </p>
            <div className="space-y-1.5">
              <Label>Month</Label>
              <Select value={month} onValueChange={setMonth}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i} value={i.toString()}>
                      {m} {currentYear}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground bg-muted rounded-md p-2">
              Next billing: <span className="font-semibold text-foreground">
                {MONTHS[parseInt(month)]} {currentYear}
              </span> — click Generate to create fees for all active students.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>Cancel</Button>
            <Button onClick={handleGenerate} disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// -----------------------------------------------
// Compact class card used in both views
// -----------------------------------------------
function ClassCard({ cls, stats, amount, onClick }: {
  cls: Class;
  stats: { totalStudents: number; assignedCount: number; paid: number; due: number; total: number; rate: number };
  amount: number;
  onClick: () => void;
}) {
  const isComplete = stats.rate === 100 && stats.assignedCount > 0 && stats.assignedCount === stats.totalStudents;
  return (
    <button
      onClick={onClick}
      className="bg-card border border-border rounded-2xl p-4 text-left hover:shadow-sm hover:border-[#ABC270] transition-all group w-full min-h-[110px] flex flex-col justify-between"
    >
      <div className="flex items-start justify-between w-full mb-2">
        <p className="font-bold text-sm text-foreground group-hover:text-[#5A7224] dark:group-hover:text-[#ABC270] transition-colors">{cls.name}</p>
        {isComplete ? (
          <CheckCircle2 className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0" />
        ) : stats.due > 0 ? (
          <AlertTriangle className="h-4 w-4 text-[#FDA769] shrink-0" />
        ) : (
          <Clock className="h-4 w-4 text-muted-foreground/30 shrink-0" />
        )}
      </div>
      <div className="w-full">
        {stats.assignedCount > 0 ? (
          <>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden mb-1.5">
              <div
                className={`h-full rounded-full transition-all ${isComplete ? "bg-[#ABC270]" : "bg-[#FEC868]"}`}
                style={{ width: `${stats.rate}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-xs">
              <span className="text-muted-foreground font-medium">{stats.rate}% collected</span>
              <span className="text-muted-foreground font-medium">{stats.assignedCount}/{stats.totalStudents}</span>
            </div>
            {stats.due > 0 && (
              <p className="text-xs font-bold text-red-600 dark:text-red-400 mt-1">
                Rs.{stats.due.toLocaleString("en-IN")} pending
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-muted-foreground font-medium">{stats.totalStudents} students · Ready</p>
        )}
      </div>
    </button>
  );
}

// -----------------------------------------------
// Main component
// -----------------------------------------------
export function StudentFeeSearchClient({ classes: classesProp }: StudentFeeSearchClientProps) {
  const { userData, currentAcademicYear } = useAuthStore();
  const isManagementOrPrincipal = userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";
  const isTeacher = userData?.role === "TEACHER";

  const [isLoading, setIsLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  // Data
  const [feeCategories, setFeeCategories] = useState<FeeCategory[]>([]);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [allStudentFees, setAllStudentFees] = useState<any[]>([]);
  const [loadedClasses, setLoadedClasses] = useState<Class[]>([]);

  // Navigation state
  const [selectedCategory, setSelectedCategory] = useState<FeeCategory | null>(null);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);

  // Table state
  const [nameSearch, setNameSearch] = useState("");

  // Collect sheet
  const [collectTarget, setCollectTarget] = useState<{ student: any; assignedFees: AssignedFee[] } | null>(null);

  // Auto-assign state (for one-time fees)
  const [isAutoAssigning, setIsAutoAssigning] = useState(false);

  // Load all data once
  useEffect(() => {
    if (!userData?.madrassaId || !currentAcademicYear?.id) {
      setIsLoading(false);
      return;
    }
    const load = async () => {
      try {
        setIsLoading(true);
        const [catRes, { students }, allFees, classRes] = await Promise.all([
          feeCategoryService.getFeeCategories(userData.madrassaId, { status: "ACTIVE" }, 100),
          studentService.searchStudents(userData.madrassaId, { status: "ACTIVE" }, 5000),
          studentFeeService.getAllStudentFees(userData.madrassaId, currentAcademicYear.id!),
          classService.getClasses(userData.madrassaId, "ACTIVE", undefined, 200),
        ]);

        let targetClasses = (classesProp && classesProp.length > 0) ? classesProp : classRes.classes;
        let targetStudents = students;
        let targetFees = allFees;

        if (userData?.role === "TEACHER") {
          const assignedIds = (userData as any)?.assignedClassIds || [];
          targetClasses = targetClasses.filter((c: any) => assignedIds.includes(c.id as string));
          targetStudents = students.filter((s: any) => assignedIds.includes(s.classId));
          const allowedStudentIds = new Set(targetStudents.map((s: any) => s.id));
          targetFees = allFees.filter((f: any) => allowedStudentIds.has(f.studentId));
        }

        setFeeCategories(catRes.categories);
        setAllStudents(targetStudents);
        setAllStudentFees(targetFees);
        setLoadedClasses(targetClasses);
      } catch {
        toast.error("Failed to load fee data.");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [userData?.madrassaId, currentAcademicYear?.id, refreshKey, userData?.role, (userData as any)?.assignedClassIds]);

  // Ensure selectedClass belongs to assigned classes for teachers
  useEffect(() => {
    if (userData?.role === "TEACHER" && selectedClass) {
      const assignedIds = (userData as any)?.assignedClassIds || [];
      if (!assignedIds.includes(selectedClass.id as string)) {
        setSelectedClass(null);
      }
    }
  }, [userData, selectedClass]);

  // Auto-assign one-time fees to all students in the class when the table view opens
  useEffect(() => {
    if (!selectedCategory || !selectedClass || selectedCategory.recurring) return;
    if (!userData?.madrassaId || !currentAcademicYear?.id) return;

    const unassignedStudents = allStudents
      .filter(s => s.classId === selectedClass.id)
      .filter(s => {
        const fee = allStudentFees.find((f: any) => f.studentId === s.id as string);
        if (!fee) return true;
        return !(fee.assignedFees || []).some(
          (af: any) => af.feeCategoryId === selectedCategory.id && af.status !== "CANCELLED" && af.status !== "WAIVED"
        );
      });

    if (unassignedStudents.length === 0) return;

    const assign = async () => {
      try {
        setIsAutoAssigning(true);
        const ids = unassignedStudents.map(s => s.id as string);
        await studentFeeService.assignBulkFee(
          userData.madrassaId,
          currentAcademicYear.id!,
          ids,
          selectedCategory,
          selectedClass.id as string
        );
        refresh();
      } catch {
        toast.error("Failed to auto-assign fees to students.");
      } finally {
        setIsAutoAssigning(false);
      }
    };
    assign();
  }, [selectedCategory?.id, selectedClass?.id]);

  // Which classes apply to a fee category
  const getApplicableClasses = (cat: FeeCategory): Class[] => {
    if (cat.isClassWise && cat.classAmounts && Object.keys(cat.classAmounts).length > 0) {
      return loadedClasses.filter(c => (cat.classAmounts![c.id as string] ?? 0) > 0);
    }
    return loadedClasses;
  };

  // Per-class stats for a category
  const getCategoryClassStats = (cat: FeeCategory, cls: Class) => {
    const feesMap = new Map(allStudentFees.map(f => [f.studentId, f]));
    const studentsInClass = allStudents.filter(s => s.classId === cls.id);
    let assignedCount = 0, paid = 0, due = 0, total = 0;

    studentsInClass.forEach(s => {
      const fee = feesMap.get(s.id as string);
      if (!fee) return;
      const matching = (fee.assignedFees || []).filter(
        (af: any) => af.feeCategoryId === cat.id && af.status !== "CANCELLED" && af.status !== "WAIVED"
      );
      if (matching.length > 0) {
        assignedCount++;
        matching.forEach((af: any) => {
          paid += af.paidAmount || 0;
          due += af.dueAmount || 0;
          total += af.amount || 0;
        });
      }
    });

    const rate = total > 0 ? Math.round((paid / total) * 100) : 0;
    return { totalStudents: studentsInClass.length, assignedCount, paid, due, total, rate };
  };

  // Fee amount for a class
  const getFeeAmount = (cat: FeeCategory, cls: Class) =>
    cat.isClassWise && cat.classAmounts?.[cls.id as string]
      ? cat.classAmounts[cls.id as string]!
      : cat.amount;

  // Students for table view (category × class)
  const tableData = useMemo(() => {
    if (!selectedCategory || !selectedClass) return [];
    const feesMap = new Map(allStudentFees.map(f => [f.studentId, f]));
    return allStudents
      .filter(s => s.classId === selectedClass.id)
      .map(s => {
        const fee = feesMap.get(s.id as string);
        const assignedFees: AssignedFee[] = (fee?.assignedFees || []).filter(
          (af: any) => af.feeCategoryId === selectedCategory.id && af.status !== "CANCELLED" && af.status !== "WAIVED"
        );
        // Sort chronologically: oldest month/year first
        assignedFees.sort((a: any, b: any) => {
          if (a.year !== undefined && b.year !== undefined && a.year !== b.year) return a.year - b.year;
          if (a.month !== undefined && b.month !== undefined && a.month !== b.month) return a.month - b.month;
          return (a.assignedAt?.toMillis?.() || 0) - (b.assignedAt?.toMillis?.() || 0);
        });

        const pendingFees = assignedFees.filter(af => af.status !== "PAID" && af.dueAmount > 0);
        const totalAmount = assignedFees.reduce((sum, af) => sum + (af.amount || 0), 0);
        const totalPaid = assignedFees.reduce((sum, af) => sum + (af.paidAmount || 0), 0);
        const totalDue = assignedFees.reduce((sum, af) => sum + (af.dueAmount || 0), 0);

        let overallStatus: "PAID" | "PARTIAL" | "UNPAID" | "UNASSIGNED" = "UNASSIGNED";
        if (assignedFees.length > 0) {
          if (totalDue === 0) {
            overallStatus = "PAID";
          } else if (totalPaid > 0) {
            overallStatus = "PARTIAL";
          } else {
            overallStatus = "UNPAID";
          }
        }

        return {
          ...s,
          assignedFees,
          pendingFees,
          totalAmount,
          totalPaid,
          totalDue,
          overallStatus,
        };
      });
  }, [selectedCategory, selectedClass, allStudents, allStudentFees]);

  const filteredTable = useMemo(() => {
    if (!nameSearch.trim()) return tableData;
    const q = nameSearch.toLowerCase();
    return tableData.filter(s => s.name?.toLowerCase().includes(q) || s.admissionNo?.toLowerCase().includes(q));
  }, [tableData, nameSearch]);

  const statusBadge = (status: string) => {
    if (status === "PAID") return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 text-[10px] font-bold">PAID</Badge>;
    if (status === "WAIVED") return <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-0 text-[10px] font-bold">WAIVED</Badge>;
    if (status === "PARTIAL") return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-0 text-[10px] font-bold">PARTIAL</Badge>;
    if (status === "UNPAID") return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px] font-bold">UNPAID</Badge>;
    return <Badge className="bg-muted text-muted-foreground border-0 text-[10px] font-bold">UNASSIGNED</Badge>;
  };

  const formatFeeMonth = (af: AssignedFee) => {
    if (af.month && af.year) {
      const d = new Date(af.year, af.month - 1, 1);
      return d.toLocaleString("en-US", { month: "short", year: "2-digit" });
    }
    return af.feeName;
  };

  const refresh = () => setRefreshKey(k => k + 1);

  // ==========================
  // VIEW: STUDENT TABLE (fee × class)
  // ==========================
  if (selectedCategory && selectedClass) {
    const catAmount = getFeeAmount(selectedCategory, selectedClass);
    const tableStats = {
      paid: filteredTable.reduce((s, t) => s + (t.totalPaid || 0), 0),
      due: filteredTable.reduce((s, t) => s + (t.totalDue || 0), 0),
      paidCount: filteredTable.filter(t => t.assignedFees.length > 0 && t.totalDue === 0).length,
      unpaidCount: filteredTable.filter(t => t.totalDue > 0).length,
    };
    return (
      <div className="space-y-4 animate-in slide-in-from-right-3 duration-300">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm flex-wrap">
          <button onClick={() => { setSelectedCategory(null); setSelectedClass(null); setNameSearch(""); }}
            className="text-muted-foreground hover:text-foreground flex items-center gap-1 font-medium transition-colors">
            <ArrowLeft className="h-4 w-4" /> All Fees
          </button>
          <span className="text-muted-foreground">/</span>
          <button onClick={() => { setSelectedClass(null); setNameSearch(""); }}
            className="text-muted-foreground hover:text-foreground font-medium transition-colors">
            {selectedCategory.name}
          </button>
          <span className="text-muted-foreground">/</span>
          <span className="font-bold text-foreground">{selectedClass.name}</span>
          <span className="ml-auto text-xs text-muted-foreground">Rs.{catAmount.toLocaleString("en-IN")}/student</span>
        </div>

        {/* Auto-assign spinner */}
        {isAutoAssigning && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted rounded-lg px-4 py-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Assigning fee to all students in this class...
          </div>
        )}

        {/* Mini stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Collected", value: `Rs.${tableStats.paid.toLocaleString("en-IN")}`, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Outstanding", value: `Rs.${tableStats.due.toLocaleString("en-IN")}`, color: tableStats.due > 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground" },
            { label: "Fully Paid", value: `${tableStats.paidCount} / ${filteredTable.length}`, color: "text-foreground" },
            { label: "Unpaid / Partial", value: tableStats.unpaidCount.toString(), color: tableStats.unpaidCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground" },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-xl p-3.5 sm:p-4 shadow-xs">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{s.label}</p>
              <p className={`font-bold text-lg sm:text-xl mt-1 tracking-tight ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by student name or admission no..."
            value={nameSearch} 
            onChange={e => setNameSearch(e.target.value)}
            className="pl-10 h-10 rounded-xl border-border bg-card text-sm" 
          />
        </div>

        {/* Mobile View: Student Fee Cards (hidden on desktop) */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {filteredTable.length === 0 ? (
            <div className="py-10 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
              <p className="font-bold text-base text-foreground">No students found</p>
              <p className="text-xs text-muted-foreground mt-1">Try another search name.</p>
            </div>
          ) : (
            filteredTable.map(s => {
              const isAllPaid = s.assignedFees.length > 0 && s.totalDue === 0;
              return (
                <div key={s.id as string} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-base text-foreground leading-snug">{s.name}</h4>
                      <p className="font-mono text-xs text-muted-foreground mt-0.5">{s.admissionNo || "—"}</p>
                    </div>
                    {statusBadge(s.overallStatus)}
                  </div>

                  {/* Months breakdown badges */}
                  <div>
                    {s.assignedFees.length === 0 ? (
                      <span className="text-muted-foreground text-xs italic">Not assigned</span>
                    ) : s.pendingFees.length === 0 ? (
                      <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-lg w-fit border border-emerald-200/60 dark:border-emerald-800/40">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> All cleared ({s.assignedFees.length} months)
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {s.pendingFees.slice(0, 3).map((pf: AssignedFee) => (
                          <Badge
                            key={pf.id}
                            variant="outline"
                            className="text-[10px] font-semibold bg-rose-50/80 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/40 py-0.5 px-2 rounded-md"
                          >
                            {formatFeeMonth(pf)}: Rs.{pf.dueAmount.toLocaleString("en-IN")}
                          </Badge>
                        ))}
                        {s.pendingFees.length > 3 && (
                          <Badge className="text-[10px] font-medium border border-border bg-muted/60 text-muted-foreground py-0.5 px-2 rounded-md">
                            +{s.pendingFees.length - 3} more
                          </Badge>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Summary & Action */}
                  <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-muted-foreground font-medium">Pending: </span>
                      {isAllPaid ? (
                        <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400">Cleared ✓</span>
                      ) : s.totalDue > 0 ? (
                        <span className="font-bold text-sm text-rose-600 dark:text-rose-400">Rs.{s.totalDue.toLocaleString("en-IN")}</span>
                      ) : (
                        <span className="font-medium text-xs text-muted-foreground">Rs.0</span>
                      )}
                    </div>

                    {s.totalDue > 0 ? (
                      <Button
                        size="sm"
                        className="rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs h-8 px-3.5 text-xs"
                        onClick={() => setCollectTarget({ student: s, assignedFees: s.assignedFees })}
                      >
                        Collect Fee
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground font-medium">Paid ✓</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop View: Student table */}
        <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden hidden sm:block">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border/80 bg-muted/30">
                    <TableHead className="pl-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Student</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Months / Breakdown</TableHead>
                    <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Total Fee</TableHead>
                    <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Paid</TableHead>
                    <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Due</TableHead>
                    <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground pr-6">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-border">
                  {filteredTable.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">No students found.</TableCell>
                    </TableRow>
                  ) : filteredTable.map(s => {
                    const isAllPaid = s.assignedFees.length > 0 && s.totalDue === 0;
                    return (
                      <TableRow key={s.id as string} className="hover:bg-muted/20 transition-colors">
                        <TableCell className="pl-6">
                          <p className="font-bold text-sm text-foreground">{s.name}</p>
                          <p className="text-xs text-muted-foreground font-mono mt-0.5">{s.admissionNo || "—"}</p>
                        </TableCell>
                        <TableCell>
                          {s.assignedFees.length === 0 ? (
                            <span className="text-muted-foreground text-xs italic">Not assigned</span>
                          ) : s.pendingFees.length === 0 ? (
                            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> All cleared ({s.assignedFees.length} mo)
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1 max-w-[280px]">
                              {s.pendingFees.slice(0, 3).map((pf: AssignedFee) => (
                                <Badge
                                  key={pf.id}
                                  variant="outline"
                                  className="text-[10px] font-semibold bg-rose-50/80 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/40 py-0.5 px-2 rounded-md"
                                >
                                  {formatFeeMonth(pf)}: Rs.{pf.dueAmount.toLocaleString("en-IN")}
                                </Badge>
                              ))}
                              {s.pendingFees.length > 3 && (
                                <Badge className="text-[10px] font-medium border border-border bg-muted text-muted-foreground py-0.5 px-1.5 rounded-md">
                                  +{s.pendingFees.length - 3} more
                                </Badge>
                              )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-sm font-medium text-foreground">
                          {s.assignedFees.length > 0 ? `Rs.${s.totalAmount.toLocaleString("en-IN")}` : "—"}
                        </TableCell>
                        <TableCell className="text-right text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                          {s.assignedFees.length > 0 ? `Rs.${s.totalPaid.toLocaleString("en-IN")}` : "—"}
                        </TableCell>
                        <TableCell className="text-right text-sm font-bold">
                          {isAllPaid ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">✓ Cleared</span>
                          ) : s.assignedFees.length > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">Rs.{s.totalDue.toLocaleString("en-IN")}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>{statusBadge(s.overallStatus)}</TableCell>
                        <TableCell className="text-right pr-6">
                          {s.totalDue > 0 ? (
                            <Button
                              size="sm"
                              className="text-xs font-semibold h-8 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
                              onClick={() => setCollectTarget({ student: s, assignedFees: s.assignedFees })}
                            >
                              Collect
                            </Button>
                          ) : s.assignedFees.length > 0 ? (
                            <span className="text-xs text-muted-foreground font-medium">Paid ✓</span>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {collectTarget && currentAcademicYear?.id && (
          <QuickCollectSheet
            isOpen={!!collectTarget}
            onClose={() => setCollectTarget(null)}
            student={collectTarget.student}
            category={selectedCategory}
            assignedFees={collectTarget.assignedFees}
            academicYearId={currentAcademicYear.id}
            madrassaId={userData?.madrassaId || ""}
            onSuccess={() => { setCollectTarget(null); refresh(); }}
          />
        )}
      </div>
    );
  }

  // ==========================
  // VIEW: FEE GRID (default — grouped by fee name)
  // ==========================
  const recurringCats = feeCategories.filter(c => c.recurring);
  const oneTimeCats = feeCategories.filter(c => !c.recurring);

  if (isLoading) {
    return <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  if (isTeacher && loadedClasses.length === 0) {
    return (
      <div className="text-center py-16 bg-card border border-dashed rounded-xl p-8 max-w-lg mx-auto">
        <Users className="h-10 w-10 mx-auto mb-3 text-muted-foreground opacity-40" />
        <h3 className="font-semibold text-base mb-1">No Assigned Classes</h3>
        <p className="text-sm text-muted-foreground">
          You have not been assigned to any classes yet. Please contact management or your principal to assign classes to your account.
        </p>
      </div>
    );
  }

  if (feeCategories.length === 0) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-20" />
        <p className="font-medium">No fee categories found.</p>
        <p className="text-sm mt-1">Go to <strong>Settings → Fee Management</strong> to create fee categories.</p>
      </div>
    );
  }

  const FeeSection = ({ categories, label, badgeLabel, badgeClass }: { categories: FeeCategory[]; label: string; badgeLabel: string; badgeClass: string; }) => {
    if (categories.length === 0) return null;
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-2 border-b pb-2">
          <h3 className="font-bold text-sm text-foreground">{label}</h3>
          <Badge className={`border-0 text-[10px] ${badgeClass}`}>{badgeLabel}</Badge>
        </div>
        <div className="space-y-6">
          {categories.map(cat => {
            const applicable = getApplicableClasses(cat);
            return (
              <div key={cat.id as string} className="space-y-3">
                {/* Fee heading row */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <button
                      onClick={() => setSelectedCategory(cat)}
                      className="font-semibold text-base hover:text-primary transition-colors text-left"
                    >
                      {cat.name}
                    </button>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {cat.isClassWise ? "Class-wise pricing" : `Rs.${cat.amount.toLocaleString("en-IN")}/student`}
                      {applicable.length > 0 && ` · ${applicable.length} classes`}
                    </p>
                  </div>
                  {cat.recurring && isManagementOrPrincipal && currentAcademicYear?.id && (
                    <GenerateFeeDialog
                      category={cat}
                      madrassaId={userData?.madrassaId || ""}
                      academicYearId={currentAcademicYear.id}
                      onSuccess={refresh}
                    />
                  )}
                </div>

                {/* Class cards */}
                {applicable.length === 0 ? (
                  <p className="text-xs text-muted-foreground pl-1">
                    {isTeacher
                      ? "No assigned classes configured for this fee category."
                      : cat.isClassWise
                        ? "No classes configured. Go to Settings → Fee Management to set class-wise amounts."
                        : "No classes found."}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                    {applicable.map(cls => (
                      <ClassCard
                        key={cls.id as string}
                        cls={cls}
                        stats={getCategoryClassStats(cat, cls)}
                        amount={getFeeAmount(cat, cls)}
                        onClick={() => { setSelectedCategory(cat); setSelectedClass(cls); }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <FeeSection
        categories={recurringCats}
        label="Recurring Fees"
        badgeLabel="Monthly / Periodic"
        badgeClass="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
      />
      <FeeSection
        categories={oneTimeCats}
        label="One-Time Fees"
        badgeLabel="Book Fee, Exam Fee, etc."
        badgeClass="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
      />
    </div>
  );
}