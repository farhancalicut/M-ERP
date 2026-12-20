"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { homeworkFormSchema, HomeworkFormValues } from "../schemas/academicSchemas";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Check } from "lucide-react";
import { format } from "date-fns";
import { FileUpload, AttachmentData } from "@/components/shared/FileUpload";
import { FilePreview } from "@/components/shared/FilePreview";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";

interface HomeworkFormProps {
  initialData?: any; // To allow edits
  onSubmit: (data: HomeworkFormValues, targetClassIds?: string[]) => Promise<void>;
  isLoading: boolean;
  classes: any[];
  subjects: any[];
}

export function HomeworkForm({ initialData, onSubmit, isLoading, classes, subjects }: HomeworkFormProps) {
  const form = useForm<any>({
    resolver: zodResolver(homeworkFormSchema),
    defaultValues: {
      classId: initialData?.classId || "",
      subjectId: initialData?.subjectId || "",
      title: initialData?.title || "",
      description: initialData?.description || "",
      attachments: initialData?.attachments || [],
      assignedDate: initialData?.assignedDate ? initialData.assignedDate.toDate() : new Date(),
      dueDate: initialData?.dueDate ? initialData.dueDate.toDate() : new Date(Date.now() + 86400000), // tomorrow
      allowSubmission: initialData?.allowSubmission ?? true,
    },
  });

  const attachments: AttachmentData[] = form.watch("attachments") || [];

  const handleUpload = (attachment: AttachmentData) => {
    if (attachments.length >= 5) {
      form.setError("attachments", { message: "Maximum 5 attachments allowed" });
      return;
    }
    form.clearErrors("attachments");
    form.setValue("attachments", [...attachments, attachment], {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleRemoveAttachment = (indexToRemove: number) => {
    const next = attachments.filter((_, idx) => idx !== indexToRemove);
    form.setValue("attachments", next, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const [extraClassIds, setExtraClassIds] = useState<string[]>([]);
  const watchClassId = form.watch("classId");
  const targetClassIds = initialData
    ? [watchClassId].filter(Boolean)
    : Array.from(new Set([watchClassId, ...extraClassIds].filter(Boolean)));

  // Filter subjects applicable to any selected class (or primary class)
  const availableSubjects = subjects.filter(
    (s) =>
      !s.classIds ||
      targetClassIds.some((cid) => s.classIds.includes(cid))
  );

  const formatInputDate = (val: unknown): string => {
    if (!val) return "";
    const d = val instanceof Date ? val : new Date(val as string);
    return isNaN(d.getTime()) ? "" : format(d, "yyyy-MM-dd");
  };

  const handleFormSubmit = async (data: HomeworkFormValues) => {
    if (data.assignedDate && data.dueDate && data.dueDate.getTime() < data.assignedDate.getTime() - 86400000) {
      form.setError("dueDate", { message: "Due date cannot be earlier than assigned date" });
      return;
    }
    await onSubmit(data, initialData ? [data.classId] : targetClassIds);
  };

  const toggleExtraClass = (cid: string) => {
    if (cid === watchClassId) return;
    setExtraClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control as any}
            name="classId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Class</FormLabel>
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    setExtraClassIds((prev) => prev.filter((id) => id !== val));
                    const currentSubId = form.getValues("subjectId");
                    if (currentSubId) {
                      const stillValid = subjects.some(
                        (s) => s.id === currentSubId && (!s.classIds || s.classIds.includes(val))
                      );
                      if (!stillValid) form.setValue("subjectId", "");
                    }
                  }}
                  disabled={isLoading || classes.length === 0}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={classes.length === 0 ? "No assigned classes available" : "Select class"} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {classes.length === 0 && (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    No assigned classes found. Teachers can only create homework for their assigned classes.
                  </p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control as any}
            name="subjectId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Subject</FormLabel>
                <Select value={field.value} onValueChange={field.onChange} disabled={isLoading || !watchClassId}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select subject" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {availableSubjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {!initialData && classes.length > 1 && watchClassId && (
          <div className="rounded-xl border bg-muted/20 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-foreground">
              Also assign to other classes (optional)
            </div>
            <p className="text-xs text-muted-foreground">
              Select additional divisions/classes to publish this same homework to multiple classes at once.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {classes
                .filter((c) => c.id !== watchClassId)
                .map((c) => {
                  const selected = extraClassIds.includes(c.id);
                  return (
                    <Badge
                      key={c.id}
                      variant={selected ? "default" : "outline"}
                      onClick={() => !isLoading && toggleExtraClass(c.id)}
                      className="cursor-pointer py-1 px-3 rounded-lg text-xs gap-1"
                    >
                      {selected && <Check className="h-3 w-3" />}
                      {c.name}
                    </Badge>
                  );
                })}
            </div>
          </div>
        )}

        <FormField
          control={form.control as any}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Title</FormLabel>
              <FormControl>
                <Input placeholder="E.g., Chapter 1 Exercises" {...field} disabled={isLoading} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control as any}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea placeholder="Homework instructions..." className="min-h-[120px]" {...field} disabled={isLoading} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control as any}
            name="assignedDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Assigned Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    value={formatInputDate(field.value)}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const parsed = new Date(`${e.target.value}T00:00:00`);
                      if (!isNaN(parsed.getTime())) field.onChange(parsed);
                    }}
                    disabled={isLoading}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control as any}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Due Date</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    value={formatInputDate(field.value)}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const parsed = new Date(`${e.target.value}T00:00:00`);
                      if (!isNaN(parsed.getTime())) field.onChange(parsed);
                    }}
                    disabled={isLoading}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control as any}
          name="allowSubmission"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isLoading}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>
                  Allow Parent/Student Submissions
                </FormLabel>
                <p className="text-sm text-muted-foreground">
                  If disabled, parents will only view the homework but cannot submit attachments.
                </p>
              </div>
            </FormItem>
          )}
        />

        <div className="space-y-4 border rounded-md p-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Attachments (Optional, Max 5)</label>
            <FileUpload onUpload={handleUpload} maxSizeMB={5} label="Upload Attachment" />
          </div>
          {form.formState.errors.attachments && (
            <p className="text-sm text-destructive">{form.formState.errors.attachments.message as string}</p>
          )}
          
          {attachments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-4">
              {attachments.map((att, index) => (
                <FilePreview 
                  key={`${att.fileUrl}-${index}`} 
                  attachment={att} 
                  onRemove={() => handleRemoveAttachment(index)} 
                  showDownload={false} 
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">No attachments uploaded yet.</p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <span>{initialData ? "Update Homework" : "Publish Homework"}</span>
          </Button>
        </div>
      </form>
    </Form>
  );
}
