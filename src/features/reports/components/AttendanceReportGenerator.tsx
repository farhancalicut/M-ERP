"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useAuthStore } from "@/stores/authStore";
import { classService } from "@/features/academic/services/classService";
import { studentService } from "@/features/students/services/studentService";
import { attendanceService } from "@/features/attendance/services/attendanceService";
import { attendanceSettingsService } from "@/features/settings/services/attendanceSettingsService";
import { academicYearService } from "@/features/academic/services/academicYearService";
import { calendarService } from "@/features/calendar/services/calendarService";
import { resolveDayHolidayStatus } from "@/features/calendar/utils/holidayUtils";
import { CalendarEvent, Class } from "@/types/schema";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { Loader2, Search, Calendar as CalendarIcon, AlertTriangle } from "lucide-react";
import { getDaysInMonth, format, differenceInDays, parseISO, eachDayOfInterval } from "date-fns";
import { toast } from "sonner";
import { exportService, PdfColumn } from "@/features/reports/services/exportService";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AttendanceRow {
  studentId: string;
  studentName: string;
  admissionNo: string;
  totalPresent: number;
  totalAbsent: number;
  totalLeave: number;
  percent: number;
  days: Record<string, string>; // e.g. "2026-07-01": "P"
}

type ReportMode = "monthly" | "custom";
type FilterType = "ALL" | "ABOVE_THRESHOLD" | "BELOW_THRESHOLD" | "CRITICAL";

const MONTHS = [
  { value: 1, label: "January" }, { value: 2, label: "February" }, { value: 3, label: "March" },
  { value: 4, label: "April" }, { value: 5, label: "May" }, { value: 6, label: "June" },
  { value: 7, label: "July" }, { value: 8, label: "August" }, { value: 9, label: "September" },
  { value: 10, label: "October" }, { value: 11, label: "November" }, { value: 12, label: "December" },
];

