"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageCircle,
  Plus,
  Trash2,
  Upload,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildLoginCredentialsMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";

import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { useAuthStore } from "@/stores/authStore";
import { classService } from "@/features/academic/services/classService";
import {
  bulkAdmissionService,
  BulkAdmissionResult,
  MinimalStudentRowInput,
  normalizeMobile,
} from "@/features/students/services/bulkAdmissionService";
import { exportService } from "@/features/reports/services/exportService";
import { getFriendlyErrorMessage } from "@/utils/errorUtils";
import { Class } from "@/types/schema";
import { Gender } from "@/types/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface QuickRow {
  key: string;
  name: string;
  classId: string;
  parentMobile: string;
  fatherName: string;
  gender: "" | Gender;
}

interface ParsedUploadRow {
  rowNo: number;
  name: string;
  classText: string;
  classId: string;
  rollNumber?: number | null | undefined;
  parentMobile: string;
  fatherName: string;
  gender: "" | Gender;
  error?: string | undefined;
}

function createEmptyRow(defaultClassId = ""): QuickRow {
  return {
    key: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: "",
    classId: defaultClassId,
    parentMobile: "",
    fatherName: "",
    gender: "",
  };
}

export default function ImportStudentsPage() {
  const { userData, madrassa, currentAcademicYear } = useAuthStore();
  const madrassaId = userData?.madrassaId;
  const uid = userData?.uid || userData?.id || "SYSTEM";

  const [classes, setClasses] = useState<Class[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [importError, setImportError] = useState<{ title: string; description: string; actionHint?: string } | null>(null);
  const [result, setResult] = useState<BulkAdmissionResult | null>(null);
  const [sentWhatsAppIds, setSentWhatsAppIds] = useState<Set<string>>(new Set());

  // Quick Entry state
  const [quickRows, setQuickRows] = useState<QuickRow[]>(() => [
    createEmptyRow(),
    createEmptyRow(),
    createEmptyRow(),
  ]);

  // Excel Upload state
  const [uploadedRows, setUploadedRows] = useState<ParsedUploadRow[]>([]);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");

  useEffect(() => {
    if (!madrassaId) return;
    setLoadingClasses(true);
    classService
      .getClasses(madrassaId, "ACTIVE", undefined, 100)
      .then((res) => setClasses(res.classes || []))
      .catch(() => toast.error("Failed to load classes"))
      .finally(() => setLoadingClasses(false));
  }, [madrassaId]);

  const classMapById = useMemo(
    () => new Map(classes.map((c) => [c.id || "", c.name])),
    [classes]
  );

  const classLookupByName = useMemo(() => {
    const map = new Map<string, Class>();
    classes.forEach((c) => {
      map.set(c.name.trim().toLowerCase(), c);
    });
    return map;
  }, [classes]);

  // ── Quick Table Handlers ─────────────────────────────────────────────────
  const updateQuickRow = (key: string, patch: Partial<QuickRow>) => {
    setQuickRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const addQuickRows = (count: number) => {
    const lastClassId = quickRows[quickRows.length - 1]?.classId || "";
    setQuickRows((prev) => [
      ...prev,
      ...Array.from({ length: count }, () => createEmptyRow(lastClassId)),
    ]);
  };

  const removeQuickRow = (key: string) => {
    setQuickRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  };

  const handleQuickSave = async () => {
    if (!madrassaId) return;
    const nonEmpty = quickRows.filter(
      (r) => r.name.trim() || r.parentMobile.trim() || r.classId
    );
    if (nonEmpty.length === 0) {
      toast.error("Please enter at least one student.");
      return;
    }

    for (let i = 0; i < nonEmpty.length; i++) {
      const r = nonEmpty[i]!;
      const cleanMob = normalizeMobile(r.parentMobile);
      if (!r.name.trim()) {
        toast.error(`Row ${i + 1}: Please enter Student Name.`);
        return;
      }
      if (!r.classId) {
        toast.error(`Row ${i + 1}: Please select a Class for ${r.name}.`);
        return;
      }
      if (cleanMob.length < 8 || cleanMob.length > 15) {
        toast.error(`Row ${i + 1}: Please enter a valid Parent Mobile number for ${r.name}.`);
        return;
      }
    }

    const payload: MinimalStudentRowInput[] = nonEmpty.map((r) => ({
      name: r.name.trim(),
      classId: r.classId,
      className: classMapById.get(r.classId) || r.classId,
      parentMobile: normalizeMobile(r.parentMobile),
      ...(r.fatherName.trim() ? { fatherName: r.fatherName.trim() } : {}),
      ...(r.gender ? { gender: r.gender } : {}),
    }));

    setSubmitting(true);
    setImportError(null);
    try {
      const res = await bulkAdmissionService.admitMinimalStudents(madrassaId, payload, uid);
      setResult(res);
      toast.success(`Added ${res.addedStudents} student(s) successfully!`);
    } catch (err) {
      const friendly = getFriendlyErrorMessage(err);
      setImportError(friendly);
      toast.error(friendly.title);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Excel Upload Handlers ────────────────────────────────────────────────
  const handleDownloadTemplate = async () => {
    try {
      const XLSX = await import("xlsx");
      const sampleClass = classes[0]?.name || "Class 1";
      const templateRows = [
        {
          "Student Name": "Ahammed Ali",
          Class: sampleClass,
          "Parent Mobile": "9876543210",
          "Father Name (Optional)": "Abdul Rahman",
          "Gender (Optional)": "MALE",
          "Roll Number (Optional)": "",
        },
        {
          "Student Name": "Fathima Ali",
          Class: sampleClass,
          "Parent Mobile": "9876543210",
          "Father Name (Optional)": "Abdul Rahman",
          "Gender (Optional)": "FEMALE",
          "Roll Number (Optional)": "",
        },
      ];

      const wb = XLSX.utils.book_new();
      const wsStudents = XLSX.utils.json_to_sheet(templateRows);
      XLSX.utils.book_append_sheet(wb, wsStudents, "Students");

      const classListRows = classes.map((c) => ({ "Class Name (Copy Exactly)": c.name }));
      if (classListRows.length > 0) {
        const wsClasses = XLSX.utils.json_to_sheet(classListRows);
        XLSX.utils.book_append_sheet(wb, wsClasses, "Available Classes");
      }

      XLSX.writeFile(wb, "Students_Quick_Import_Template.xlsx");
      toast.success("Template downloaded");
    } catch {
      toast.error("Failed to download template");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const XLSX = await import("xlsx");
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        toast.error("The uploaded file is empty.");
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets[firstSheetName]!
      );

      if (rawRows.length === 0) {
        toast.error("No student rows found in the sheet.");
        return;
      }

      const pickField = (obj: Record<string, unknown>, candidates: string[]) => {
        for (const key of Object.keys(obj)) {
          const norm = key.trim().toLowerCase();
          if (candidates.some((c) => norm === c || norm.startsWith(c))) {
            return String(obj[key] ?? "").trim();
          }
        }
        return "";
      };

      const parsed: ParsedUploadRow[] = rawRows.map((raw, idx) => {
        const name = pickField(raw, ["student name", "name"]);
        const classText = pickField(raw, ["class", "class name"]);
        const mobileRaw = pickField(raw, ["parent mobile", "mobile", "phone"]);
        const parentMobile = normalizeMobile(mobileRaw);
        const fatherName = pickField(raw, ["father name", "father"]);
        const genderRaw = pickField(raw, ["gender"]).toUpperCase();
        const rollRaw = pickField(raw, ["roll number", "roll no", "roll"]);
        const parsedRoll = rollRaw ? Number(rollRaw) : null;
        const rollNumber =
          parsedRoll !== null && Number.isInteger(parsedRoll) && parsedRoll >= 1
            ? parsedRoll
            : null;
        const gender: "" | Gender =
          genderRaw === "MALE" || genderRaw === "M"
            ? "MALE"
            : genderRaw === "FEMALE" || genderRaw === "F"
              ? "FEMALE"
              : "";

        const matchedClass = classLookupByName.get(classText.trim().toLowerCase());
        let error: string | undefined;
        if (!name) error = "Missing student name";
        else if (!matchedClass?.id) error = `Unknown class "${classText || "-"}"`;
        else if (parentMobile.length < 8 || parentMobile.length > 15) {
          error = "Invalid mobile number";
        } else if (rollRaw && rollNumber === null) {
          error = "Roll Number must be a positive whole number";
        }

        return {
          rowNo: idx + 2,
          name,
          classText,
          classId: matchedClass?.id || "",
          rollNumber,
          parentMobile,
          fatherName,
          gender,
          error,
        };
      });

      setUploadedFileName(file.name);
      setUploadedRows(parsed);
    } catch {
      toast.error("Could not read file. Please use the Excel/CSV template.");
    } finally {
      e.target.value = "";
    }
  };

  const validUploadedRows = useMemo(
    () => uploadedRows.filter((r) => !r.error && r.classId),
    [uploadedRows]
  );

  const handleImportUploaded = async () => {
    if (!madrassaId || validUploadedRows.length === 0) return;

    const payload: MinimalStudentRowInput[] = validUploadedRows.map((r) => ({
      name: r.name,
      classId: r.classId,
      className: classMapById.get(r.classId) || r.classText,
      ...(r.rollNumber ? { rollNumber: r.rollNumber } : {}),
      parentMobile: r.parentMobile,
      ...(r.fatherName ? { fatherName: r.fatherName } : {}),
      ...(r.gender ? { gender: r.gender } : {}),
    }));

    setSubmitting(true);
    setImportError(null);
    try {
      const res = await bulkAdmissionService.admitMinimalStudents(madrassaId, payload, uid);
      setResult(res);
      toast.success(`Imported ${res.addedStudents} student(s) successfully!`);
    } catch (err) {
      const friendly = getFriendlyErrorMessage(err);
      setImportError(friendly);
      toast.error(friendly.title);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Credential Export Helpers ────────────────────────────────────────────
  const handleDownloadCredsPdf = async () => {
    if (!result || result.credentials.length === 0) return;
    try {
      const saved = await exportService.exportToPdf(
        result.credentials,
        [
          { header: "Student(s)", dataKey: "childrenNames" },
          { header: "Class", dataKey: "classNames" },
          { header: "Mobile", dataKey: "mobile" },
          { header: "Dummy User ID", dataKey: "dummyUserId" },
          { header: "Temp Password", dataKey: "tempPassword" },
        ],
        "Parent First-Time Login Sheet",
        "Parent_Login_Credentials",
        {
          subtitle: "Share these temporary login details with parents to complete their profile",
          madrassa: madrassa || undefined,
          academicYearName: currentAcademicYear?.name,
          generatedBy: userData?.displayName,
        }
      );
      toast.success(`Downloaded ${saved}`);
    } catch {
      toast.error("Failed to download PDF");
    }
  };

  const handleDownloadCredsExcel = async () => {
    if (!result || result.credentials.length === 0) return;
    try {
      await exportService.exportToExcel(
        result.credentials.map((c) => ({
          "Student(s)": c.childrenNames,
          Class: c.classNames,
          "Parent Mobile": c.mobile,
          "Father Name": c.fatherName,
          "Dummy User ID": c.dummyUserId,
          "Temporary Password": c.tempPassword,
        })),
        "Parent_Login_Credentials"
      );
      toast.success("Login sheet downloaded");
    } catch {
      toast.error("Failed to download Excel");
    }
  };

  return (
    <RoleGuard allowedRoles={["MANAGEMENT", "PRINCIPAL"]}>
      <div className="space-y-6 pb-12 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" asChild className="rounded-xl">
              <Link href="/students">
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Back
              </Link>
            </Button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                Quick Add Students
              </h1>
              <p className="text-sm text-muted-foreground">
                Add students using only Name, Class, and Parent Mobile. Parents complete the rest when they log in.
              </p>
            </div>
          </div>
        </div>

        {importError && (
          <div className="p-4 bg-red-50/90 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-2xl text-sm border border-red-200 dark:border-red-900/50 shadow-xs flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              <p className="font-bold text-base text-red-900 dark:text-red-100">{importError.title}</p>
              <p className="text-sm text-red-800 dark:text-red-200 leading-relaxed">{importError.description}</p>
              {importError.actionHint && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300 pt-1">
                  💡 <strong>What you can do:</strong> {importError.actionHint}
                </p>
              )}
            </div>
          </div>
        )}

        {result ? (
          <Card className="rounded-2xl border-border">
            <CardHeader className="border-b border-border/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-6 w-6 text-[#5A7224] dark:text-[#ABC270]" />
                  <div>
                    <CardTitle>Students Added Successfully</CardTitle>
                    <CardDescription>
                      {result.addedStudents} student(s) added • {result.createdParents} new parent login(s) created
                      {result.linkedToExistingParents > 0
                        ? ` • ${result.linkedToExistingParents} linked to existing parent`
                        : ""}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {result.credentials.length > 0 && (
                    <>
                      <Button variant="outline" size="sm" onClick={handleDownloadCredsExcel}>
                        <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                        Excel Logins
                      </Button>
                      <Button
                        size="sm"
                        className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold"
                        onClick={handleDownloadCredsPdf}
                      >
                        <FileText className="w-4 h-4 mr-1.5" />
                        Download Login PDF
                      </Button>
                    </>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setResult(null);
                      setQuickRows([createEmptyRow(), createEmptyRow(), createEmptyRow()]);
                      setUploadedRows([]);
                      setUploadedFileName("");
                    }}
                  >
                    Add More
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {result.credentials.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  All imported students were linked to existing parent accounts.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground font-medium">
                    Share these temporary User IDs and passwords with parents. They will complete their profile and set their own email &amp; password on first login.
                  </p>
                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b">
                        <tr>
                          <th className="px-3 py-2.5">Student(s)</th>
                          <th className="px-3 py-2.5">Class</th>
                          <th className="px-3 py-2.5">Mobile</th>
                          <th className="px-3 py-2.5">Dummy User ID</th>
                          <th className="px-3 py-2.5">Temp Password</th>
                          <th className="px-3 py-2.5 text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {result.credentials.map((c) => {
                          const validPhone = formatWhatsAppPhone(c.mobile);
                          const isSent = sentWhatsAppIds.has(c.parentId);
                          return (
                            <tr key={c.parentId}>
                              <td className="px-3 py-2.5 font-medium">{c.childrenNames}</td>
                              <td className="px-3 py-2.5 text-muted-foreground">{c.classNames}</td>
                              <td className="px-3 py-2.5 font-mono text-xs">{c.mobile}</td>
                              <td className="px-3 py-2.5 font-mono font-bold text-primary">
                                {c.dummyUserId}
                              </td>
                              <td className="px-3 py-2.5 font-mono font-bold">{c.tempPassword}</td>
                              <td className="px-3 py-2.5 text-right">
                                {validPhone ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                      const msg = buildLoginCredentialsMessage({
                                        ...(madrassa?.name ? { madrassaName: madrassa.name } : {}),
                                        recipientName: c.fatherName,
                                        studentNames: c.childrenNames,
                                        loginId: c.dummyUserId,
                                        tempPassword: c.tempPassword,
                                        roleLabel: "Parent",
                                      });
                                      if (openWhatsAppChat(c.mobile, msg)) {
                                        setSentWhatsAppIds((prev) => new Set(prev).add(c.parentId));
                                      }
                                    }}
                                    className={
                                      isSent
                                        ? "h-7 px-2.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        : "h-7 px-2.5 rounded-lg text-xs font-semibold bg-[#25D366] hover:bg-[#20BD5A] text-white"
                                    }
                                  >
                                    {isSent ? (
                                      <>
                                        <Check className="w-3 h-3 mr-1" /> Sent
                                      </>
                                    ) : (
                                      <>
                                        <MessageCircle className="w-3 h-3 mr-1" /> WhatsApp
                                      </>
                                    )}
                                  </Button>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {result.linkedPendingParents && result.linkedPendingParents.length > 0 && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2">
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Linked to Existing Unactivated Parent Accounts
                  </p>
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    These students share a mobile number with an already-created parent account below. If you need a new password for them, use <strong>New Temp Pass</strong> in the <strong>Parents</strong> page.
                  </p>
                  <div className="space-y-1.5 pt-1">
                    {result.linkedPendingParents.map((lp) => (
                      <div key={lp.parentId} className="text-xs flex flex-wrap items-center justify-between gap-2 bg-white/80 dark:bg-card rounded-lg px-3 py-2 border border-amber-200/70 dark:border-amber-900/50">
                        <span className="font-medium">{lp.childrenNames} ({lp.mobile})</span>
                        <span className="font-mono font-bold text-primary">User ID: {lp.dummyUserId}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Tabs defaultValue="quick-table" className="space-y-4">
            <TabsList className="flex flex-wrap w-full sm:w-fit h-auto p-1.5 gap-1.5 bg-muted/60 rounded-2xl border border-border">
              <TabsTrigger
                value="quick-table"
                className="rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold"
              >
                Quick Entry Table
              </TabsTrigger>
              <TabsTrigger
                value="excel"
                className="rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold"
              >
                Upload Excel / CSV
              </TabsTrigger>
            </TabsList>

            <TabsContent value="quick-table">
              <Card className="rounded-2xl border-border">
                <CardHeader className="pb-3 border-b border-border/60">
                  <CardTitle className="text-base">Enter Multiple Students</CardTitle>
                  <CardDescription className="text-xs">
                    Siblings with the same Parent Mobile automatically share one parent login.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 sm:p-5 space-y-4">
                  {loadingClasses ? (
                    <div className="py-10 flex justify-center">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto border rounded-xl">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50 text-xs text-muted-foreground border-b">
                            <tr>
                              <th className="px-3 py-2.5 text-left w-8">#</th>
                              <th className="px-3 py-2.5 text-left min-w-[180px]">Student Name *</th>
                              <th className="px-3 py-2.5 text-left min-w-[160px]">Class *</th>
                              <th className="px-3 py-2.5 text-left min-w-[150px]">Parent Mobile *</th>
                              <th className="px-3 py-2.5 text-left min-w-[160px]">Father Name</th>
                              <th className="px-3 py-2.5 text-left min-w-[120px]">Gender</th>
                              <th className="px-2 py-2.5 w-10"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {quickRows.map((row, idx) => (
                              <tr key={row.key}>
                                <td className="px-3 py-2 text-xs text-muted-foreground">{idx + 1}</td>
                                <td className="px-2 py-2">
                                  <Input
                                    placeholder="Student name"
                                    value={row.name}
                                    onChange={(e) =>
                                      updateQuickRow(row.key, { name: e.target.value })
                                    }
                                    className="h-9"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <Select
                                    value={row.classId}
                                    onValueChange={(v) => updateQuickRow(row.key, { classId: v })}
                                  >
                                    <SelectTrigger className="h-9">
                                      <SelectValue placeholder="Select class" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {classes.map((c) => (
                                        <SelectItem key={c.id} value={c.id as string}>
                                          {c.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="px-2 py-2">
                                  <Input
                                    placeholder="10-digit mobile"
                                    value={row.parentMobile}
                                    onChange={(e) =>
                                      updateQuickRow(row.key, { parentMobile: e.target.value })
                                    }
                                    className="h-9 font-mono"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <Input
                                    placeholder="Optional"
                                    value={row.fatherName}
                                    onChange={(e) =>
                                      updateQuickRow(row.key, { fatherName: e.target.value })
                                    }
                                    className="h-9"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <Select
                                    value={row.gender || "UNSPECIFIED"}
                                    onValueChange={(v) =>
                                      updateQuickRow(row.key, {
                                        gender: v === "UNSPECIFIED" ? "" : (v as Gender),
                                      })
                                    }
                                  >
                                    <SelectTrigger className="h-9">
                                      <SelectValue placeholder="Optional" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="UNSPECIFIED">Optional</SelectItem>
                                      <SelectItem value="MALE">Male</SelectItem>
                                      <SelectItem value="FEMALE">Female</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </td>
                                <td className="px-2 py-2 text-center">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    onClick={() => removeQuickRow(row.key)}
                                    disabled={quickRows.length === 1}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                          <Button variant="outline" size="sm" onClick={() => addQuickRows(1)}>
                            <Plus className="h-4 w-4 mr-1" /> Add Row
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => addQuickRows(5)}>
                            <Plus className="h-4 w-4 mr-1" /> Add 5 Rows
                          </Button>
                        </div>

                        <Button
                          onClick={handleQuickSave}
                          disabled={submitting}
                          className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl"
                        >
                          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Save All Students
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="excel">
              <Card className="rounded-2xl border-border">
                <CardHeader className="pb-3 border-b border-border/60">
                  <CardTitle className="text-base">Upload Excel / CSV File</CardTitle>
                  <CardDescription className="text-xs">
                    Download the simple template, fill Student Name, Class, and Parent Mobile, then upload to preview before saving.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between p-4 rounded-xl border bg-muted/20">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">Step 1: Download Excel Template</p>
                      <p className="text-xs text-muted-foreground">
                        Includes a sheet of your exact Class names for easy copy-paste.
                      </p>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
                      <Download className="h-4 w-4 mr-1.5" />
                      Download Template
                    </Button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between p-4 rounded-xl border bg-muted/20">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">Step 2: Upload Filled Sheet</p>
                      <p className="text-xs text-muted-foreground">
                        {uploadedFileName
                          ? `Loaded: ${uploadedFileName} (${uploadedRows.length} rows)`
                          : "Supports .xlsx, .xls, and .csv files."}
                      </p>
                    </div>
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <span className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted transition-colors">
                        <Upload className="h-4 w-4 mr-1.5" />
                        Choose File
                      </span>
                    </label>
                  </div>

                  {uploadedRows.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <span>Preview ({uploadedRows.length} rows)</span>
                          <Badge className="bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270] border-0">
                            {validUploadedRows.length} Ready
                          </Badge>
                          {uploadedRows.length - validUploadedRows.length > 0 && (
                            <Badge variant="destructive">
                              {uploadedRows.length - validUploadedRows.length} With Errors
                            </Badge>
                          )}
                        </div>
                        <Button
                          onClick={handleImportUploaded}
                          disabled={submitting || validUploadedRows.length === 0}
                          className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl"
                        >
                          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Import {validUploadedRows.length} Valid Student(s)
                        </Button>
                      </div>

                      <div className="overflow-x-auto border rounded-xl max-h-[380px]">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-muted/50 text-xs text-muted-foreground border-b sticky top-0">
                            <tr>
                              <th className="px-3 py-2">Row</th>
                              <th className="px-3 py-2">Student Name</th>
                              <th className="px-3 py-2">Class</th>
                              <th className="px-3 py-2">Parent Mobile</th>
                              <th className="px-3 py-2">Father Name</th>
                              <th className="px-3 py-2">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {uploadedRows.map((r) => (
                              <tr
                                key={r.rowNo}
                                className={r.error ? "bg-red-50/60 dark:bg-red-950/20" : ""}
                              >
                                <td className="px-3 py-2 text-xs text-muted-foreground">
                                  {r.rowNo}
                                </td>
                                <td className="px-3 py-2 font-medium">{r.name || "-"}</td>
                                <td className="px-3 py-2">{r.classText || "-"}</td>
                                <td className="px-3 py-2 font-mono text-xs">
                                  {r.parentMobile || "-"}
                                </td>
                                <td className="px-3 py-2">{r.fatherName || "-"}</td>
                                <td className="px-3 py-2">
                                  {r.error ? (
                                    <span className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1 font-medium">
                                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                      {r.error}
                                    </span>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="text-[11px] text-[#5A7224] dark:text-[#ABC270]"
                                    >
                                      Ready
                                    </Badge>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </RoleGuard>
  );
}
