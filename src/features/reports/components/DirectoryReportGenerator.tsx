"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Search, Users } from "lucide-react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import { Class, NonTeachingStaff, User } from "@/types/schema";
import { Status, StudentStatus } from "@/types/enums";
import { classService } from "@/features/academic/services/classService";
import { studentService } from "@/features/students/services/studentService";
import { parentService } from "@/features/students/services/parentService";
import { staffService } from "@/features/staff/services/staffService";
import { nonTeachingStaffService } from "@/features/staff/services/nonTeachingStaffService";
import { alumniService } from "@/features/promotion/services/alumniService";
import { ExportButtons } from "@/features/reports/components/ExportButtons";
import { ReportTable } from "@/features/reports/components/ReportTable";
import { formatReportValue, PdfColumn } from "@/features/reports/services/exportService";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

type DirectoryType = "STUDENTS" | "PARENTS" | "STAFF" | "ALUMNI";

interface DirectoryRow {
  [key: string]: string;
}

export function DirectoryReportGenerator({
  preloadedClasses,
}: {
  preloadedClasses?: Class[];
} = {}) {
  const { userData, currentAcademicYear, isInitialized } = useAuthStore();
  const madrassaId = userData?.madrassaId;

  const [classes, setClasses] = useState<Class[]>(preloadedClasses || []);
  const [directoryType, setDirectoryType] = useState<DirectoryType>("STUDENTS");
  const [classId, setClassId] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");
  const [genderFilter, setGenderFilter] = useState<string>("ALL");
  const [staffRoleFilter, setStaffRoleFilter] = useState<string>("ALL");
  const [completionYear, setCompletionYear] = useState<string>("ALL");
  const [includeStudentNames, setIncludeStudentNames] = useState<boolean>(false);

  const [loading, setLoading] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [generatedType, setGeneratedType] = useState<DirectoryType>("STUDENTS");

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

  const classMap = useMemo(
    () => new Map(classes.map((c) => [c.id || "", c.name])),
    [classes]
  );

  const currentYear = new Date().getFullYear();
  const graduationYears = Array.from({ length: 12 }, (_, i) => String(currentYear - i));

  const handleDirectoryTypeChange = (nextType: DirectoryType) => {
    setDirectoryType(nextType);
    setRows([]);
    setHasGenerated(false);
  };

  const generateReport = async () => {
    if (!madrassaId) return;

    setLoading(true);
    try {
      if (directoryType === "STUDENTS") {
        const searchFilters: { classId?: string; status?: StudentStatus } = {};
        if (classId !== "ALL") searchFilters.classId = classId;
        if (statusFilter !== "ALL") searchFilters.status = statusFilter as StudentStatus;

        const { students } = await studentService.searchStudents(madrassaId, searchFilters, 2000);
        const filtered =
          genderFilter === "ALL" ? students : students.filter((s) => s.gender === genderFilter);
        filtered.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        setRows(
          filtered.map((s) => ({
            admissionNo: s.admissionNo || "-",
            name: s.name || "-",
            className: classMap.get(s.classId) || s.classId || "-",
            gender: s.gender || "-",
            dob: formatReportValue(s.dob),
            status: s.status || "ACTIVE",
          }))
        );
      } else if (directoryType === "PARENTS") {
        const [{ parents }, studentRes] = await Promise.all([
          parentService.searchParents(madrassaId, {}, 2000),
          includeStudentNames
            ? studentService.searchStudents(madrassaId, {}, 2000)
            : Promise.resolve({ students: [] }),
        ]);

        const studentNameMap = new Map(
          studentRes.students.map((s) => [s.studentId, s.name])
        );

        const filtered =
          statusFilter === "ALL"
            ? parents
            : parents.filter((p) => (p.status || "ACTIVE") === statusFilter);
        filtered.sort((a, b) => (a.fatherName || "").localeCompare(b.fatherName || ""));

        setRows(
          filtered.map((p) => ({
            fatherName: p.fatherName || "-",
            motherName: p.motherName || "-",
            mobile: p.mobile || "-",
            children: includeStudentNames
              ? (p.studentIds || []).map((id) => studentNameMap.get(id) || id).join(", ") || "-"
              : String(p.studentIds?.length || 0),
            status: p.status || "ACTIVE",
          }))
        );
      } else if (directoryType === "STAFF") {
        const [staffList, otherStaffList] = await Promise.all([
          staffService.getStaffMembers(madrassaId),
          nonTeachingStaffService.list(madrassaId).catch(() => [] as NonTeachingStaff[]),
        ]);

        const teachingRows: DirectoryRow[] =
          staffRoleFilter === "OTHER"
            ? []
            : staffList
                .filter((u: User) => (staffRoleFilter === "ALL" ? true : u.role === staffRoleFilter))
                .filter((u: User) =>
                  statusFilter === "ALL" ? true : (u.status || "ACTIVE") === statusFilter
                )
                .map((u) => ({
                  name: u.displayName || "-",
                  role: u.role || "-",
                  email: u.email || "-",
                  phone: u.contactNumber || "-",
                  classes:
                    (u.role === "TEACHER" || u.role === "PRINCIPAL") && u.assignedClassIds?.length
                      ? u.assignedClassIds.map((id) => classMap.get(id) || id).join(", ")
                      : "-",
                  status: u.status || "ACTIVE",
                }));

        const otherRows: DirectoryRow[] =
          staffRoleFilter === "ALL" || staffRoleFilter === "OTHER"
            ? otherStaffList
                .filter((s: NonTeachingStaff) =>
                  statusFilter === "ALL" ? true : (s.status || "ACTIVE") === statusFilter
                )
                .map((s) => ({
                  name: s.displayName || "-",
                  role: `${s.designation || "Other Staff"} (No Login)`,
                  email: s.email || "-",
                  phone: s.contactNumber || "-",
                  classes: "-",
                  status: s.status || "ACTIVE",
                }))
            : [];

        setRows(
          [...teachingRows, ...otherRows].sort((a, b) =>
            (a.name || "").localeCompare(b.name || "")
          )
        );
      } else {
        const alumniFilters: { completionYear?: number; status?: Status } = {};
        if (completionYear !== "ALL") alumniFilters.completionYear = Number(completionYear);
        if (statusFilter !== "ALL") alumniFilters.status = statusFilter as Status;

        const { alumni } = await alumniService.getAlumniList(madrassaId, alumniFilters, 2000);
        alumni.sort((a, b) => (a.name || "").localeCompare(b.name || ""));

        setRows(
          alumni.map((a) => ({
            alumniId: a.alumniId || "-",
            name: a.name || "-",
            completionYear: a.completionYear || "-",
            mobile: a.mobile || "-",
            email: a.email || "-",
            status: a.status || "ACTIVE",
          }))
        );
      }

      setGeneratedType(directoryType);
      setHasGenerated(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate directory report");
    } finally {
      setLoading(false);
    }
  };

  const columns: PdfColumn<DirectoryRow>[] = useMemo(() => {
    if (generatedType === "STUDENTS") {
      return [
        { header: "Adm No", dataKey: "admissionNo" },
        { header: "Student Name", dataKey: "name" },
        { header: "Class", dataKey: "className" },
        { header: "Gender", dataKey: "gender", align: "center" },
        { header: "Date of Birth", dataKey: "dob" },
        { header: "Status", dataKey: "status", align: "center" },
      ];
    }
    if (generatedType === "PARENTS") {
      return [
        { header: "Father's Name", dataKey: "fatherName" },
        { header: "Mother's Name", dataKey: "motherName" },
        { header: "Mobile", dataKey: "mobile" },
        {
          header: includeStudentNames ? "Linked Students" : "Children Count",
          dataKey: "children",
          align: includeStudentNames ? "left" : "center",
        },
        { header: "Status", dataKey: "status", align: "center" },
      ];
    }
    if (generatedType === "STAFF") {
      return [
        { header: "Name", dataKey: "name" },
        { header: "Role", dataKey: "role", align: "center" },
        { header: "Email", dataKey: "email" },
        { header: "Phone", dataKey: "phone" },
        { header: "Assigned Classes", dataKey: "classes" },
        { header: "Status", dataKey: "status", align: "center" },
      ];
    }
    return [
      { header: "Alumni ID", dataKey: "alumniId" },
      { header: "Name", dataKey: "name" },
      { header: "Completion Year", dataKey: "completionYear", align: "center" },
      { header: "Mobile", dataKey: "mobile" },
      { header: "Email", dataKey: "email" },
      { header: "Status", dataKey: "status", align: "center" },
    ];
  }, [generatedType, includeStudentNames]);

  const reportTitles: Record<DirectoryType, string> = {
    STUDENTS: "Students List",
    PARENTS: "Parents List",
    STAFF: "Teachers & Staff List",
    ALUMNI: "Alumni List",
  };

  const metadataItems = useMemo(() => {
    const items = [{ label: "Status", value: statusFilter }];
    if (generatedType === "STUDENTS") {
      items.unshift({
        label: "Class",
        value: classId === "ALL" ? "All Classes" : classMap.get(classId) || classId,
      });
      items.push({ label: "Gender", value: genderFilter });
    } else if (generatedType === "STAFF") {
      items.unshift({ label: "Role", value: staffRoleFilter });
    } else if (generatedType === "ALUMNI") {
      items.unshift({ label: "Batch Year", value: completionYear });
    }
    return items;
  }, [generatedType, statusFilter, classId, classMap, genderFilter, staffRoleFilter, completionYear]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#ABC270]" />
            Member Lists
          </CardTitle>
          <CardDescription>
            View and download lists of Students, Parents, Teachers, and Alumni.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Select List</label>
              <Select
                value={directoryType}
                onValueChange={(v) => handleDirectoryTypeChange(v as DirectoryType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STUDENTS">Students</SelectItem>
                  <SelectItem value="PARENTS">Parents</SelectItem>
                  <SelectItem value="STAFF">Teachers &amp; Staff</SelectItem>
                  <SelectItem value="ALUMNI">Alumni</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {directoryType === "STUDENTS" && (
              <>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Class</label>
                  <Select value={classId} onValueChange={setClassId}>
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
                  <label className="text-sm font-medium">Gender</label>
                  <Select value={genderFilter} onValueChange={setGenderFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Genders</SelectItem>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            {directoryType === "STAFF" && (
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium">Role</label>
                <Select value={staffRoleFilter} onValueChange={setStaffRoleFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Staff Roles</SelectItem>
                    <SelectItem value="PRINCIPAL">Principal</SelectItem>
                    <SelectItem value="TEACHER">Teacher</SelectItem>
                    <SelectItem value="OTHER">Other / Non-Teaching</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {directoryType === "ALUMNI" && (
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium">Completion Year</label>
                <Select value={completionYear} onValueChange={setCompletionYear}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Years</SelectItem>
                    {graduationYears.map((y) => (
                      <SelectItem key={y} value={y}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={generateReport} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Show List
            </Button>
          </div>

          {directoryType === "PARENTS" && (
            <div className="flex items-center space-x-2 pt-1">
              <Switch
                id="include-student-names"
                checked={includeStudentNames}
                onCheckedChange={setIncludeStudentNames}
              />
              <Label htmlFor="include-student-names" className="text-xs text-muted-foreground">
                Show student names next to each parent
              </Label>
            </div>
          )}
        </CardContent>
      </Card>

      {hasGenerated ? (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle>
              {reportTitles[generatedType]} ({rows.length})
            </CardTitle>
            <ExportButtons
              data={rows}
              columns={columns}
              filename={`${generatedType}_List`}
              title={reportTitles[generatedType]}
              pdfOptions={{
                reportingPeriod: currentAcademicYear?.name || undefined,
                metadata: metadataItems,
              }}
            />
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : (
              <ReportTable columns={columns} data={rows} />
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="h-56 flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-xl border-dashed border-2 p-4 text-center">
          <Search className="h-8 w-8 mb-3 opacity-25" />
          <p className="text-sm">Choose a list and click Show List.</p>
        </div>
      )}
    </div>
  );
}
