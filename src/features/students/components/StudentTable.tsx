"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ColumnDef } from "@tanstack/react-table";
import { Student } from "../types";
import { Class } from "@/types/schema";
import { DataTable } from "@/components/table/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Edit, Eye, Trash } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export const getStudentColumns = (classMap: Record<string, string> = {}, onDelete?: (id: string) => void): ColumnDef<Student>[] => [
  {
    accessorKey: "photoUrl",
    header: "Photo",
    cell: ({ row }) => (
      <Avatar className="h-9 w-9 border border-border">
        <AvatarImage src={row.original.photoUrl} alt={row.original.name} />
        <AvatarFallback className="text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
          {row.original.name.substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
    ),
  },
  {
    accessorKey: "admissionNo",
    header: "Adm No",
    cell: ({ row }) => <span className="font-mono text-xs font-semibold text-muted-foreground">{row.original.admissionNo || "—"}</span>
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => <span className="font-bold text-foreground text-sm">{row.original.name}</span>
  },
  {
    accessorKey: "classId",
    header: "Class",
    cell: ({ row }) => {
      const id = row.original.classId;
      return <Badge variant="outline" className="font-medium text-xs rounded-xl border-border">{classMap[id] || id}</Badge>;
    }
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;
      const isActive = status === 'ACTIVE';
      return (
        <Badge 
          className={`text-xs font-semibold border-0 ${
            isActive 
              ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' 
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {status}
        </Badge>
      );
    }
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const student = row.original;
      return (
        <div className="flex items-center gap-1.5 justify-end">
          <Button variant="outline" size="sm" asChild className="h-8 px-3 text-xs font-semibold rounded-xl border-border hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270] hidden sm:inline-flex">
            <Link href={`/students/${student.studentId}`}>
              <Eye className="w-3.5 h-3.5 mr-1" /> View
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-36">
              <DropdownMenuItem asChild className="sm:hidden">
                <Link href={`/students/${student.studentId}`}>
                  <Eye className="mr-2 h-4 w-4" /> View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/students/${student.studentId}/edit`}>
                  <Edit className="mr-2 h-4 w-4" /> Edit
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem 
                className="text-destructive focus:text-destructive cursor-pointer"
                onClick={() => onDelete && onDelete(student.studentId)}
              >
                <Trash className="mr-2 h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    }
  }
];

export function StudentTable({ data, classes = [], onDelete }: { data: Student[], classes?: Class[], onDelete?: (id: string) => void }) {
  const classMap = useMemo(() => {
    return classes.reduce((acc, c) => ({ ...acc, [c.id!]: c.name }), {} as Record<string, string>);
  }, [classes]);
  
  const columns = useMemo(() => getStudentColumns(classMap, onDelete), [classMap, onDelete]);

  const exportData = useMemo(() => {
    return data.map(s => ({
      'Register Number': s.admissionNo || '',
      'Name': s.name || '',
      'Gender': s.gender || '',
      'Date of Birth': s.dob || '',
      'Class': s.classId ? (classMap[s.classId] || s.classId) : '',
      'Status': s.status || 'ACTIVE'
    }));
  }, [data, classMap]);

  return (
    <div>
      {/* Mobile Student Cards (visible on smaller screens) */}
      <div className="grid grid-cols-1 gap-3 sm:hidden mb-4">
        {data.length === 0 ? (
          <div className="py-12 px-4 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
            <p className="font-bold text-base text-foreground">No students found</p>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria.</p>
          </div>
        ) : (
          data.map((student) => {
            const isActive = student.status === "ACTIVE";
            return (
              <div key={student.studentId} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-11 w-11 border border-border">
                      <AvatarImage src={student.photoUrl} alt={student.name} />
                      <AvatarFallback className="text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
                        {student.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h4 className="font-bold text-base text-foreground leading-snug">{student.name}</h4>
                      <p className="font-mono text-xs text-muted-foreground mt-0.5">{student.admissionNo || "—"}</p>
                    </div>
                  </div>
                  <Badge 
                    className={`text-[11px] font-semibold border-0 ${
                      isActive 
                        ? 'bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]' 
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {student.status || "ACTIVE"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground font-medium">Class:</span>
                    <Badge variant="outline" className="text-xs font-semibold rounded-lg border-border">
                      {student.classId ? (classMap[student.classId] || student.classId) : "Unassigned"}
                    </Badge>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" asChild className="h-9 px-3 text-xs font-bold rounded-xl border-border hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]">
                      <Link href={`/students/${student.studentId}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" /> View Profile
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" asChild className="h-9 w-9 p-0 rounded-xl hover:bg-muted">
                      <Link href={`/students/${student.studentId}/edit`}>
                        <Edit className="w-4 h-4 text-muted-foreground" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop DataTable (hidden on mobile) */}
      <div className="hidden sm:block">
        <DataTable 
          columns={columns} 
          data={data}
          exportFilename="Students_Report"
          exportData={exportData}
        />
      </div>
    </div>
  );
}
