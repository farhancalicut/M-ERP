"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Search, Wallet } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { Class } from "@/types/schema";
import { classService } from "@/features/academic/services/classService";
import { studentService } from "@/features/students/services/studentService";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { ExportButtons } from "@/features/reports/components/ExportButtons";
import { ReportTable } from "@/features/reports/components/ReportTable";
import { PdfColumn } from "@/features/reports/services/exportService";
import { formatCurrency } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface DefaulterRow {
  studentId: string;
  admissionNo: string;
  studentName: string;
  classId: string;
  className: string;
  totalFee: number;
  paidAmount: number;
  dueAmount: number;
  status: string;
}

export function DefaulterReportGenerator({
  preloadedClasses,
}: {
  preloadedClasses?: Class[];
} = {}) {
  const { userData, currentAcademicYear, isInitialized } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [classes, setClasses] = useState<Class[]>(preloadedClasses || []);
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [minDue, setMinDue] = useState<string>("0");
  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [rows, setRows] = useState<DefaulterRow[]>([]);

  useEffect(() => {
    if (preloadedClasses && preloadedClasses.length > 0) {
      setClasses(preloadedClasses);
    }
  }, [preloadedClasses]);

  useEffect(() => {
    if (!isInitialized || !madrassaId || preloadedClasses) return;
    classService
      .getClasses(madrassaId, "ALL", undefined, 100)
      .then((res) => setClasses(res.classes))
      .catch(() => toast.error("Failed to load classes"));
  }, [madrassaId, isInitialized, preloadedClasses]);

  const generateReport = async () => {
    if (!madrassaId || !currentAcademicYear?.id) {
      toast.error("Active academic year is required to generate defaulter report.");
      return;
    }

    setLoading(true);
    try {
      const searchFilter =
        selectedClassId !== "ALL"
          ? { classId: selectedClassId, status: "ACTIVE" as const }
          : { status: "ACTIVE" as const };

      const [{ students }, allFees] = await Promise.all([
        studentService.searchStudents(madrassaId, searchFilter, 1000),
        studentFeeService.getAllStudentFees(madrassaId, currentAcademicYear.id),
      ]);

      const classMap = new Map(classes.map((c) => [c.id || "", c.name]));
      const feesMap = new Map(allFees.map((f) => [f.studentId, f]));

      const defaulters: DefaulterRow[] = students
        .map((s) => {
          const fee = feesMap.get(s.studentId);
          return {
            studentId: s.studentId,
            admissionNo: s.admissionNo || "-",
            studentName: s.name || "Unknown",
            classId: s.classId,
            className: classMap.get(s.classId) || s.classId || "-",
            totalFee: Number(fee?.totalAmount ?? 0),
            paidAmount: Number(fee?.paidAmount ?? 0),
            dueAmount: Number(fee?.dueAmount ?? 0),
            status: fee?.status ?? "NO_RECORD",
          };
        })
        .filter((d) => d.dueAmount > 0)
        .sort((a, b) => b.dueAmount - a.dueAmount);

      setRows(defaulters);
      setHasGenerated(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate defaulter report");
    } finally {
      setLoading(false);
    }
  };

  const filteredRows = useMemo(() => {
    const threshold = Number(minDue || 0);
    if (threshold <= 0) return rows;
    return rows.filter((r) => r.dueAmount >= threshold);
  }, [rows, minDue]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        billed: acc.billed + r.totalFee,
        paid: acc.paid + r.paidAmount,
        due: acc.due + r.dueAmount,
      }),
      { billed: 0, paid: 0, due: 0 }
    );
  }, [filteredRows]);

  const columns: (PdfColumn<DefaulterRow> & {
    cell?: (row: DefaulterRow) => React.ReactNode;
  })[] = [
    { header: "Adm No", dataKey: "admissionNo" },
    { header: "Student Name", dataKey: "studentName" },
    { header: "Class", dataKey: "className" },
    {
      header: "Total Fee",
      dataKey: "totalFee",
      align: "right",
      cell: (r) => formatCurrency(r.totalFee),
      formatValue: (r) => formatCurrency(r.totalFee),
    },
    {
      header: "Paid",
      dataKey: "paidAmount",
      align: "right",
      cell: (r) => formatCurrency(r.paidAmount),
      formatValue: (r) => formatCurrency(r.paidAmount),
    },
    {
      header: "Due Balance",
      dataKey: "dueAmount",
      align: "right",
      cell: (r) => (
        <span className="font-semibold text-red-600 dark:text-red-400">
          {formatCurrency(r.dueAmount)}
        </span>
      ),
      formatValue: (r) => formatCurrency(r.dueAmount),
    },
    { header: "Status", dataKey: "status", align: "center" },
  ];

  const selectedClassName =
    selectedClassId === "ALL"
      ? "All Classes"
      : classes.find((c) => c.id === selectedClassId)?.name || selectedClassId;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Pending Fees Report</CardTitle>
          <CardDescription>
            See students who still have unpaid fees for this year.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Class</label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger>
                  <SelectValue placeholder="All Classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Classes</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id as string}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Minimum Unpaid Amount</label>
              <Select value={minDue} onValueChange={setMinDue}>
                <SelectTrigger>
                  <SelectValue placeholder="Any Unpaid Amount" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Any Unpaid Amount</SelectItem>
                  <SelectItem value="500">Rs. 500 &amp; above</SelectItem>
                  <SelectItem value="1000">Rs. 1,000 &amp; above</SelectItem>
                  <SelectItem value="5000">Rs. 5,000 &amp; above</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={generateReport} disabled={loading || !currentAcademicYear?.id}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Show Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {hasGenerated ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Unpaid</CardTitle>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totals.due)}</div>
                <p className="text-xs text-muted-foreground mt-1">Total pending from these students</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Students Pending</CardTitle>
                <Wallet className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{filteredRows.length}</div>
                <p className="text-xs text-muted-foreground mt-1">{selectedClassName}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Already Paid</CardTitle>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(totals.paid)}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Out of {formatCurrency(totals.billed)} total fees
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle>Pending Fees List ({filteredRows.length})</CardTitle>
              <ExportButtons
                data={filteredRows}
                columns={columns}
                filename={`Pending_Fees_${selectedClassName.replace(/[^a-zA-Z0-9]+/g, "_")}`}
                title="Pending Fees Report"
                pdfOptions={{
                  subtitle: "Students with pending fee balances",
                  reportingPeriod: currentAcademicYear?.name || undefined,
                  metadata: [
                    { label: "Class", value: selectedClassName },
                    {
                      label: "Minimum Due",
                      value: Number(minDue) > 0 ? formatCurrency(Number(minDue)) : "All (> Rs. 0)",
                    },
                  ],
                  summary: [
                    { label: "Students With Dues", value: String(filteredRows.length) },
                    { label: "Total Billed", value: formatCurrency(totals.billed) },
                    { label: "Total Paid", value: formatCurrency(totals.paid) },
                    { label: "Total Outstanding", value: formatCurrency(totals.due) },
                  ],
                  footerSummaryRow: [
                    "",
                    `Total (${filteredRows.length} Students)`,
                    "",
                    formatCurrency(totals.billed),
                    formatCurrency(totals.paid),
                    formatCurrency(totals.due),
                    "",
                  ],
                }}
              />
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <ReportTable columns={columns} data={filteredRows} />
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="h-56 flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-xl border-dashed border-2 p-4 text-center">
          <Search className="h-8 w-8 mb-3 opacity-25" />
          <p className="text-sm">Choose a class and click Show Report.</p>
        </div>
      )}
    </div>
  );
}
