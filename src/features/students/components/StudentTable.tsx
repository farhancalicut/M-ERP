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
      <Avatar className="h-8 w-8">
        <AvatarImage src={row.original.photoUrl} alt={row.original.name} />
        <AvatarFallback className="text-xs bg-primary/10 text-primary">
          {row.original.name.substring(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>
    ),
  },
  {
    accessorKey: "admissionNo",
    header: "Adm No",
    cell: ({ row }) => <span className="font-mono text-xs">{row.original.admissionNo || "—"}</span>
  },
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>
  },
  {
    accessorKey: "classId",
    header: "Class",
    cell: ({ row }) => {
      const id = row.original.classId;
      return <Badge variant="outline" className="font-normal rounded-lg">{classMap[id] || id}</Badge>;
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
          variant={isActive ? 'default' : 'secondary'}
          className={isActive ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' : ''}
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
          <Button variant="outline" size="sm" asChild className="h-8 text-xs rounded-lg hidden sm:inline-flex">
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
    <DataTable 
      columns={columns} 
      data={data}
      exportFilename="Students_Report"
      exportData={exportData}
    />
  );
}
