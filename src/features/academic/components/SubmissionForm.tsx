"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { homeworkSubmissionSchema, HomeworkSubmissionValues } from "../schemas/academicSchemas";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { FileUpload, AttachmentData } from "@/components/shared/FileUpload";
import { FilePreview } from "@/components/shared/FilePreview";

interface SubmissionFormProps {
  initialData?: any; 
  onSubmit: (data: HomeworkSubmissionValues) => Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
}

export function SubmissionForm({ initialData, onSubmit, isLoading, disabled }: SubmissionFormProps) {
  const form = useForm<any>({
    resolver: zodResolver(homeworkSubmissionSchema),
    defaultValues: {
      submissionText: initialData?.submissionText || "",
      attachments: initialData?.attachments || [],
    },
  });

  useEffect(() => {
    form.reset({
      submissionText: initialData?.submissionText || "",
      attachments: Array.isArray(initialData?.attachments) ? initialData.attachments : [],
    });
  }, [initialData, form]);

  const attachments: AttachmentData[] = form.watch("attachments") || [];

  const handleUpload = (attachment: AttachmentData) => {
    if (attachments.length >= 5) {
      form.setError("attachments", { message: "Maximum 5 attachments allowed" });
      return;
    }
    form.clearErrors("attachments");
    form.clearErrors("submissionText"); // clear the top-level refine error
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

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control as any}
          name="submissionText"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Answers / Remarks (Optional if files attached)</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Type your answers here..." 
                  className="min-h-[120px]" 
                  {...field} 
                  disabled={isLoading || disabled} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-4 border rounded-md p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Attachments (Optional, Max 5)</label>
              <p className="text-xs text-muted-foreground mt-1">
                Allowed formats: JPG, PNG, WEBP, GIF images (max 1MB) or PDF (max 5MB).
              </p>
            </div>
            {!disabled && (
              <FileUpload
                onUpload={handleUpload}
                maxSizeMB={5}
                accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf"
                allowedDescription="JPG, PNG, WEBP, GIF images or PDF"
                label="Upload Work"
              />
            )}
          </div>
          {form.formState.errors.attachments && (
            <p className="text-sm text-destructive">{form.formState.errors.attachments.message as string}</p>
          )}
          
          {attachments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-4">
              {attachments.map((att, index) => (
                disabled ? (
                  <FilePreview 
                    key={`${att.fileUrl}-${index}`} 
                    attachment={att} 
                    showDownload={true} 
                  />
                ) : (
                  <FilePreview 
                    key={`${att.fileUrl}-${index}`} 
                    attachment={att} 
                    onRemove={() => handleRemoveAttachment(index)} 
                    showDownload={true} 
                  />
                )
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">No attachments uploaded.</p>
          )}
        </div>

        {!disabled && (
          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {initialData ? "Update Submission" : "Submit Homework"}
            </Button>
          </div>
        )}
      </form>
    </Form>
  );
}
