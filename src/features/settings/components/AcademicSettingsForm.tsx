"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/stores/authStore";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { AcademicYear } from "@/types/schema";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, Plus, CheckCircle2, Trash2, CheckSquare, ArrowRight } from "lucide-react";
import { Timestamp } from "firebase/firestore";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

export function AcademicSettingsForm() {
  const { userData, madrassa } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [navigatingNext, setNavigatingNext] = useState(false);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [newYearName, setNewYearName] = useState("");
  const [newYearStartDate, setNewYearStartDate] = useState("");
  const [newYearEndDate, setNewYearEndDate] = useState("");
  const [isSubmittingYear, setIsSubmittingYear] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Finish Year Dialog State
  const [finishingYear, setFinishingYear] = useState<AcademicYear | null>(null);
  const [confirmMarks, setConfirmMarks] = useState(false);
  const [confirmAttendance, setConfirmAttendance] = useState(false);
  const [confirmFees, setConfirmFees] = useState(false);

  useEffect(() => {
    async function loadData() {
      if (userData?.madrassaId) {
        try {
          const yearsRes = await academicYearService.getAcademicYears(userData.madrassaId, "ALL", undefined, 50);
          setYears(yearsRes.years);
        } catch (error: any) {
          console.error("Failed to load academic data:", error);
          toast.error(error?.message || "Failed to load academic data");
        } finally {
          setLoading(false);
        }
      }
    }
    loadData();
  }, [userData?.madrassaId]);

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const userId = userData?.id || userData?.uid;
    if (!newYearName.trim() || !newYearStartDate || !newYearEndDate || !userData?.madrassaId || !userId) return;
    
    const start = new Date(newYearStartDate);
    const end = new Date(newYearEndDate);

    if (start >= end) {
      toast.error("End date must be after start date");
      return;
    }

    // Check for overlap
    const hasOverlap = years.some(year => {
      const yearStart = (year.startDate as any).toDate();
      const yearEnd = (year.endDate as any).toDate();
      // Overlap condition: (StartA <= EndB) and (EndA >= StartB)
      return (start <= yearEnd) && (end >= yearStart);
    });

    if (hasOverlap) {
      toast.error("Academic year dates cannot overlap with an existing year");
      return;
    }

    setIsSubmittingYear(true);
    try {
      const newYear = await academicYearService.createAcademicYear({
        madrassaId: userData.madrassaId,
        name: newYearName.trim(),
        startDate: Timestamp.fromDate(start),
        endDate: Timestamp.fromDate(end),
        status: "UPCOMING",
        isCurrent: false,
      }, userId);
      
      setYears([newYear, ...years]);
      setNewYearName("");
      setNewYearStartDate("");
      setNewYearEndDate("");
      setIsCreateOpen(false);
      toast.success("Academic year added");
    } catch (error: any) {
      toast.error(error.message || "Failed to add academic year");
    } finally {
      setIsSubmittingYear(false);
    }
  };



  const handleFinishYearClick = (year: AcademicYear) => {
    setFinishingYear(year);
    setConfirmMarks(false);
    setConfirmAttendance(false);
    setConfirmFees(false);
  };

  const confirmFinishYear = async () => {
    const userId = userData?.id || userData?.uid;
    if (!finishingYear || !userData?.madrassaId || !userId) return;
    
    // Find the next upcoming year to activate
    const upcomingYears = years.filter(y => y.status === "UPCOMING").sort((a, b) => (a.startDate as any).toMillis() - (b.startDate as any).toMillis());
    const nextYear = (upcomingYears.length > 0 ? upcomingYears[0] : null) as AcademicYear | null;

    try {
      await academicYearService.finishAcademicYear(userData.madrassaId, finishingYear.id!, nextYear, userId);
      toast.success("Academic year finished successfully!");
      
      // Update local state
      const updatedYears = years.map(y => {
        if (y.id === finishingYear.id) {
          return { ...y, status: "COMPLETED" as const, isCurrent: false };
        }
        if (nextYear && y.id === nextYear.id) {
          return { ...y, status: "ACTIVE" as const, isCurrent: true };
        }
        return y;
      });
      setYears(updatedYears);
      
      if (nextYear) {
        useAuthStore.getState().setCurrentAcademicYear({ id: nextYear.id!, name: nextYear.name });
      } else {
        useAuthStore.getState().setCurrentAcademicYear(null);
      }
      
      setFinishingYear(null);
    } catch (error: any) {
      toast.error(error.message || "Failed to finish year");
    }
  };

  const deleteYear = async (year: AcademicYear) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    if (!window.confirm(`Are you sure you want to delete the academic year "${year.name}"?`)) return;
    try {
      await academicYearService.deleteAcademicYear(year.id!);
      setYears(years.filter(y => y.id !== year.id));
      toast.success("Academic year deleted");
    } catch (error: any) {
      toast.error(error.message || "Failed to delete year");
    }
  };


  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Academic Years Section */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>Academic Years</CardTitle>
            <CardDescription>Manage academic years for your institution.</CardDescription>
          </div>
          <Button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="w-full sm:w-auto bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl"
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Academic Year
          </Button>
        </CardHeader>
        <CardContent>
          <div className="border rounded-xl overflow-x-auto">
            <table className="w-full text-sm min-w-[480px]">
              <thead className="bg-muted">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Name</th>
                  <th className="px-4 py-2.5 text-left font-medium">Period</th>
                  <th className="px-4 py-2.5 text-left font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {years.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                      No academic years found. Click &ldquo;Create Academic Year&rdquo; to add one.
                    </td>
                  </tr>
                ) : (
                  years.map((year) => {
                    const startText = year.startDate && typeof (year.startDate as any).toDate === "function"
                      ? (year.startDate as any).toDate().toLocaleDateString()
                      : "";
                    const endText = year.endDate && typeof (year.endDate as any).toDate === "function"
                      ? (year.endDate as any).toDate().toLocaleDateString()
                      : "";

                    return (
                      <tr key={year.id} className="border-t">
                        <td className="px-4 py-3 font-medium">
                          <div className="flex items-center gap-2">
                            <span>{year.name}</span>
                            {year.status === "ACTIVE" && <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          {startText && endText ? `${startText} — ${endText}` : "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            year.status === 'ACTIVE' ? 'bg-green-100 text-green-800 dark:bg-green-950/50 dark:text-green-300' : 
                            year.status === 'COMPLETED' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300' : 'bg-gray-100 text-gray-800 dark:bg-muted dark:text-muted-foreground'
                          }`}>
                            {year.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {year.status === "ACTIVE" && (
                            <Button variant="outline" size="sm" onClick={() => handleFinishYearClick(year)}>
                              <CheckSquare className="mr-2 h-4 w-4 text-blue-500" />
                              Finish Current Year
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => deleteYear(year)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create Academic Year Dialog */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          if (!isSubmittingYear) {
            setIsCreateOpen(open);
            if (!open) {
              setNewYearName("");
              setNewYearStartDate("");
              setNewYearEndDate("");
            }
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Academic Year</DialogTitle>
            <DialogDescription>
              Add a new academic year with its start and end dates.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddYear} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label htmlFor="academic-year-name">Year Name *</Label>
              <Input
                id="academic-year-name"
                placeholder="e.g. 2026-2027"
                value={newYearName}
                onChange={(e) => setNewYearName(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="academic-year-start">Start Date *</Label>
                <Input
                  id="academic-year-start"
                  type="date"
                  value={newYearStartDate}
                  onChange={(e) => setNewYearStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="academic-year-end">End Date *</Label>
                <Input
                  id="academic-year-end"
                  type="date"
                  value={newYearEndDate}
                  onChange={(e) => setNewYearEndDate(e.target.value)}
                  required
                />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateOpen(false)}
                disabled={isSubmittingYear}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingYear || !newYearName.trim() || !newYearStartDate || !newYearEndDate}
                className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold"
              >
                {isSubmittingYear ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                Create Year
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!finishingYear} onOpenChange={(open) => !open && setFinishingYear(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish Current Academic Year</DialogTitle>
            <DialogDescription>
              Are you sure you want to finish the academic year <strong>{finishingYear?.name}</strong>?
              This will lock the current year&apos;s records and prepare the system for the next year.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <p className="text-sm font-medium">Please confirm the following:</p>
            <div className="flex items-start space-x-3">
              <Checkbox id="chk-marks" checked={confirmMarks} onCheckedChange={(val) => setConfirmMarks(!!val)} />
              <Label htmlFor="chk-marks" className="leading-snug">All final exam marks have been entered and verified.</Label>
            </div>
            <div className="flex items-start space-x-3">
              <Checkbox id="chk-attendance" checked={confirmAttendance} onCheckedChange={(val) => setConfirmAttendance(!!val)} />
              <Label htmlFor="chk-attendance" className="leading-snug">All attendance records for the year are complete.</Label>
            </div>
            <div className="flex items-start space-x-3">
              <Checkbox id="chk-fees" checked={confirmFees} onCheckedChange={(val) => setConfirmFees(!!val)} />
              <Label htmlFor="chk-fees" className="leading-snug">All fee collections have been reconciled.</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFinishingYear(null)}>Cancel</Button>
            <Button 
              variant="default" 
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={!confirmMarks || !confirmAttendance || !confirmFees} 
              onClick={confirmFinishYear}
            >
              Finish Year
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {madrassa?.isSetupComplete === false && (
        <div className="flex justify-end mt-8 pt-4 border-t">
          <Button type="button" onClick={() => { setNavigatingNext(true); router.push("/settings/classes"); }} disabled={navigatingNext}>
            {navigatingNext ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {navigatingNext ? "Loading..." : "Save & Continue"} {!navigatingNext && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}
