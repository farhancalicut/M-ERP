"use client";

import { useEffect, useState } from "react";
import { studyMaterialService } from "@/features/academic/services/studyMaterialService";
import { studentService } from "@/features/students/services/studentService";
import { classService } from "@/features/academic/services/classService";
import { questionPaperService } from "@/features/super-admin/services/questionPaperService";
import { ParentStudentSwitcher } from "@/components/shared/ParentStudentSwitcher";
import { DataTable } from "@/components/table/DataTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Eye, Download, Sparkles, Loader2, BookOpen, FileText, Calendar, GraduationCap } from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Student, StudyMaterial, PlatformQuestionPaper } from "@/types/schema";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export default function ParentStudyMaterialPage() {
  const { userData, currentAcademicYear, madrassa } = useAuth();
  
  // States for Students & Class Materials
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>("");
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [loading, setLoading] = useState(true);

  // States for Question Papers
  const [questionPapers, setQuestionPapers] = useState<PlatformQuestionPaper[]>([]);
  const [qpLoading, setQpLoading] = useState(true);

  // 1. Fetch Students
  useEffect(() => {
    if (userData?.madrassaId && userData?.role === "PARENT") {
      const parentIdentifier = (userData as any).domainId || (userData as any).uid || userData.id;
      studentService.getStudentsByParent(userData.madrassaId, parentIdentifier).then(myStudents => {
        setStudents(myStudents as Student[]);
        if (myStudents.length > 0) {
          setSelectedStudentId(myStudents[0]?.studentId || "");
        } else {
          setLoading(false);
        }
      });
    } else if (userData) {
      setLoading(false);
    }
  }, [userData]);

  // 2. Fetch Study Materials for active student
  useEffect(() => {
    if (selectedStudentId && userData?.madrassaId && currentAcademicYear?.id) {
      setLoading(true);
      const student = students.find(s => s.id === selectedStudentId);
      if (student) {
        studyMaterialService.getMaterials(
          userData.madrassaId, 
          currentAcademicYear.id,
          { classId: student.classId, status: "ACTIVE" }
        ).then(res => {
          setMaterials(res.materials as unknown as StudyMaterial[]);
          setLoading(false);
        }).catch(err => {
          console.error(err);
          setLoading(false);
        });
      }
    }
  }, [selectedStudentId, students, userData, currentAcademicYear]);

  // 3. Fetch Question Papers globally by Madrassa's board AND student's global class
  useEffect(() => {
    if (madrassa?.board && selectedStudentId && userData?.madrassaId) {
      setQpLoading(true);
      const student = students.find(s => s.id === selectedStudentId);
      
      if (student) {
        // Fetch the student's local class to determine the global class ID
        classService.getClass(student.classId)
          .then(localClass => {
            if (localClass?.globalClassId) {
              return questionPaperService.getQuestionPapers(madrassa.board, localClass.globalClassId);
            }
            return []; // No global class mapping found for the student
          })
          .then(papers => {
            setQuestionPapers(papers as PlatformQuestionPaper[]);
            setQpLoading(false);
          })
          .catch(err => {
            console.error(err);
            setQpLoading(false);
          });
      }
    } else {
      setQpLoading(false);
    }
  }, [madrassa, selectedStudentId, students, userData]);

  const columns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => <div className="font-medium">{row.original.title}</div>
    },
    {
      header: "Files",
      accessorKey: "files",
      cell: ({ row }: any) => row.original.attachments?.length || (row.original as any).files?.length || 0
    },
    {
      header: "Action",
      id: "actions",
      cell: ({ row }: any) => (
        <Button variant="outline" size="sm" asChild>
          <Link href={`/parent/study-materials/` + row.original.id}>
            <Eye className="mr-2 h-4 w-4" /> View & Download
          </Link>
        </Button>
      )
    }
  ];

  const handleDownload = async (paper: PlatformQuestionPaper) => {
    const fileUrl = paper.fileUrl;
    if (!fileUrl) {
      toast.error("No file URL available for this question paper.");
      return;
    }

    if (fileUrl.includes("console.firebase.google.com")) {
      toast.error(
        "Invalid document link: A Firebase Console URL was saved instead of a PDF file. Please update this question paper with an actual PDF file in Super Admin → Question Papers."
      );
      return;
    }

    const title = paper.title || `${paper.subject || "paper"}_${paper.year || ""}`;
    const sanitizedTitle = title.replace(/[^a-zA-Z0-9_\- ]/g, "").trim() || "question_paper";

    try {
      const res = await fetch(fileUrl);
      if (!res.ok) throw new Error("Fetch failed");
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${sanitizedTitle}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(blobUrl);
      toast.success("Download started");
    } catch {
      // Fallback: open directly in a new tab
      window.open(fileUrl, "_blank", "noopener,noreferrer");
    }
  };

  const qpColumns = [
    {
      header: "Title",
      accessorKey: "title",
      cell: ({ row }: any) => <div className="font-medium">{row.original.title}</div>
    },
    {
      header: "Class Level",
      accessorKey: "classLevel",
    },
    {
      header: "Subject",
      accessorKey: "subject",
    },
    {
      header: "Year",
      accessorKey: "year",
    },
    {
      header: "Action",
      id: "actions",
      cell: ({ row }: any) => {
        const paper = row.original;
        return (
          <Button
            variant="outline"
            size="sm"
            disabled={!paper.fileUrl}
            onClick={() => handleDownload(paper)}
            className="cursor-pointer"
          >
            <Download className="mr-2 h-4 w-4" /> Download PDF
          </Button>
        );
      }
    }
  ];

  // Search states for client filter
  const [materialSearch, setMaterialSearch] = useState("");
  const [qpSearch, setQpSearch] = useState("");

  const filteredMaterials = materials.filter(m => 
    m.title?.toLowerCase().includes(materialSearch.toLowerCase()) || 
    (m as any).subject?.toLowerCase().includes(materialSearch.toLowerCase())
  );

  const filteredQp = questionPapers.filter(q => 
    q.title?.toLowerCase().includes(qpSearch.toLowerCase()) || 
    q.subject?.toLowerCase().includes(qpSearch.toLowerCase()) ||
    q.classLevel?.toLowerCase().includes(qpSearch.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Sparkles className="h-6 w-6 text-[#ABC270]" />
            Learning Resources
          </h1>
          <p className="text-muted-foreground text-sm mt-1 font-medium">
            Study materials and board examination papers for your child.
          </p>
        </div>
        <ParentStudentSwitcher 
          students={students} 
          selectedStudentId={selectedStudentId} 
          onStudentChange={setSelectedStudentId} 
          disabled={loading}
        />
      </div>

      <Tabs defaultValue="materials" className="w-full">
        <TabsList className="mb-4 bg-muted/60 p-1 rounded-2xl border border-border w-full sm:w-auto h-auto inline-flex gap-1">
          <TabsTrigger 
            value="materials" 
            className="rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all flex-1 sm:flex-none"
          >
            <BookOpen className="w-4 h-4 mr-2" />
            Class Materials ({materials.length})
          </TabsTrigger>
          <TabsTrigger 
            value="question-papers" 
            className="rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:font-bold data-[state=active]:shadow-xs transition-all flex-1 sm:flex-none"
          >
            <FileText className="w-4 h-4 mr-2" />
            Board Papers ({questionPapers.length})
          </TabsTrigger>
        </TabsList>

        {/* STUDY MATERIALS TAB */}
        <TabsContent value="materials" className="space-y-4">
          {materials.length > 0 && (
            <div className="max-w-md">
              <Input
                placeholder="Search materials by title or subject..."
                value={materialSearch}
                onChange={e => setMaterialSearch(e.target.value)}
                className="h-11 rounded-xl border-border bg-card text-sm"
              />
            </div>
          )}

          {students.length === 0 && !loading ? (
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardContent className="p-10 text-center text-muted-foreground">
                <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-30 text-[#ABC270]" />
                <p className="font-semibold text-sm">No active student profile selected.</p>
              </CardContent>
            </Card>
          ) : loading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
              <p className="text-sm font-medium">Loading study materials...</p>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardContent className="p-10 text-center text-muted-foreground">
                <BookOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-semibold text-base text-foreground">No study materials found</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {materialSearch ? "Try searching with a different term." : "Your teachers have not uploaded any active study materials yet."}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredMaterials.map((item: any) => {
                const fileCount = item.attachments?.length || item.files?.length || 0;
                return (
                  <Card key={item.id} className="rounded-2xl border-border bg-card shadow-xs hover:border-[#ABC270]/60 transition-all overflow-hidden flex flex-col justify-between">
                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#ABC270]/20 flex items-center justify-center text-[#473C33] dark:text-[#ABC270] shrink-0">
                            <BookOpen className="w-5 h-5 text-[#ABC270]" />
                          </div>
                          <div>
                            <h3 className="font-bold text-base text-foreground leading-snug line-clamp-2">{item.title}</h3>
                            {item.subject && (
                              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mt-0.5">{item.subject}</p>
                            )}
                          </div>
                        </div>
                        <Badge className="bg-muted text-muted-foreground border-0 text-xs shrink-0 font-medium">
                          {fileCount} {fileCount === 1 ? "file" : "files"}
                        </Badge>
                      </div>

                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 font-medium">{item.description}</p>
                      )}

                      <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                        <span className="text-[11px] text-muted-foreground font-medium">Class material</span>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          asChild 
                          className="rounded-xl border-border h-9 px-4 text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33] dark:hover:text-[#ABC270]"
                        >
                          <Link href={`/parent/study-materials/${item.id}`}>
                            <Eye className="mr-1.5 h-3.5 w-3.5" /> View & Download
                          </Link>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* QUESTION PAPERS TAB */}
        <TabsContent value="question-papers" className="space-y-4">
          {questionPapers.length > 0 && (
            <div className="max-w-md">
              <Input
                placeholder="Search board papers by subject or title..."
                value={qpSearch}
                onChange={e => setQpSearch(e.target.value)}
                className="h-11 rounded-xl border-border bg-card text-sm"
              />
            </div>
          )}

          {!madrassa?.board ? (
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardContent className="p-10 text-center text-muted-foreground">
                <p className="text-sm font-medium">No educational board is configured for this madrassa.</p>
              </CardContent>
            </Card>
          ) : qpLoading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" />
              <p className="text-sm font-medium">Loading question papers...</p>
            </div>
          ) : filteredQp.length === 0 ? (
            <Card className="rounded-2xl border-border bg-card shadow-xs">
              <CardContent className="p-10 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-30 text-[#FEC868]" />
                <p className="font-semibold text-base text-foreground">No question papers found</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {qpSearch ? "No matches for your search." : `No previous board examination papers uploaded yet for ${madrassa.board}.`}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredQp.map((paper: PlatformQuestionPaper) => (
                <Card key={paper.id} className="rounded-2xl border-border bg-card shadow-xs hover:border-[#ABC270]/60 transition-all overflow-hidden">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#FDA769]/20 flex items-center justify-center text-[#FDA769] shrink-0">
                          <FileText className="w-5 h-5 text-[#FDA769]" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-foreground leading-snug">{paper.title}</h3>
                          <div className="flex items-center gap-2 flex-wrap mt-1">
                            {paper.subject && (
                              <Badge className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border-0 text-[11px] font-semibold">
                                {paper.subject}
                              </Badge>
                            )}
                            {paper.classLevel && (
                              <Badge variant="outline" className="border-border text-[11px] font-medium text-muted-foreground">
                                {paper.classLevel}
                              </Badge>
                            )}
                            {paper.year && (
                              <Badge variant="outline" className="border-border text-[11px] font-medium text-muted-foreground">
                                Year {paper.year}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground font-medium">Board Exam Paper</span>
                      <Button
                        size="sm"
                        disabled={!paper.fileUrl}
                        onClick={() => handleDownload(paper)}
                        className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold h-9 px-4 text-xs shadow-xs cursor-pointer"
                      >
                        <Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