export function AttendanceReportGenerator({ preloadedClasses }: { preloadedClasses?: Class[] } = {}) {
  const { userData, currentAcademicYear, madrassa, isInitialized } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [activeYearId, setActiveYearId] = useState<string | undefined>(currentAcademicYear?.id);

  useEffect(() => {
    if (currentAcademicYear) {
      setActiveYearId(currentAcademicYear.id);
    } else if (madrassaId) {
      academicYearService.getAcademicYears(madrassaId, "ACTIVE", undefined, 1).then(res => {
        if (res.years.length > 0) {
          setActiveYearId(res.years[0]!.id as string);
        }
      }).catch(console.error);
    }
  }, [currentAcademicYear, madrassaId]);

  const [classes, setClasses] = useState<Class[]>(preloadedClasses || []);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [globalThreshold, setGlobalThreshold] = useState<number | null>(null);
  
  // Modes & Filters
  const [reportMode, setReportMode] = useState<ReportMode>("monthly");
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [startDate, setStartDate] = useState<string>(format(new Date(), 'yyyy-MM-01'));
  const [endDate, setEndDate] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [filterType, setFilterType] = useState<FilterType>("ALL");
  
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<AttendanceRow[]>([]);
  const [daysInView, setDaysInView] = useState<Date[]>([]);

  useEffect(() => {
    if (preloadedClasses && preloadedClasses.length > 0) {
      setClasses(preloadedClasses);
    }
  }, [preloadedClasses]);
  
  useEffect(() => {
    if (!isInitialized || !madrassaId) return;

    const initData = async () => {
      try {
        const [classRes, settingsRes] = await Promise.all([
          preloadedClasses
            ? Promise.resolve({ classes: preloadedClasses })
            : classService.getClasses(madrassaId, "ALL", undefined, 100),
          attendanceSettingsService.getAttendanceSettings(madrassaId)
        ]);
        setClasses(classRes.classes);
        if (settingsRes?.attendanceAlertThreshold) {
          setGlobalThreshold(settingsRes.attendanceAlertThreshold);
        }
      } catch {
        toast.error("Failed to load classes or settings");
      }
    };
    initData();
  }, [madrassaId, isInitialized, preloadedClasses]);

  const generateReport = async () => {
    if (!madrassaId || !selectedClassId) return;

    // Validate Custom Range
    if (reportMode === "custom") {
      if (!startDate || !endDate) {
        return toast.error("Please select a valid start and end date.");
      }
      const diff = differenceInDays(parseISO(endDate), parseISO(startDate));
      if (diff < 0) {
        return toast.error("End date cannot be before start date.");
      }
      if (diff > 31) {
        return toast.error("Custom date range cannot exceed 31 days to maintain performance.");
      }
    }

    setLoading(true);
    try {
      // 1. Get students, calendar events & attendance settings for this class
      const [studentsRes, calendarEvents, attendanceSettings] = await Promise.all([
        studentService.searchStudents(madrassaId, { classId: selectedClassId, status: "ACTIVE" }, 500),
        calendarService.getEvents(madrassaId).catch(() => [] as CalendarEvent[]),
        attendanceSettingsService.getAttendanceSettings(madrassaId).catch(() => null),
      ]);
      const students = studentsRes.students;
      const weekendDays = attendanceSettings?.weekendDays ?? [0, 6];
      
      let attendanceList = [];
      let days: Date[] = [];

      // 2. Get attendance documents based on mode
      if (reportMode === "monthly") {
        const res = await attendanceService.listAttendance(
          madrassaId, 
          activeYearId, 
          selectedClassId, 
          selectedMonth, 
          selectedYear, 
          100 
        );
        attendanceList = res.attendanceList;
        const numDays = getDaysInMonth(new Date(selectedYear, selectedMonth - 1));
        days = Array.from({ length: numDays }, (_, i) => new Date(selectedYear, selectedMonth - 1, i + 1));
      } else {
        const res = await attendanceService.listAttendanceByDateRange(
          madrassaId,
          activeYearId,
          selectedClassId,
          startDate,
          endDate
        );
        attendanceList = res.attendanceList;
        days = eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) });
      }

      setDaysInView(days);

      // 3. Map data
      const rows: AttendanceRow[] = students.map((student: any) => {
        const row: AttendanceRow = {
          studentId: student.studentId,
          studentName: student.name,
          admissionNo: student.admissionNo || "-",
          totalPresent: 0,
          totalAbsent: 0,
          totalLeave: 0,
          percent: 0,
          days: {}
        };

        days.forEach(day => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const attDoc = attendanceList.find(a => a.date === dateStr);
          
          if (attDoc && (attDoc.status === "SUBMITTED" || attDoc.status === "LOCKED")) {
            const record = attDoc.attendance[student.studentId];
            if (record) {
              if (record.status === "PRESENT") { row.totalPresent++; row.days[dateStr] = "P"; }
              else if (record.status === "ABSENT") { row.totalAbsent++; row.days[dateStr] = "A"; }
              else if (record.status === "LEAVE") { row.totalLeave++; row.days[dateStr] = "L"; }
            } else {
              row.days[dateStr] = "-";
            }
          } else {
            const dayHoliday = resolveDayHolidayStatus({
              dateStr,
              classId: selectedClassId,
              events: calendarEvents,
              weekendDays,
            });
            if (dayHoliday.status === "FULL_HOLIDAY" || dayHoliday.status === "WEEKLY_HOLIDAY") {
              row.days[dateStr] = "H";
            } else if (dayHoliday.status === "HALF_HOLIDAY") {
              row.days[dateStr] = "HD";
            } else {
              row.days[dateStr] = "-";
            }
          }
        });

        const totalDays = row.totalPresent + row.totalAbsent + row.totalLeave;
        row.percent = totalDays > 0 ? Math.round((row.totalPresent / totalDays) * 100) : 0;

        return row;
      });

      setReportData(rows);
    } catch (error) {
      console.error(error);
      toast.error((error as any)?.message || "Failed to generate report");
    } finally {
      setLoading(false);
    }
  };

  const filteredReportData = useMemo(() => {
    let filtered = reportData;
    if (filterType === "ABOVE_THRESHOLD" && globalThreshold !== null) {
      filtered = filtered.filter(row => row.percent >= globalThreshold);
    } else if (filterType === "BELOW_THRESHOLD" && globalThreshold !== null) {
      filtered = filtered.filter(row => row.percent < globalThreshold);
    } else if (filterType === "CRITICAL") {
      filtered = filtered.filter(row => row.percent < 50);
    }
    return filtered;
  }, [reportData, filterType, globalThreshold]);

  const columns = useMemo(() => {
    const cols: ColumnDef<AttendanceRow>[] = [
      {
        accessorKey: "studentName",
        header: "Student Name",
        cell: ({ row }) => <div className="min-w-[150px] font-medium">{row.original.studentName}</div>
      },
      {
        accessorKey: "totalPresent",
        header: "P",
        cell: ({ row }) => <div className="text-green-600 font-bold text-center">{row.original.totalPresent}</div>
      },
      {
        accessorKey: "totalAbsent",
        header: "A",
        cell: ({ row }) => <div className="text-red-600 font-bold text-center">{row.original.totalAbsent}</div>
      },
      {
        accessorKey: "totalLeave",
        header: "L",
        cell: ({ row }) => <div className="text-yellow-600 font-bold text-center">{row.original.totalLeave}</div>
      },
      {
        accessorKey: "percent",
        header: "%",
        cell: ({ row }) => {
          const isDanger = globalThreshold !== null && row.original.percent < globalThreshold;
          return (
            <div className={`text-center font-bold px-2 py-0.5 rounded ${isDanger ? 'bg-red-100 text-red-700 border border-red-200' : 'text-primary'}`}>
              {row.original.percent}%
            </div>
          );
        }
      }
    ];

    daysInView.forEach(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      cols.push({
        id: dateStr,
        header: format(day, 'd'),
        cell: ({ row }) => {
          const status = row.original.days[dateStr];
          let colorClass = "text-muted-foreground";
          if (status === "P") colorClass = "text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded";
          if (status === "A") colorClass = "text-red-600 font-medium bg-red-50 px-2 py-0.5 rounded";
          if (status === "L") colorClass = "text-yellow-600 font-medium bg-yellow-50 px-2 py-0.5 rounded";
          if (status === "H") colorClass = "text-rose-600 font-semibold bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded";
          if (status === "HD") colorClass = "text-amber-700 font-semibold bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded";
          return <div className={`text-center mx-auto w-6 text-xs ${colorClass}`}>{status}</div>;
        }
      });
    });

    return cols;
  }, [daysInView, globalThreshold]);

  const exportData = useMemo(() => {
    return filteredReportData.map(row => {
      const data: any = {
        'Student Name': row.studentName,
        'Register No': row.admissionNo,
        'Total Present': row.totalPresent,
        'Total Absent': row.totalAbsent,
        'Total Leave': row.totalLeave,
        'Attendance %': `${row.percent}%`
      };
      
      daysInView.forEach(day => {
        const dateStr = format(day, 'yyyy-MM-dd');
        data[format(day, 'dd/MM')] = row.days[dateStr];
      });

      return data;
    });
  }, [filteredReportData, daysInView]);

  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i);

  const selectedClassName = useMemo(
    () => classes.find((c) => c.id === selectedClassId)?.name || selectedClassId || "Selected Class",
    [classes, selectedClassId]
  );

  const periodLabel = useMemo(() => {
    if (reportMode === "monthly") {
      const mLabel = MONTHS.find((m) => m.value === selectedMonth)?.label || String(selectedMonth);
      return `${mLabel} ${selectedYear}`;
    }
    try {
      return `${format(parseISO(startDate), "dd/MM/yyyy")} to ${format(parseISO(endDate), "dd/MM/yyyy")}`;
    } catch {
      return `${startDate} to ${endDate}`;
    }
  }, [reportMode, selectedMonth, selectedYear, startDate, endDate]);

  const exportBaseFilename = useMemo(() => {
    const classSlug = selectedClassName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    const periodSlug =
      reportMode === "monthly"
        ? `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`
        : `${startDate}_to_${endDate}`;
    return `Attendance_Report_${classSlug}_${periodSlug}`;
  }, [selectedClassName, reportMode, selectedYear, selectedMonth, startDate, endDate]);

  const handleDownloadPdf = async (rowsToExport: AttendanceRow[]) => {
    if (!rowsToExport || rowsToExport.length === 0 || daysInView.length === 0) {
      toast.error("No attendance records available to export.");
      return;
    }

    try {
      const thresholdValue = globalThreshold ?? 75;
      const filterLabelMap: Record<FilterType, string> = {
        ALL: "All Students",
        ABOVE_THRESHOLD: `Good (>= ${thresholdValue}%)`,
        BELOW_THRESHOLD: `Warning (< ${thresholdValue}%)`,
        CRITICAL: "Critical (< 50%)",
      };

      const totalPresentSum = rowsToExport.reduce((sum, r) => sum + r.totalPresent, 0);
      const totalAbsentSum = rowsToExport.reduce((sum, r) => sum + r.totalAbsent, 0);
      const totalLeaveSum = rowsToExport.reduce((sum, r) => sum + r.totalLeave, 0);
      const avgPercent = Math.round(
        rowsToExport.reduce((sum, r) => sum + r.percent, 0) / rowsToExport.length
      );

      const useCompactDayHeader = reportMode === "monthly" || daysInView.length > 14;
      const isDenseMatrix = daysInView.length > 10;

      // Fit up to 31 day columns + summary columns within 277mm A4 landscape printable width
      const fixedSum = 7 + 18 + 8 + 8 + 8 + 11; // #, Reg No, P, A, L, % = 60mm
      const remainingForNameAndDays = 277 - fixedSum; // 217mm
      const dayColWidth = isDenseMatrix
        ? Math.max(5.5, Math.min(10, Math.floor(((remainingForNameAndDays - 38) / daysInView.length) * 10) / 10))
        : undefined;
      const nameColWidth = isDenseMatrix && dayColWidth
        ? Math.max(36, remainingForNameAndDays - dayColWidth * daysInView.length)
        : 48;

      const pdfColumns: PdfColumn[] = [
        { header: "#", dataKey: "_index", align: "center", cellWidth: 7 },
        { header: "Reg No", dataKey: "admissionNo", align: "left", cellWidth: 18 },
        { header: "Student Name", dataKey: "studentName", align: "left", cellWidth: nameColWidth },
        { header: "P", dataKey: "totalPresent", align: "center", cellWidth: 8 },
        { header: "A", dataKey: "totalAbsent", align: "center", cellWidth: 8 },
        { header: "L", dataKey: "totalLeave", align: "center", cellWidth: 8 },
        { header: "%", dataKey: "percent", align: "right", cellWidth: 11 },
        ...daysInView.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          return {
            header: useCompactDayHeader ? format(day, "d") : format(day, "dd/MM"),
            dataKey: dateStr,
            align: "center" as const,
            ...(dayColWidth ? { cellWidth: dayColWidth } : {}),
          };
        }),
      ];

      const pdfRows = rowsToExport.map((row, idx) => [
        String(idx + 1),
        row.admissionNo || "-",
        row.studentName || "-",
        String(row.totalPresent),
        String(row.totalAbsent),
        String(row.totalLeave),
        `${row.percent}%`,
        ...daysInView.map((day) => row.days[format(day, "yyyy-MM-dd")] || "-"),
      ]);

      const footerSummaryRow = [
        "",
        "",
        `Total / Avg (${rowsToExport.length} Students)`,
        String(totalPresentSum),
        String(totalAbsentSum),
        String(totalLeaveSum),
        `${avgPercent}%`,
        ...daysInView.map(() => ""),
      ];

      const savedFilename = await exportService.generateStructuredPdf({
        title: "Attendance Register Report",
        subtitle: `${selectedClassName} - ${reportMode === "monthly" ? "Monthly Attendance Sheet" : "Custom Date Range Attendance"}`,
        filename: exportBaseFilename,
        madrassa: madrassa || undefined,
        academicYearName: currentAcademicYear?.name,
        reportingPeriod: periodLabel,
        generatedBy: userData?.displayName,
        orientation: "landscape",
        dense: isDenseMatrix,
        metadata: [
          { label: "Class", value: selectedClassName },
          { label: "Mode", value: reportMode === "monthly" ? "Month-Wise" : "Custom Range" },
          { label: "Performance Filter", value: filterLabelMap[filterType] },
          ...(globalThreshold !== null
            ? [{ label: "Alert Threshold", value: `${globalThreshold}%` }]
            : []),
        ],
        summary: [
          { label: "Students Listed", value: String(rowsToExport.length) },
          { label: "Avg Attendance", value: `${avgPercent}%` },
          { label: "Total Present Days", value: String(totalPresentSum) },
          { label: "Absent / Leave Days", value: `${totalAbsentSum} / ${totalLeaveSum}` },
        ],
        note: "Legend: P = Present, A = Absent, L = Leave, H = Holiday, HD = Half-Day (Unmarked), - = Not Marked",
        columns: pdfColumns,
        rows: pdfRows,
        footerSummaryRow,
      });

      toast.success(`Downloaded ${savedFilename}`);
    } catch (error: unknown) {
      console.error("Failed to generate attendance PDF:", error);
      toast.error(error instanceof Error ? error.message : "Failed to generate PDF report");
    }
  };

  return (
    <div className="space-y-4">
      <Card className="border shadow-sm">
        <CardHeader className="bg-muted/30 border-b pb-4">
          <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
            <div>
              <CardTitle>Attendance Report</CardTitle>
              <CardDescription>Check class attendance and download a PDF or CSV sheet.</CardDescription>
            </div>
            <Tabs value={reportMode} onValueChange={(v) => setReportMode(v as ReportMode)}>
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger value="monthly" className="flex-1 sm:flex-initial">By Month</TabsTrigger>
                <TabsTrigger value="custom" className="flex-1 sm:flex-initial">Custom Dates</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-3 sm:gap-4 mt-5 items-end">
            <div className="space-y-1">
              <label className="text-sm font-medium">Class</label>
              <Select value={selectedClassId} onValueChange={setSelectedClassId}>
                <SelectTrigger className="w-full sm:w-[200px] bg-background">
                  <SelectValue placeholder="Select Class" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map(c => (
                    <SelectItem key={c.id} value={c.id as string}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {reportMode === "monthly" ? (
              <>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Month</label>
                  <Select value={selectedMonth.toString()} onValueChange={(v) => setSelectedMonth(parseInt(v))}>
                    <SelectTrigger className="w-full sm:w-[150px] bg-background">
                      <SelectValue placeholder="Month" />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map(m => (
                        <SelectItem key={m.value} value={m.value.toString()}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium">Year</label>
                  <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(parseInt(v))}>
                    <SelectTrigger className="w-full sm:w-[100px] bg-background">
                      <SelectValue placeholder="Year" />
                    </SelectTrigger>
                    <SelectContent>
                      {years.map(y => (
                        <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-sm font-medium">Start Date</label>
                  <Input 
                    type="date" 
                    value={startDate} 
                    onChange={(e) => setStartDate(e.target.value)} 
                    className="w-full sm:w-[150px] bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium">End Date</label>
                  <Input 
                    type="date" 
                    value={endDate} 
                    onChange={(e) => setEndDate(e.target.value)} 
                    className="w-full sm:w-[150px] bg-background"
                  />
                </div>
              </>
            )}

            <Button 
              onClick={generateReport} 
              disabled={!selectedClassId || loading}
              className="w-full sm:w-auto mb-[1px]"
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarIcon className="mr-2 h-4 w-4" />}
              Show Report
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="p-0">
          {reportData.length > 0 ? (
            <div className="p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-muted/20 border rounded-lg">
                <div className="space-y-1 flex-1">
                  <label className="text-sm font-medium">Filter Students</label>
                  <p className="text-xs text-muted-foreground">Filter students by their attendance percentage.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button 
                    variant={filterType === "ALL" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterType("ALL")}
                  >
                    All Students
                  </Button>
                  <Button 
                    variant={filterType === "ABOVE_THRESHOLD" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterType("ABOVE_THRESHOLD")}
                  >
                    Good ({`>= ${globalThreshold ?? 75}%`})
                  </Button>
                  <Button 
                    variant={filterType === "BELOW_THRESHOLD" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterType("BELOW_THRESHOLD")}
                    className={filterType === "BELOW_THRESHOLD" ? "bg-amber-600 hover:bg-amber-700 text-white border-transparent" : "text-amber-700 border-amber-200 hover:bg-amber-50"}
                  >
                    Low ({`< ${globalThreshold ?? 75}%`})
                  </Button>
                  <Button 
                    variant={filterType === "CRITICAL" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFilterType("CRITICAL")}
                    className={filterType === "CRITICAL" ? "bg-red-600 hover:bg-red-700 text-white border-transparent" : "text-red-700 border-red-200 hover:bg-red-50"}
                  >
                    Very Low ({`< 50%`})
                  </Button>
                </div>
              </div>

              {globalThreshold !== null && (
                <div className="bg-amber-50/50 dark:bg-amber-900/20 border border-amber-200/50 dark:border-amber-800/30 rounded-md p-3 flex items-center text-amber-800 dark:text-amber-300 text-sm mt-2">
                  <AlertTriangle className="h-4 w-4 mr-2 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>Minimum attendance target is <strong className="mx-1">{globalThreshold}%</strong>. Students below this are highlighted.</span>
                </div>
              )}

              <DataTable 
                columns={columns} 
                data={filteredReportData}
                searchKey="studentName"
                searchPlaceholder="Search by student name..."
                exportFilename={exportBaseFilename}
                exportData={exportData}
                onDownloadPdf={handleDownloadPdf}
              />
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-muted-foreground bg-muted/30 rounded-lg border-dashed border-2 m-4 p-4 text-center">
              <Search className="h-8 w-8 mb-4 opacity-20" />
              <p className="text-sm">Choose a class and date, then click Show Report.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
