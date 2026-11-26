"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { User } from "lucide-react";

interface ParentStudentSwitcherProps {
  students: any[];
  selectedStudentId: string | null;
  onStudentChange: (studentId: string) => void;
  disabled?: boolean;
}

export function ParentStudentSwitcher({ students, selectedStudentId, onStudentChange, disabled }: ParentStudentSwitcherProps) {
  if (students.length === 0) return null;

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex items-center text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
        <User className="w-4 h-4 mr-1.5 text-[#ABC270]" /> Student:
      </div>
      <Select 
        value={selectedStudentId || ""} 
        onValueChange={onStudentChange}
        disabled={disabled || false}
      >
        <SelectTrigger className="w-[190px] sm:w-[220px] h-10 rounded-xl border-border bg-card font-medium text-sm focus:ring-[#ABC270]">
          <SelectValue placeholder="Select student" />
        </SelectTrigger>
        <SelectContent className="rounded-xl border-border bg-card">
          {students.map(s => {
            const id = s.id || s.studentId;
            return (
              <SelectItem key={id} value={id} className="cursor-pointer font-medium text-sm rounded-lg py-2">
                {s.name} ({s.className || s.classId})
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
