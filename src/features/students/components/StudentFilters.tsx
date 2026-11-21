"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Search, RotateCcw } from "lucide-react";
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

  const handleSearch = () => {
    onSearch({
      ...(admissionNo && { admissionNo }),
      ...(nameSearch && { nameSearch }),
      ...(classId && classId !== "ALL" && { classId }),
    });
  };

  const handleReset = () => {
    setAdmissionNo("");
    setNameSearch("");
    setClassId("");
    onSearch({});
  };

  const handleClassChange = (val: string) => {
    setClassId(val);
    onSearch({
      ...(admissionNo && { admissionNo }),
      ...(nameSearch && { nameSearch }),
      ...(val && val !== "ALL" && { classId: val }),
    });
  };

  const hasFilters = Boolean(admissionNo || nameSearch || (classId && classId !== "ALL"));

  return (
    <div className="bg-card border rounded-xl p-3.5 sm:p-4 shadow-xs mb-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 items-end">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Name</label>
          <Input 
            placeholder="Search name..." 
            value={nameSearch} 
            onChange={(e) => setNameSearch(e.target.value)} 
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="h-9 rounded-lg text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Admission No</label>
          <Input 
            placeholder="Search admission no..." 
            value={admissionNo} 
            onChange={(e) => setAdmissionNo(e.target.value)} 
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="h-9 rounded-lg text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Class</label>
          <Select value={classId} onValueChange={handleClassChange}>
            <SelectTrigger className="h-9 rounded-lg text-sm">
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Classes</SelectItem>
              {classes.map((cls) => (
                <SelectItem key={cls.id} value={cls.id as string}>
                  {cls.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleSearch} className="h-9 rounded-lg flex-1 gap-1.5 text-xs font-medium">
            <Search className="w-3.5 h-3.5" />
            Search
          </Button>
          {hasFilters && (
            <Button onClick={handleReset} variant="outline" className="h-9 rounded-lg gap-1.5 text-xs font-medium">
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
