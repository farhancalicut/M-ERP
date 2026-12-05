"use client";

import { useState, useEffect, useMemo } from "react";
import { FeeCategory, AssignedFee, Class } from "@/types/schema";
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
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Zap,
  BookOpen,
  Users,
  Wallet,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
} from "lucide-react";
import { QuickCollectSheet } from "./QuickCollectSheet";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface StudentFeeSearchClientProps {
  classes?: Class[]; // optional — loaded internally if not provided
}

interface ClassCategoryStats {
  totalStudents: number;
  assignedCount: number;
  paidCount: number;
  unpaidCount: number;
  paid: number;
  due: number;
  total: number;
  rate: number;
}

type CardFilter = "ALL" | "PENDING" | "CLEARED";

function formatTitleCase(text: string): string {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// -----------------------------------------------
// Inline "Generate fees for this specific category"
// -----------------------------------------------
function GenerateFeeDialog({
  category,
  madrassaId,
  academicYearId,
  onSuccess,
}: {
  category: FeeCategory;
  madrassaId: string;
  academicYearId: string;
  onSuccess: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(new Date().getMonth().toString());
  const [loading, setLoading] = useState(false);
  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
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
        className="h-9 px-3.5 text-xs font-bold rounded-xl bg-[#FEC868] hover:bg-[#FEC868]/90 text-[#473C33] border border-[#E6A93E]/60 shadow-xs transition-all hover:shadow-sm cursor-pointer"
        onClick={() => setOpen(true)}
      >
        <Zap className="h-3.5 w-3.5 mr-1.5 fill-current" /> Generate Monthly Fee
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[360px]">
          <DialogHeader>
            <DialogTitle>Generate {formatTitleCase(category.name)}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Select the billing month to generate <strong>{category.name}</strong> for all active students.
            </p>
            <div className="space-y-1.5">
              <Label>Billing Month</Label>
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
            <p className="text-xs text-muted-foreground bg-muted rounded-lg p-2.5">
              Billing period:{" "}
              <span className="font-semibold text-foreground">
                {MONTHS[parseInt(month)]} {currentYear}
              </span>{" "}
              — fees will be created for all active students who don&apos;t have this month yet.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancel
            </Button>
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
// Clear, uniform Class Card
// -----------------------------------------------
function ClassCard({
  cls,
  stats,
  amount,
  recurring,
  onClick,
}: {
  cls: Class;
  stats: ClassCategoryStats;
  amount: number;
  recurring: boolean;
  onClick: () => void;
}) {
  const isEmpty = stats.totalStudents === 0;
  const isComplete = !isEmpty && stats.assignedCount > 0 && stats.due === 0;
  const hasDue = stats.due > 0;

  let statusPill = {
    label: "Not Generated",
    cls: "bg-muted text-muted-foreground border-border",
    icon: Clock,
  };
  if (isEmpty) {
    statusPill = {
      label: "No Students",
      cls: "bg-muted/70 text-muted-foreground border-border/60",
      icon: Users,
    };
  } else if (isComplete) {
    statusPill = {
      label: "Cleared",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50",
      icon: CheckCircle2,
    };
  } else if (hasDue) {
    statusPill = {
      label: "Pending",
      cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/50",
      icon: AlertTriangle,
    };
  }

  const StatusIcon = statusPill.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "bg-card border rounded-xl p-4 text-left transition-all group w-full flex flex-col justify-between gap-3 cursor-pointer",
        isEmpty
          ? "border-border/60 opacity-70 hover:opacity-100 hover:border-border"
          : hasDue
            ? "border-[#E3DED4] dark:border-border hover:border-[#FDA769] hover:shadow-sm"
            : isComplete
              ? "border-[#ABC270]/50 hover:border-[#ABC270] hover:shadow-sm"
              : "border-border hover:border-[#ABC270] hover:shadow-sm"
      )}
    >
      {/* Top: Class Name + Fee Rate + Status Pill */}
      <div className="flex items-start justify-between gap-2 w-full">
        <div className="min-w-0">
          <p className="font-bold text-sm text-foreground group-hover:text-[#5A7224] dark:group-hover:text-[#ABC270] transition-colors truncate">
            {cls.name}
          </p>
          <p className="text-[11px] text-muted-foreground font-medium mt-0.5">
            {amount > 0
              ? `₹${amount.toLocaleString("en-IN")}${recurring ? "/mo" : "/student"}`
              : "Fee not set"}
          </p>
        </div>

        <span
          className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0",
            statusPill.cls
          )}
        >
          <StatusIcon className="h-3 w-3 shrink-0" />
          {statusPill.label}
        </span>
      </div>

      {/* Middle: Progress & Financial Clarity */}
      <div className="w-full space-y-2">
        {isEmpty ? (
          <div className="py-2 text-xs text-muted-foreground">
            0 active students enrolled
          </div>
        ) : stats.assignedCount > 0 ? (
          <>
            <div>
              <div className="flex justify-between items-center text-[11px] mb-1">
                <span className="font-semibold text-foreground">{stats.rate}% collected</span>
                <span className="text-muted-foreground font-medium">
                  {stats.paidCount}/{stats.totalStudents} paid
                </span>
              </div>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    isComplete ? "bg-emerald-500" : "bg-[#FEC868]"
                  )}
                  style={{ width: `${stats.rate}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="bg-muted/40 rounded-lg px-2.5 py-1.5">
                <p className="text-[10px] text-muted-foreground font-medium">Collected</p>
                <p className="font-bold text-emerald-700 dark:text-emerald-400">
                  ₹{stats.paid.toLocaleString("en-IN")}
                </p>
              </div>
              <div
                className={cn(
                  "rounded-lg px-2.5 py-1.5",
                  hasDue ? "bg-rose-50/80 dark:bg-rose-950/30" : "bg-muted/40"
                )}
              >
                <p className="text-[10px] text-muted-foreground font-medium">Pending</p>
                <p
                  className={cn(
                    "font-bold",
                    hasDue ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground"
                  )}
                >
                  ₹{stats.due.toLocaleString("en-IN")}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="bg-muted/40 rounded-lg px-3 py-2.5 space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              {stats.totalStudents} {stats.totalStudents === 1 ? "student" : "students"}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {recurring ? "Monthly fee not generated yet" : "Click to assign & collect"}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Action Cue */}
      {!isEmpty && (
        <div className="w-full pt-2 border-t border-border/60 flex items-center justify-between text-[11px] font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
          <span>
            {hasDue
              ? `${stats.unpaidCount} ${stats.unpaidCount === 1 ? "student" : "students"} due`
              : isComplete
                ? "All students cleared"
                : "Open class"}
          </span>
          <span className="inline-flex items-center gap-1 text-[#5A7224] dark:text-[#ABC270]">
            {hasDue ? "Collect" : "View"}
            <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      )}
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

  // Grid filter & collapse state
  const [gridSearch, setGridSearch] = useState("");
  const [cardFilter, setCardFilter] = useState<CardFilter>("ALL");
  const [showEmptyClasses, setShowEmptyClasses] = useState(false);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});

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

        let targetClasses = classesProp && classesProp.length > 0 ? classesProp : classRes.classes;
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
      .filter((s) => s.classId === selectedClass.id)
      .filter((s) => {
        const fee = allStudentFees.find((f: any) => f.studentId === (s.id as string));
        if (!fee) return true;
        return !(fee.assignedFees || []).some(
          (af: any) =>
            af.feeCategoryId === selectedCategory.id &&
            af.status !== "CANCELLED" &&
            af.status !== "WAIVED"
        );
      });

    if (unassignedStudents.length === 0) return;

    const assign = async () => {
      try {
        setIsAutoAssigning(true);
        const ids = unassignedStudents.map((s) => s.id as string);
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

  // Fast lookups for stats calculation
  const feesByStudentId = useMemo(
    () => new Map(allStudentFees.map((f) => [f.studentId, f])),
    [allStudentFees]
  );

  const studentsByClassId = useMemo(() => {
    const map = new Map<string, any[]>();
    allStudents.forEach((s) => {
      const list = map.get(s.classId) || [];
      list.push(s);
      map.set(s.classId, list);
    });
    return map;
  }, [allStudents]);

  // Which classes apply to a fee category
  const getApplicableClasses = (cat: FeeCategory): Class[] => {
    if (cat.isClassWise && cat.classAmounts && Object.keys(cat.classAmounts).length > 0) {
      return loadedClasses.filter((c) => (cat.classAmounts![c.id as string] ?? 0) > 0);
    }
    return loadedClasses;
  };

  // Per-class stats for a category
  const getCategoryClassStats = (cat: FeeCategory, cls: Class): ClassCategoryStats => {
    const studentsInClass = studentsByClassId.get(cls.id as string) || [];
    let assignedCount = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let paid = 0;
    let due = 0;
    let total = 0;

    studentsInClass.forEach((s) => {
      const fee = feesByStudentId.get(s.id as string);
      if (!fee) return;
      const matching = (fee.assignedFees || []).filter(
        (af: any) =>
          af.feeCategoryId === cat.id && af.status !== "CANCELLED" && af.status !== "WAIVED"
      );
      if (matching.length > 0) {
        assignedCount++;
        let studentDue = 0;
        matching.forEach((af: any) => {
          paid += af.paidAmount || 0;
          due += af.dueAmount || 0;
          studentDue += af.dueAmount || 0;
          total += af.amount || 0;
        });
        if (studentDue === 0) {
          paidCount++;
        } else {
          unpaidCount++;
        }
      }
    });

    const rate = total > 0 ? Math.round((paid / total) * 100) : 0;
    return {
      totalStudents: studentsInClass.length,
      assignedCount,
      paidCount,
      unpaidCount,
      paid,
      due,
      total,
      rate,
    };
  };

  // Fee amount for a class
  const getFeeAmount = (cat: FeeCategory, cls: Class) =>
    cat.isClassWise && cat.classAmounts?.[cls.id as string]
      ? cat.classAmounts[cls.id as string]!
      : cat.amount;

  // Overall overview stats across all fee categories
  const overviewStats = useMemo(() => {
    let totalCollected = 0;
    let totalPending = 0;
    let totalBilled = 0;
    let activeClassCount = 0;
    let emptyClassCount = 0;

    loadedClasses.forEach((cls) => {
      const count = (studentsByClassId.get(cls.id as string) || []).length;
      if (count > 0) activeClassCount++;
      else emptyClassCount++;
    });

    feeCategories.forEach((cat) => {
      getApplicableClasses(cat).forEach((cls) => {
        const s = getCategoryClassStats(cat, cls);
        totalCollected += s.paid;
        totalPending += s.due;
        totalBilled += s.total;
      });
    });

    const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;
    return {
      totalCollected,
      totalPending,
      totalBilled,
      collectionRate,
      activeClassCount,
      emptyClassCount,
    };
  }, [feeCategories, loadedClasses, studentsByClassId, feesByStudentId]);

  // Students for table view (category × class)
  const tableData = useMemo(() => {
    if (!selectedCategory || !selectedClass) return [];
    return (studentsByClassId.get(selectedClass.id as string) || []).map((s) => {
      const fee = feesByStudentId.get(s.id as string);
      const assignedFees: AssignedFee[] = (fee?.assignedFees || []).filter(
        (af: any) =>
          af.feeCategoryId === selectedCategory.id &&
          af.status !== "CANCELLED" &&
          af.status !== "WAIVED"
      );
      assignedFees.sort((a: any, b: any) => {
        if (a.year !== undefined && b.year !== undefined && a.year !== b.year) return a.year - b.year;
        if (a.month !== undefined && b.month !== undefined && a.month !== b.month) return a.month - b.month;
        return (a.assignedAt?.toMillis?.() || 0) - (b.assignedAt?.toMillis?.() || 0);
      });

      const pendingFees = assignedFees.filter((af) => af.status !== "PAID" && af.dueAmount > 0);
      const totalAmount = assignedFees.reduce((sum, af) => sum + (af.amount || 0), 0);
      const totalPaid = assignedFees.reduce((sum, af) => sum + (af.paidAmount || 0), 0);
      const totalDue = assignedFees.reduce((sum, af) => sum + (af.dueAmount || 0), 0);

      let overallStatus: "PAID" | "PARTIAL" | "UNPAID" | "UNASSIGNED" = "UNASSIGNED";
      if (assignedFees.length > 0) {
        if (totalDue === 0) overallStatus = "PAID";
        else if (totalPaid > 0) overallStatus = "PARTIAL";
        else overallStatus = "UNPAID";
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
  }, [selectedCategory, selectedClass, studentsByClassId, feesByStudentId]);

  const filteredTable = useMemo(() => {
    if (!nameSearch.trim()) return tableData;
    const q = nameSearch.toLowerCase();
    return tableData.filter(
      (s) => s.name?.toLowerCase().includes(q) || s.admissionNo?.toLowerCase().includes(q)
    );
  }, [tableData, nameSearch]);

  const statusBadge = (status: string) => {
    if (status === "PAID")
      return <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 text-[10px] font-bold">PAID</Badge>;
    if (status === "WAIVED")
      return <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-0 text-[10px] font-bold">WAIVED</Badge>;
    if (status === "PARTIAL")
      return <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-0 text-[10px] font-bold">PARTIAL</Badge>;
    if (status === "UNPAID")
      return <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px] font-bold">UNPAID</Badge>;
    return <Badge className="bg-muted text-muted-foreground border-0 text-[10px] font-bold">UNASSIGNED</Badge>;
  };

  const formatFeeMonth = (af: AssignedFee) => {
    if (af.month && af.year) {
      const d = new Date(af.year, af.month - 1, 1);
      return d.toLocaleString("en-US", { month: "short", year: "2-digit" });
    }
    return af.feeName;
  };

  const refresh = () => setRefreshKey((k) => k + 1);

  const toggleCategoryCollapse = (catId: string) => {
    setCollapsedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // ==========================
  // VIEW: STUDENT TABLE (fee × class)
  // ==========================
  if (selectedCategory && selectedClass) {
    const catAmount = getFeeAmount(selectedCategory, selectedClass);
    const tableStats = {
      paid: filteredTable.reduce((s, t) => s + (t.totalPaid || 0), 0),
      due: filteredTable.reduce((s, t) => s + (t.totalDue || 0), 0),
      paidCount: filteredTable.filter((t) => t.assignedFees.length > 0 && t.totalDue === 0).length,
      unpaidCount: filteredTable.filter((t) => t.totalDue > 0).length,
    };

    return (
      <div className="space-y-4 animate-in slide-in-from-right-3 duration-300">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm flex-wrap bg-card border border-border rounded-xl px-4 py-3">
          <button
            onClick={() => {
              setSelectedCategory(null);
              setSelectedClass(null);
              setNameSearch("");
            }}
            className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 font-medium transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Fee Categories
          </button>
          <span className="text-muted-foreground">/</span>
          <span className="text-muted-foreground font-medium">
            {formatTitleCase(selectedCategory.name)}
          </span>
          <span className="text-muted-foreground">/</span>
          <span className="font-bold text-foreground">{selectedClass.name}</span>
          <Badge variant="outline" className="ml-auto text-xs font-semibold">
            ₹{catAmount.toLocaleString("en-IN")} / student
          </Badge>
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
            { label: "Collected", value: `₹${tableStats.paid.toLocaleString("en-IN")}`, color: "text-emerald-600 dark:text-emerald-400" },
            { label: "Outstanding", value: `₹${tableStats.due.toLocaleString("en-IN")}`, color: tableStats.due > 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground" },
            { label: "Fully Paid", value: `${tableStats.paidCount} / ${filteredTable.length}`, color: "text-foreground" },
            { label: "Unpaid / Partial", value: tableStats.unpaidCount.toString(), color: tableStats.unpaidCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground" },
          ].map((s) => (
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
            onChange={(e) => setNameSearch(e.target.value)}
            className="pl-10 h-10 rounded-xl border-border bg-card text-sm"
          />
        </div>

        {/* Mobile View: Student Fee Cards */}
        <div className="grid grid-cols-1 gap-3 sm:hidden">
          {filteredTable.length === 0 ? (
            <div className="py-10 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
              <p className="font-bold text-base text-foreground">No students found</p>
              <p className="text-xs text-muted-foreground mt-1">No active students in this class or matching your search.</p>
            </div>
          ) : (
            filteredTable.map((s) => {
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
                            {formatFeeMonth(pf)}: ₹{pf.dueAmount.toLocaleString("en-IN")}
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

                  <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-muted-foreground font-medium">Pending: </span>
                      {isAllPaid ? (
                        <span className="font-bold text-xs text-emerald-700 dark:text-emerald-400">Cleared ✓</span>
                      ) : s.totalDue > 0 ? (
                        <span className="font-bold text-sm text-rose-600 dark:text-rose-400">₹{s.totalDue.toLocaleString("en-IN")}</span>
                      ) : (
                        <span className="font-medium text-xs text-muted-foreground">₹0</span>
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
                  ) : filteredTable.map((s) => {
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
                                  {formatFeeMonth(pf)}: ₹{pf.dueAmount.toLocaleString("en-IN")}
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
                          {s.assignedFees.length > 0 ? `₹${s.totalAmount.toLocaleString("en-IN")}` : "—"}
                        </TableCell>
                        <TableCell className="text-right text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                          {s.assignedFees.length > 0 ? `₹${s.totalPaid.toLocaleString("en-IN")}` : "—"}
                        </TableCell>
                        <TableCell className="text-right text-sm font-bold">
                          {isAllPaid ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-bold">✓ Cleared</span>
                          ) : s.assignedFees.length > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">₹{s.totalDue.toLocaleString("en-IN")}</span>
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
            onSuccess={() => {
              setCollectTarget(null);
              refresh();
            }}
          />
        )}
      </div>
    );
  }

  // ==========================
  // VIEW: FEE GRID (default — grouped by fee category cards)
  // ==========================
  const recurringCats = feeCategories.filter((c) => c.recurring);
  const oneTimeCats = feeCategories.filter((c) => !c.recurring);

  if (isLoading) {
    return (
      <div className="space-y-4 py-4 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-muted/50 rounded-2xl border border-border" />
          ))}
        </div>
        <div className="h-64 bg-muted/40 rounded-2xl border border-border" />
      </div>
    );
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
      <div className="text-center py-16 text-muted-foreground bg-card rounded-2xl border border-dashed">
        <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-25" />
        <p className="font-medium text-foreground">No fee categories found.</p>
        <p className="text-sm mt-1">Go to <strong>Settings → Fee Management</strong> to create fee categories.</p>
      </div>
    );
  }

  const renderCategorySection = (
    categories: FeeCategory[],
    label: string,
    badgeLabel: string,
    badgeClass: string
  ) => {
    if (categories.length === 0) return null;

    const searchLower = gridSearch.trim().toLowerCase();

    const visibleCategories = categories
      .map((cat) => {
        const applicable = getApplicableClasses(cat);
        const catMatches = !searchLower || cat.name.toLowerCase().includes(searchLower);

        const classEntries = applicable
          .map((cls) => ({
            cls,
            stats: getCategoryClassStats(cat, cls),
            amount: getFeeAmount(cat, cls),
          }))
          .filter(({ cls, stats }) => {
            if (!showEmptyClasses && stats.totalStudents === 0 && overviewStats.activeClassCount > 0) {
              return false;
            }
            if (!catMatches && searchLower && !cls.name.toLowerCase().includes(searchLower)) {
              return false;
            }
            if (cardFilter === "PENDING") return stats.due > 0;
            if (cardFilter === "CLEARED") return stats.assignedCount > 0 && stats.due === 0;
            return true;
          });

        return { cat, applicableCount: applicable.length, classEntries };
      })
      .filter(({ cat, classEntries }) => {
        if (searchLower && !cat.name.toLowerCase().includes(searchLower) && classEntries.length === 0) {
          return false;
        }
        if (cardFilter !== "ALL" && classEntries.length === 0) {
          return false;
        }
        return true;
      });

    if (visibleCategories.length === 0) return null;

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2.5">
          <h3 className="font-bold text-sm uppercase tracking-wider text-muted-foreground">{label}</h3>
          <Badge className={cn("border-0 text-[11px] font-semibold", badgeClass)}>{badgeLabel}</Badge>
        </div>

        <div className="space-y-5">
          {visibleCategories.map(({ cat, applicableCount, classEntries }) => {
            const catId = cat.id as string;
            const isCollapsed = !!collapsedCategories[catId];

            const catTotals = getApplicableClasses(cat).reduce(
              (acc, cls) => {
                const st = getCategoryClassStats(cat, cls);
                acc.paid += st.paid;
                acc.due += st.due;
                acc.total += st.total;
                acc.students += st.totalStudents;
                return acc;
              },
              { paid: 0, due: 0, total: 0, students: 0 }
            );
            const catRate =
              catTotals.total > 0 ? Math.round((catTotals.paid / catTotals.total) * 100) : 0;

            return (
              <div
                key={catId}
                className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl shadow-xs overflow-hidden"
              >
                {/* Category Card Header */}
                <div className="px-4 py-3.5 sm:px-5 sm:py-4 bg-muted/25 border-b border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-base sm:text-lg text-foreground">
                          {formatTitleCase(cat.name)}
                        </h4>
                        <Badge variant="outline" className="text-[11px] font-medium bg-background">
                          {cat.isClassWise
                            ? "Class-wise pricing"
                            : `₹${cat.amount.toLocaleString("en-IN")} / student`}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {applicableCount} {applicableCount === 1 ? "class" : "classes"} configured ·{" "}
                        {catTotals.students} active {catTotals.students === 1 ? "student" : "students"}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 lg:hidden shrink-0"
                      onClick={() => toggleCategoryCollapse(catId)}
                      aria-label={isCollapsed ? "Expand category" : "Collapse category"}
                    >
                      {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                    </Button>
                  </div>

                  {/* Category Totals + Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="flex items-center gap-2 text-xs bg-background border border-border/80 rounded-xl px-3 py-1.5">
                      <span className="text-muted-foreground">Collected:</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{catTotals.paid.toLocaleString("en-IN")}
                      </span>
                      <span className="text-border">|</span>
                      <span className="text-muted-foreground">Pending:</span>
                      <span
                        className={cn(
                          "font-bold",
                          catTotals.due > 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-emerald-700 dark:text-emerald-400"
                        )}
                      >
                        ₹{catTotals.due.toLocaleString("en-IN")}
                      </span>
                      {catTotals.total > 0 && (
                        <>
                          <span className="text-border">|</span>
                          <span className="font-bold text-foreground">{catRate}%</span>
                        </>
                      )}
                    </div>

                    {cat.recurring && isManagementOrPrincipal && currentAcademicYear?.id && (
                      <GenerateFeeDialog
                        category={cat}
                        madrassaId={userData?.madrassaId || ""}
                        academicYearId={currentAcademicYear.id}
                        onSuccess={refresh}
                      />
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 hidden lg:inline-flex shrink-0"
                      onClick={() => toggleCategoryCollapse(catId)}
                      aria-label={isCollapsed ? "Expand category" : "Collapse category"}
                    >
                      {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                {/* Class Cards Grid */}
                {!isCollapsed && (
                  <div className="p-4 sm:p-5">
                    {classEntries.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-3 text-center">
                        {isTeacher
                          ? "No assigned classes configured for this fee category."
                          : applicableCount === 0 && cat.isClassWise
                            ? "No classes configured. Go to Settings → Fee Management to set class-wise amounts."
                            : "No classes match the active filters."}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                        {classEntries.map(({ cls, stats, amount }) => (
                          <ClassCard
                            key={cls.id as string}
                            cls={cls}
                            stats={stats}
                            amount={amount}
                            recurring={cat.recurring}
                            onClick={() => {
                              setSelectedCategory(cat);
                              setSelectedClass(cls);
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const hasVisibleContent =
    renderCategorySection(recurringCats, "Recurring Fees", "Monthly / Periodic", "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400") !== null ||
    renderCategorySection(oneTimeCats, "One-Time Fees", "Book Fee, Exam Fee, etc.", "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400") !== null;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Fee Collection Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-1.5">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Collected
            </p>
            <div className="p-1.5 rounded-lg bg-[#ABC270]/20 text-[#5A7224] dark:text-[#ABC270]">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
            ₹{overviewStats.totalCollected.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            of ₹{overviewStats.totalBilled.toLocaleString("en-IN")} billed
          </p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-1.5">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Pending Dues
            </p>
            <div className="p-1.5 rounded-lg bg-[#FDA769]/20 text-[#FDA769]">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p
            className={cn(
              "text-xl sm:text-2xl font-extrabold",
              overviewStats.totalPending > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-700 dark:text-emerald-400"
            )}
          >
            ₹{overviewStats.totalPending.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-muted-foreground mt-1">Across active fee categories</p>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-1.5">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Collection Rate
            </p>
            <div className="p-1.5 rounded-lg bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868]">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-foreground">
            {overviewStats.collectionRate}%
          </p>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-2">
            <div
              className="h-full bg-[#ABC270] rounded-full transition-all"
              style={{ width: `${overviewStats.collectionRate}%` }}
            />
          </div>
        </div>

        <div className="bg-card border border-[#E3DED4] dark:border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between pb-1.5">
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Fee Setup
            </p>
            <div className="p-1.5 rounded-lg bg-muted text-muted-foreground">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-extrabold text-foreground">
            {feeCategories.length} {feeCategories.length === 1 ? "Category" : "Categories"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {overviewStats.activeClassCount} active{" "}
            {overviewStats.activeClassCount === 1 ? "class" : "classes"}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-card border border-border rounded-2xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: "All Classes" },
            { id: "PENDING", label: "Pending Dues" },
            { id: "CLEARED", label: "Cleared" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCardFilter(tab.id as CardFilter)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer",
                cardFilter === tab.id
                  ? "bg-[#ABC270] text-[#473C33] font-bold"
                  : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}

          {overviewStats.emptyClassCount > 0 && overviewStats.activeClassCount > 0 && (
            <button
              type="button"
              onClick={() => setShowEmptyClasses((v) => !v)}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer",
                showEmptyClasses
                  ? "bg-muted text-foreground border-border"
                  : "bg-background text-muted-foreground border-dashed border-border hover:text-foreground"
              )}
            >
              {showEmptyClasses ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {showEmptyClasses
                ? `Hiding empty: Off (${overviewStats.emptyClassCount})`
                : `Show empty classes (${overviewStats.emptyClassCount})`}
            </button>
          )}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Filter fee or class..."
            value={gridSearch}
            onChange={(e) => setGridSearch(e.target.value)}
            className="pl-9 h-9 rounded-xl border-border bg-background text-sm"
          />
        </div>
      </div>

      {/* Category Cards */}
      {!hasVisibleContent ? (
        <div className="text-center py-12 bg-card border border-dashed rounded-2xl text-muted-foreground">
          <BookOpen className="h-9 w-9 mx-auto mb-2 opacity-30" />
          <p className="font-medium text-foreground">No matching fee cards</p>
          <p className="text-xs mt-1">Try clearing your search or switching the status filter.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {renderCategorySection(
            recurringCats,
            "Recurring Fees",
            "Monthly / Periodic",
            "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
          )}
          {renderCategorySection(
            oneTimeCats,
            "One-Time Fees",
            "Book Fee, Exam Fee, etc.",
            "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
          )}
        </div>
      )}
    </div>
  );
}
