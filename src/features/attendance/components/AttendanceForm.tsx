"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { Attendance, DailyAttendanceRecord } from "@/types/schema";
import { Student } from "@/features/students/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckIcon, XIcon, UserMinusIcon, SaveIcon, SendIcon, Loader2, Sparkles, UserCheck } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { serverTimestamp, Timestamp } from "firebase/firestore";

interface AttendanceFormProps {
  attendance: Attendance;
  students: Student[];
  onSaveDraft: (data: Record<string, DailyAttendanceRecord>) => Promise<void>;
  onSubmit: (data: Record<string, DailyAttendanceRecord>) => Promise<void>;
  isSubmitting: boolean;
  disabled: boolean;
}

interface FormValues {
  records: Record<string, { status: "PRESENT" | "ABSENT" | "LEAVE" | "NONE"; remarks: string }>;
}

export function AttendanceForm({ attendance, students, onSaveDraft, onSubmit, isSubmitting, disabled }: AttendanceFormProps) {
  const { userData } = useAuthStore();
  const user = userData;
  const [activeAction, setActiveAction] = useState<'DRAFT' | 'SUBMIT' | null>(null);

  // Initialize form with existing records
  const defaultValues: FormValues = {
    records: {}
  };

  students.forEach(student => {
    const existing = attendance.attendance[student.studentId];
    defaultValues.records[student.studentId] = {
      status: existing?.status || "PRESENT",
      remarks: existing?.remarks || "",
    };
  });

  const { control, setValue, getValues, watch } = useForm<FormValues>({
    defaultValues,
  });

  const watchedRecords = watch("records");

  const handleAction = async (action: 'DRAFT' | 'SUBMIT') => {
    try {
      setActiveAction(action);
      const values = getValues();
      const finalRecords: Record<string, DailyAttendanceRecord> = {};
      
      students.forEach(student => {
        const formVal = values.records[student.studentId];
        const existing = attendance.attendance[student.studentId];
        
        finalRecords[student.studentId] = {
          status: formVal?.status || "PRESENT",
          remarks: formVal?.remarks || "",
          markedBy: existing?.markedBy || user?.uid || "SYSTEM",
          updatedBy: user?.uid || "SYSTEM",
          updatedAt: serverTimestamp() as unknown as Timestamp,
        };
      });

      if (action === 'DRAFT') {
        await onSaveDraft(finalRecords);
      } else {
        await onSubmit(finalRecords);
      }
    } finally {
      setActiveAction(null);
    }
  };

  const markAll = (status: "PRESENT" | "ABSENT" | "LEAVE" | "NONE") => {
    students.forEach(student => {
      setValue(`records.${student.studentId}.status`, status, { shouldDirty: true });
    });
  };

  const resetAll = () => {
    students.forEach(student => {
      setValue(`records.${student.studentId}.status`, "PRESENT", { shouldDirty: true });
      setValue(`records.${student.studentId}.remarks`, "", { shouldDirty: true });
    });
  };

  // Sort students alphabetically
  const sortedStudents = [...students].sort((a, b) => a.name.localeCompare(b.name));

  // Current tallies
  const presentCount = sortedStudents.filter(s => (watchedRecords[s.studentId]?.status || "PRESENT") === "PRESENT").length;
  const absentCount = sortedStudents.filter(s => watchedRecords[s.studentId]?.status === "ABSENT").length;
  const leaveCount = sortedStudents.filter(s => watchedRecords[s.studentId]?.status === "LEAVE").length;

  return (
    <div className="space-y-6">
      {/* Live Counter & Quick Actions Banner */}
      {!disabled && (
        <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FDA769]" />
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Attendance Actions
              </span>
            </div>
            
            {/* Live Count Pills */}
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]">
                {presentCount} Present
              </span>
              <span className="px-2.5 py-1 rounded-full bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400">
                {absentCount} Absent
              </span>
              {leaveCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#FEC868]/40 text-[#473C33]">
                  {leaveCount} Leave
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1 border-t border-border/60">
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={() => markAll("PRESENT")} 
              className="rounded-xl h-10 px-3.5 text-xs font-bold hover:bg-[#ABC270]/20 hover:text-[#473C33] border-border"
            >
              <CheckIcon className="w-4 h-4 mr-1.5 text-[#5A7224] dark:text-[#ABC270]" /> Mark All Present
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={() => markAll("ABSENT")} 
              className="rounded-xl h-10 px-3.5 text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 border-border"
            >
              <XIcon className="w-4 h-4 mr-1.5 text-red-500" /> Mark All Absent
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={() => markAll("LEAVE")} 
              className="rounded-xl h-10 px-3.5 text-xs font-bold hover:bg-[#FEC868]/20 border-border"
            >
              <UserMinusIcon className="w-4 h-4 mr-1.5 text-[#FEC868]" /> Mark All Leave
            </Button>
            <Button 
              type="button" 
              variant="ghost" 
              size="sm" 
              onClick={resetAll} 
              className="rounded-xl h-10 px-3 text-xs text-muted-foreground hover:text-foreground ml-auto"
            >
              Reset
            </Button>
          </div>
        </div>
      )}

      {/* Student List: Adaptive Mobile Cards & Desktop Table */}
      <div className="space-y-3">
        {/* Mobile View: Large touch-friendly individual student cards */}
        <div className="block md:hidden space-y-3">
          {sortedStudents.map((student, index) => (
            <Controller
              key={student.studentId}
              control={control}
              name={`records.${student.studentId}.status`}
              render={({ field }) => {
                const currentStatus = field.value || "PRESENT";
                return (
                  <div className="bg-card p-4 rounded-2xl border border-border shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-bold text-base text-foreground">{student.name}</p>
                          <p className="text-xs text-muted-foreground font-mono">{student.admissionNo || student.studentId}</p>
                        </div>
                      </div>
                      
                      {/* Active Status Badge */}
                      <span className={`text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                        currentStatus === "PRESENT" 
                          ? "bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270]" 
                          : currentStatus === "ABSENT" 
                          ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400" 
                          : "bg-[#FEC868]/30 text-[#8A5A00]"
                      }`}>
                        {currentStatus}
                      </span>
                    </div>

                    {/* Big Touch-Target Status Selector Buttons (min 44px) */}
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={disabled || isSubmitting}
                        onClick={() => field.onChange("PRESENT")}
                        className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          currentStatus === "PRESENT"
                            ? "bg-[#ABC270] text-[#473C33] shadow-xs"
                            : "bg-muted/50 text-muted-foreground border border-border hover:bg-muted"
                        }`}
                      >
                        <CheckIcon className="w-4 h-4" /> Present
                      </button>
                      <button
                        type="button"
                        disabled={disabled || isSubmitting}
                        onClick={() => field.onChange("ABSENT")}
                        className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          currentStatus === "ABSENT"
                            ? "bg-red-600 text-white shadow-xs"
                            : "bg-muted/50 text-muted-foreground border border-border hover:bg-muted"
                        }`}
                      >
                        <XIcon className="w-4 h-4" /> Absent
                      </button>
                      <button
                        type="button"
                        disabled={disabled || isSubmitting}
                        onClick={() => field.onChange("LEAVE")}
                        className={`min-h-[44px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                          currentStatus === "LEAVE"
                            ? "bg-[#FEC868] text-[#473C33] shadow-xs"
                            : "bg-muted/50 text-muted-foreground border border-border hover:bg-muted"
                        }`}
                      >
                        <UserMinusIcon className="w-4 h-4" /> Leave
                      </button>
                    </div>

                    {/* Remarks Input */}
                    <Controller
                      control={control}
                      name={`records.${student.studentId}.remarks`}
                      render={({ field: remarkField }) => (
                        <Input
                          {...remarkField}
                          placeholder="Optional notes / reason..."
                          disabled={disabled || isSubmitting}
                          className="h-10 text-xs rounded-xl bg-muted/30"
                        />
                      )}
                    />
                  </div>
                );
              }}
            />
          ))}
        </div>

        {/* Desktop View: Clean Structured Table */}
        <div className="hidden md:block rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/40 border-b border-border/80 text-muted-foreground font-bold text-xs uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4 w-[60px]">#</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4 w-[340px]">Mark Status</th>
                  <th className="py-3.5 px-4">Notes / Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {sortedStudents.map((student, index) => (
                  <tr key={student.studentId} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3 px-4 text-xs font-bold text-muted-foreground">{index + 1}</td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-foreground text-sm">{student.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{student.admissionNo || student.studentId}</p>
                    </td>
                    <td className="py-3 px-4">
                      <Controller
                        control={control}
                        name={`records.${student.studentId}.status`}
                        render={({ field }) => {
                          const currentStatus = field.value || "PRESENT";
                          return (
                            <div className="inline-flex gap-1.5 p-1 bg-muted/40 rounded-xl border border-border/70">
                              <button
                                type="button"
                                disabled={disabled || isSubmitting}
                                onClick={() => field.onChange("PRESENT")}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                                  currentStatus === "PRESENT"
                                    ? "bg-[#ABC270] text-[#473C33] shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                <CheckIcon className="w-3.5 h-3.5" /> Present
                              </button>
                              <button
                                type="button"
                                disabled={disabled || isSubmitting}
                                onClick={() => field.onChange("ABSENT")}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                                  currentStatus === "ABSENT"
                                    ? "bg-red-600 text-white shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                <XIcon className="w-3.5 h-3.5" /> Absent
                              </button>
                              <button
                                type="button"
                                disabled={disabled || isSubmitting}
                                onClick={() => field.onChange("LEAVE")}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition-all ${
                                  currentStatus === "LEAVE"
                                    ? "bg-[#FEC868] text-[#473C33] shadow-2xs"
                                    : "text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                <UserMinusIcon className="w-3.5 h-3.5" /> Leave
                              </button>
                            </div>
                          );
                        }}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <Controller
                        control={control}
                        name={`records.${student.studentId}.remarks`}
                        render={({ field }) => (
                          <Input
                            {...field}
                            placeholder="Optional remark..."
                            disabled={disabled || isSubmitting}
                            className="h-9 text-xs rounded-xl"
                          />
                        )}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {sortedStudents.length === 0 && (
          <div className="py-12 text-center text-sm text-muted-foreground border-2 border-dashed border-border rounded-2xl bg-card p-6">
            <UserCheck className="w-10 h-10 mx-auto text-muted-foreground mb-2 opacity-50" />
            <p className="font-semibold text-foreground">No students in this class</p>
          </div>
        )}
      </div>

      {/* Sticky Bottom Actions Bar */}
      {!disabled && (
        <div className="sticky bottom-4 z-20 bg-card/95 backdrop-blur-md p-4 rounded-2xl border border-border shadow-lg flex flex-col-reverse sm:flex-row justify-between items-center gap-3">
          <p className="text-xs text-muted-foreground font-medium hidden sm:block">
            Make sure all students are checked before submitting.
          </p>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => handleAction('DRAFT')}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial rounded-xl min-h-[44px] font-semibold border-border hover:bg-muted"
            >
              {isSubmitting && activeAction === 'DRAFT' ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="w-4 h-4 mr-2" />
                  Save Draft
                </>
              )}
            </Button>
            <Button 
              type="button" 
              onClick={() => handleAction('SUBMIT')}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial rounded-xl min-h-[44px] font-bold bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] shadow-xs"
            >
              {isSubmitting && activeAction === 'SUBMIT' ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <SendIcon className="w-4 h-4 mr-2" />
                  Submit Attendance
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
