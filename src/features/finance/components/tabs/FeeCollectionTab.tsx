"use client";

import { useState, useEffect } from "react";
import { studentFeeService } from "@/features/fees/services/studentFeeService";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { StudentFeeSearchClient } from "@/features/fees/components/StudentFeeSearchClient";
import { useAuthStore } from "@/stores/authStore";
import { exportUtils } from "@/lib/exportUtils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Download, AlertTriangle, BookOpen } from "lucide-react";
import { toast } from "sonner";

export function FeeCollectionTab() {
  const { userData, currentAcademicYear } = useAuthStore();
  const isManagementOrPrincipal = userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL";

  const [view, setView] = useState<"COLLECT" | "DEFAULTERS">("COLLECT");

  // Defaulters state (only loaded when tab is opened)
  const [defaulters, setDefaulters] = useState<any[]>([]);
  const [defaultersLoading, setDefaultersLoading] = useState(false);
  const [defaultersLoaded, setDefaultersLoaded] = useState(false);
  const [classFilter, setClassFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [classes, setClasses] = useState<any[]>([]);

  const loadDefaulters = async () => {
    if (!userData?.madrassaId || !currentAcademicYear?.id || defaultersLoaded) return;
    try {
      setDefaultersLoading(true);
      const [{ students }, allFees, classRes] = await Promise.all([
        studentService.searchStudents(userData.madrassaId, { status: "ACTIVE" }, 5000),
        studentFeeService.getAllStudentFees(userData.madrassaId, currentAcademicYear.id),
        classService.getClasses(userData.madrassaId, "ACTIVE", undefined, 100),
      ]);
      const classMap = new Map(classRes.classes.map((c: any) => [c.id, c.name]));
      setClasses(classRes.classes);
      const feesMap = new Map(allFees.map(f => [f.studentId, f]));
      const result = students
        .map((s: any) => ({
          studentId: s.id,
          studentName: s.name,
          classId: s.classId,
          className: classMap.get(s.classId) || "—",
          dueAmount: feesMap.get(s.id)?.dueAmount ?? 0,
          paidAmount: feesMap.get(s.id)?.paidAmount ?? 0,
          totalFee: feesMap.get(s.id)?.totalAmount ?? 0,
        }))
        .filter(d => d.dueAmount > 0)
        .sort((a, b) => b.dueAmount - a.dueAmount);
      setDefaulters(result);
      setDefaultersLoaded(true);
    } catch {
      toast.error("Failed to load defaulters");
    } finally {
      setDefaultersLoading(false);
    }
  };

  const handleViewChange = (v: "COLLECT" | "DEFAULTERS") => {
    setView(v);
    if (v === "DEFAULTERS") loadDefaulters();
  };

  const filtered = defaulters.filter(d => {
    const matchClass = classFilter === "ALL" || d.classId === classFilter;
    const matchSearch = !search || d.studentName.toLowerCase().includes(search.toLowerCase());
    return matchClass && matchSearch;
  });
  const totalDue = filtered.reduce((s, d) => s + d.dueAmount, 0);

  return (
    <div className="space-y-4">
      {/* View toggle — only management/principal see Pending Dues */}
      {isManagementOrPrincipal && (
        <div className="inline-flex items-center gap-1.5 p-1.5 bg-muted/60 rounded-2xl border border-border w-full sm:w-auto">
          {[
            { id: "COLLECT", label: "Fee Collection", icon: BookOpen },
            { id: "DEFAULTERS", label: "Pending Dues", icon: AlertTriangle },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => handleViewChange(tab.id as any)}
              className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex-1 sm:flex-initial cursor-pointer ${
                view === tab.id
                  ? "bg-[#ABC270] text-[#473C33] font-bold shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === "DEFAULTERS" && defaulters.length > 0 && (
                <span className="bg-[#FDA769] text-white text-[11px] px-2 py-0.5 rounded-full font-bold ml-1">
                  {defaulters.length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Fee Collection view */}
      {view === "COLLECT" && (
        <div className="animate-in fade-in duration-300">
          <StudentFeeSearchClient />
        </div>
      )}

      {/* Pending Dues view */}
      {view === "DEFAULTERS" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {defaultersLoading ? (
            <div className="flex justify-center p-16">
              <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="font-bold text-lg text-foreground flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-[#FDA769]" />
                    Students with Pending Dues — {currentAcademicYear?.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5 font-medium">
                    {filtered.length} students with unpaid fees · Total Due:{" "}
                    <span className="font-bold text-[#FDA769]">
                      Rs.{totalDue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </span>
                  </p>
                </div>
                <Button
                  variant="outline" 
                  size="sm"
                  disabled={filtered.length === 0}
                  className="rounded-xl border-border h-9 px-4 text-xs font-semibold hover:bg-muted"
                  onClick={async () => {
                    await exportUtils.exportToCSV(
                      filtered.map(d => ({
                        "Student": d.studentName, 
                        "Class": d.className,
                        "Total Fee": d.totalFee, 
                        "Paid": d.paidAmount, 
                        "Due": d.dueAmount,
                      })),
                      "pending_fee_dues"
                    );
                    toast.success("Exported");
                  }}
                >
                  <Download className="h-4 w-4 mr-1.5" /> Export CSV
                </Button>
              </div>

              <div className="flex gap-2.5 flex-wrap items-center">
                <Input 
                  placeholder="Search student..." 
                  value={search}
                  onChange={e => setSearch(e.target.value)} 
                  className="w-full sm:w-[220px] h-10 rounded-xl border-border bg-card text-sm" 
                />
                <Select value={classFilter} onValueChange={setClassFilter}>
                  <SelectTrigger className="w-full sm:w-[170px] h-10 rounded-xl border-border bg-card text-sm">
                    <SelectValue placeholder="All Classes" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-border bg-card">
                    <SelectItem value="ALL">All Classes</SelectItem>
                    {classes.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Mobile View: Cards */}
              <div className="grid grid-cols-1 gap-3 sm:hidden">
                {filtered.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
                    <p className="font-bold text-base text-foreground">No pending dues!</p>
                    <p className="text-xs text-muted-foreground mt-1">All students have cleared their fees.</p>
                  </div>
                ) : (
                  filtered.map((d) => (
                    <div key={d.studentId} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-base text-foreground leading-snug">{d.studentName}</h4>
                          <p className="text-xs text-muted-foreground font-medium mt-0.5">{d.className}</p>
                        </div>
                        <Badge className="bg-[#FDA769]/20 text-[#FDA769] border-0 text-xs font-bold">
                          Due: Rs.{d.dueAmount.toLocaleString("en-IN")}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center text-xs pt-2 border-t border-border/60 text-muted-foreground">
                        <span>Paid: <strong className="text-foreground">Rs.{d.paidAmount.toLocaleString("en-IN")}</strong></span>
                        <span>Total: <strong className="text-foreground">Rs.{d.totalFee.toLocaleString("en-IN")}</strong></span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop View: Table */}
              <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden hidden sm:block">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-b border-border/80 bg-muted/30">
                          <TableHead className="w-12 pl-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">#</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Student</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Class</TableHead>
                          <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Paid</TableHead>
                          <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground pr-6">Due</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-border">
                        {filtered.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center p-10 text-muted-foreground">
                              No pending dues found. All students are up to date!
                            </TableCell>
                          </TableRow>
                        ) : (
                          filtered.map((d, i) => (
                            <TableRow key={d.studentId} className="hover:bg-muted/20 transition-colors">
                              <TableCell className="text-muted-foreground text-xs font-semibold pl-6">{i + 1}</TableCell>
                              <TableCell className="font-bold text-foreground text-sm">{d.studentName}</TableCell>
                              <TableCell className="text-sm text-muted-foreground font-medium">{d.className}</TableCell>
                              <TableCell className="text-right text-sm text-[#473C33] dark:text-[#ABC270] font-semibold">
                                Rs.{d.paidAmount.toLocaleString("en-IN")}
                              </TableCell>
                              <TableCell className="text-right font-bold text-[#FDA769] text-sm pr-6">
                                Rs.{d.dueAmount.toLocaleString("en-IN")}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                      {filtered.length > 0 && (
                        <tfoot>
                          <TableRow className="bg-muted/40 border-t border-border font-semibold">
                            <TableCell colSpan={4} className="text-sm font-bold text-foreground pl-6">Total Outstanding</TableCell>
                            <TableCell className="text-right font-black text-[#FDA769] text-base pr-6">
                              Rs.{totalDue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                            </TableCell>
                          </TableRow>
                        </tfoot>
                      )}
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}