"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState, useRef, useEffect } from "react";
import { Search, RotateCcw, SlidersHorizontal, ChevronDown, ChevronUp } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Class } from "@/types/schema";

interface StudentFiltersProps {
  onSearch: (filters: Record<string, string>) => void;
  classes?: Class[];
}

export function StudentFilters({ onSearch, classes = [] }: StudentFiltersProps) {
  const [admissionNo, setAdmissionNo] = useState("");
  const [nameSearch, setNameSearch] = useState("");
  const [classId, setClassId] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const nameDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    };
  }, []);

  const handleSearch = () => {
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    const trimmedAdm = admissionNo.trim();
    const trimmedName = nameSearch.trim();
    onSearch({
      ...(trimmedAdm && { admissionNo: trimmedAdm }),
      ...(trimmedName && { nameSearch: trimmedName }),
      ...(classId && classId !== "ALL" && { classId }),
    });
  };

  const handleReset = () => {
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    setAdmissionNo("");
    setNameSearch("");
    setClassId("");
    onSearch({});
  };

  const handleClassChange = (val: string) => {
    if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
    setClassId(val);
    const trimmedAdm = admissionNo.trim();
    const trimmedName = nameSearch.trim();
    onSearch({
      ...(trimmedAdm && { admissionNo: trimmedAdm }),
      ...(trimmedName && { nameSearch: trimmedName }),
      ...(val && val !== "ALL" && { classId: val }),
    });
  };

  const hasFilters = Boolean(admissionNo || nameSearch || (classId && classId !== "ALL"));

  return (
    <div className="bg-card border border-border rounded-2xl p-3 sm:p-5 shadow-xs mb-4 sm:mb-5 space-y-2.5 sm:space-y-3">
      {/* Primary quick search row */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search by student name or admission no..." 
            value={nameSearch} 
            onChange={(e) => {
              const nextVal = e.target.value;
              setNameSearch(nextVal);
              if (nameDebounceRef.current) clearTimeout(nameDebounceRef.current);
              nameDebounceRef.current = setTimeout(() => {
                const trimmedAdm = admissionNo.trim();
                const trimmedName = nextVal.trim();
                onSearch({
                  ...(trimmedAdm && { admissionNo: trimmedAdm }),
                  ...(trimmedName && { nameSearch: trimmedName }),
                  ...(classId && classId !== "ALL" && { classId }),
                });
              }, 350);
            }} 
            className="h-9 sm:h-10 pl-10 rounded-xl border-border bg-card text-sm"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1 sm:w-48 sm:flex-none">
            <Select value={classId} onValueChange={handleClassChange}>
              <SelectTrigger className="h-9 sm:h-10 rounded-xl border-border bg-card text-xs sm:text-sm font-medium">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent className="rounded-xl border-border bg-card">
                <SelectItem value="ALL">All Classes</SelectItem>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id as string}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button 
            type="button" 
            variant="outline" 
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)} 
            className="h-9 sm:h-10 px-3 rounded-xl border-border text-xs font-semibold flex items-center gap-1.5 hover:bg-muted shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
            <span>More</span>
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </Button>

          {hasFilters && (
            <Button onClick={handleReset} variant="ghost" size="sm" className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground shrink-0">
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Advanced collapsible search (Admission number etc) */}
      {showAdvanced && (
        <div className="pt-3 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Admission Number</label>
            <Input 
              placeholder="e.g. STU20260033" 
              value={admissionNo} 
              onChange={(e) => setAdmissionNo(e.target.value)} 
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="h-10 rounded-xl border-border bg-card text-sm"
            />
          </div>
          <Button 
            onClick={handleSearch} 
            className="h-10 rounded-xl gap-1.5 text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] shadow-xs cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" /> Apply Filters
          </Button>
        </div>
      )}
    </div>
  );
}
