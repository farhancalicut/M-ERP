"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, FileText, Search, ExternalLink } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PlatformQuestionPaper, PlatformBoard } from "@/types/schema";
import { questionPaperService } from "@/features/super-admin/services/questionPaperService";
import { settingsService } from "@/features/super-admin/services/settingsService";
import { STANDARD_CLASSES } from "@/constants/academic";
import { FileUpload, AttachmentData } from "@/components/shared/FileUpload";

const formSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  boardId: z.string().min(1, "Please select a board"),
  globalClassId: z.string().min(1, "Please select a class"),
  subject: z.string().min(2, "Subject is required"),
  year: z.string().min(4, "Valid year is required (e.g., 2024)"),
  fileUrl: z.string().url("Must be a valid URL").refine(
    (url) => !url.includes("console.firebase.google.com"),
    "Cannot use a Firebase Console URL. Please upload a PDF file or provide a direct document link."
  ),
});

type FormValues = z.infer<typeof formSchema>;

export default function QuestionPapersPage() {
  const [papers, setPapers] = useState<PlatformQuestionPaper[]>([]);
  const [boards, setBoards] = useState<PlatformBoard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBoardFilter, setSelectedBoardFilter] = useState("all");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      boardId: "",
      globalClassId: "",
      subject: "",
      year: new Date().getFullYear().toString(),
      fileUrl: "",
    },
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [fetchedPapers, fetchedBoards] = await Promise.all([
        questionPaperService.getQuestionPapers(),
        settingsService.getBoards()
      ]);
      setPapers(fetchedPapers);
      setBoards(fetchedBoards);
    } catch (error) {
      toast.error("Failed to fetch data");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenDialog = (paper?: PlatformQuestionPaper) => {
    if (paper) {
      setEditingId(paper.id || null);
      form.reset({
        title: paper.title,
        boardId: paper.boardId,
        globalClassId: paper.globalClassId || "",
        subject: paper.subject,
        year: paper.year,
        fileUrl: paper.fileUrl,
      });
    } else {
      setEditingId(null);
      form.reset({
        title: "",
        boardId: "",
        globalClassId: "",
        subject: "",
        year: new Date().getFullYear().toString(),
        fileUrl: "",
      });
    }
    setIsDialogOpen(true);
  };

  const onSubmit = async (data: FormValues) => {
    setIsSaving(true);
    try {
      const selectedClass = STANDARD_CLASSES.find(c => c.id === data.globalClassId);
      
      const payload = {
        ...data,
        classLevel: selectedClass ? selectedClass.name : data.globalClassId
      };
      
      await questionPaperService.saveQuestionPaper(payload as any, editingId || undefined);
      toast.success(editingId ? "Question paper updated successfully" : "Question paper added successfully");
      setIsDialogOpen(false);
      fetchData();
    } catch (error) {
      toast.error("Failed to add question paper");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this question paper?")) return;
    try {
      await questionPaperService.deleteQuestionPaper(id);
      toast.success("Deleted successfully");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete question paper");
    }
  };

  const getBoardName = (boardId: string) => {
    const board = boards.find(b => b.code === boardId);
    return board ? board.name : boardId;
  };

  const filteredPapers = papers.filter(paper => {
    const matchesSearch = paper.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      paper.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (paper.classLevel && paper.classLevel.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesBoard = selectedBoardFilter === "all" || paper.boardId === selectedBoardFilter;
    return matchesSearch && matchesBoard;
  });

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">Question Papers</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Manage global question papers for all educational boards.
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()} className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs self-start sm:self-auto">
          <Plus className="w-4 h-4 mr-2" />
          Add Question Paper
        </Button>
      </div>

      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row gap-3 items-center bg-muted/20">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, subject, or class..."
              className="pl-9 w-full h-10 rounded-xl border-[#E3DED4] dark:border-border/60 text-sm focus-visible:ring-[#ABC270]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <Select value={selectedBoardFilter} onValueChange={setSelectedBoardFilter}>
            <SelectTrigger className="w-full sm:w-[220px] h-10 rounded-xl border-[#E3DED4] dark:border-border/60 text-sm">
              <SelectValue placeholder="Filter by Board" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Boards</SelectItem>
              {boards.map(b => (
                <SelectItem key={b.id} value={b.code}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="p-5 sm:p-6">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-3 border-[#ABC270] border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredPapers.length === 0 ? (
            <div className="text-center py-16 border-2 border-dashed border-[#E3DED4] dark:border-border/60 rounded-2xl p-6">
              <FileText className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
              <h3 className="text-base font-bold text-[#473C33] dark:text-[#F5F3EF]">No question papers found</h3>
              <p className="text-muted-foreground text-xs mb-4 mt-1">Upload your first question paper to make it available for madrassas.</p>
              <Button onClick={() => handleOpenDialog()} variant="outline" className="rounded-xl border-[#E3DED4] font-semibold text-xs">
                Upload Paper
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPapers.map(paper => (
                <div key={paper.id} className="border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 relative flex flex-col group hover:shadow-xs transition-shadow bg-card">
                  <div className="absolute top-4 right-4 flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:bg-[#ABC270]/15 hover:text-[#473C33]" onClick={() => handleOpenDialog(paper)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30" onClick={() => paper.id && handleDelete(paper.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  <div className="mb-4 pr-16 sm:pr-0">
                    <span className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-block mb-2.5 border border-[#ABC270]/30">
                      {getBoardName(paper.boardId)}
                    </span>
                    <h3 className="text-base font-bold text-[#473C33] dark:text-[#F5F3EF] line-clamp-2" title={paper.title}>{paper.title}</h3>
                    <p className="text-xs text-muted-foreground mt-1 font-medium">{paper.subject} • {paper.classLevel || paper.globalClassId} • {paper.year}</p>
                  </div>

                  <div className="mt-auto pt-4 border-t border-border/40">
                    <Button variant="outline" className="w-full h-9 rounded-xl text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33] border-[#E3DED4] dark:border-border/60" asChild>
                      <a href={paper.fileUrl} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="w-3.5 h-3.5 mr-2" />
                        View Document
                      </a>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Question Paper" : "Add Question Paper"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl><Input placeholder="e.g. Class 5 Fiqh Half Yearly 2024" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="boardId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Board</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select board" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {boards.length === 0 ? (
                            <SelectItem value="none" disabled>No boards available</SelectItem>
                          ) : (
                            boards.map(b => (
                              <SelectItem key={b.id} value={b.code}>{b.name}</SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Year</FormLabel>
                      <FormControl><Input placeholder="e.g. 2024" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="globalClassId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Class Level</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select class" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {STANDARD_CLASSES.map(c => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject</FormLabel>
                      <FormControl><Input placeholder="e.g. Fiqh" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-3">
                <FormLabel>Document File / PDF</FormLabel>
                <div className="flex items-center gap-3">
                  <FileUpload
                    label="Upload PDF Paper"
                    accept="application/pdf,image/*"
                    maxSizeMB={15}
                    onUpload={(att: AttachmentData) => {
                      form.setValue("fileUrl", att.fileUrl, { shouldValidate: true });
                      toast.success(`Uploaded: ${att.fileName}`);
                    }}
                  />
                  <span className="text-xs text-muted-foreground">or provide a document URL below</span>
                </div>

                <FormField
                  control={form.control}
                  name="fileUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          placeholder="https://... (or upload file above)"
                          {...field}
                        />
                      </FormControl>
                      {field.value && (
                        <div className="flex items-center justify-between text-xs pt-1">
                          <span className="text-muted-foreground truncate max-w-[320px]">
                            Current link: {field.value}
                          </span>
                          <a
                            href={field.value}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline font-medium shrink-0 ml-2"
                          >
                            Test Link
                          </a>
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Question Paper"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
