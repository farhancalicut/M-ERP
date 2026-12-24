"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/FormField";
import { FormError } from "@/components/forms/FormError";
import { FormSection } from "@/components/forms/FormSection";
import { noticeFormSchema, NoticeFormValues } from "../schemas/notificationSchemas";
import { Class, User } from "@/types/schema";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Check } from "lucide-react";

interface NoticeFormProps {
  onSubmit: (data: NoticeFormValues) => Promise<void>;
  onCancel?: () => void;
  classes?: Class[];
  students?: User[];
  defaultValues?: Partial<NoticeFormValues>;
  isSubmitting?: boolean;
  error?: string | undefined;
  isTeacher?: boolean;
}

export function NoticeForm({
  onSubmit,
  onCancel,
  classes = [],
  students = [],
  defaultValues,
  isSubmitting,
  error,
  isTeacher = false,
}: NoticeFormProps) {
  const autoSingleClassId =
    isTeacher && classes.length === 1 && classes[0]?.id ? [classes[0].id] : [];
  const initialTargetRoles = isTeacher
    ? ["PARENT"]
    : defaultValues?.targetRoles || [];
  const initialTargetClasses =
    defaultValues?.targetClasses && defaultValues.targetClasses.length > 0
      ? defaultValues.targetClasses
      : autoSingleClassId;

  const { register, handleSubmit, setValue, setError, clearErrors, watch, formState: { errors } } = useForm<any>({
    resolver: zodResolver(noticeFormSchema),
    defaultValues: {
      title: defaultValues?.title || "",
      description: defaultValues?.description || "",
      attachments: defaultValues?.attachments || [],
      targetRoles: initialTargetRoles,
      targetClasses: initialTargetClasses,
      targetStudentIds: defaultValues?.targetStudentIds || [],
      expiryDate: defaultValues?.expiryDate ? new Date(defaultValues.expiryDate) : undefined,
      pinned: defaultValues?.pinned ?? false,
      status: defaultValues?.status || "DRAFT",
    }
  });

  const targetRoles = watch("targetRoles") || [];
  const targetClasses = watch("targetClasses") || [];
  const targetStudentIds = watch("targetStudentIds") || [];
  const pinned = watch("pinned") ?? false;

  const toggleArrayItem = (field: "targetRoles" | "targetClasses" | "targetStudentIds", currentArray: string[], item: string) => {
    clearErrors(field);
    if (currentArray.includes(item)) {
      setValue(field, currentArray.filter(i => i !== item));
    } else {
      setValue(field, [...currentArray, item]);
    }
  };

  const handleFormSubmit = async (data: NoticeFormValues) => {
    if (isTeacher) {
      const chosenClasses = (data.targetClasses || []).filter(Boolean);
      if (chosenClasses.length === 0) {
        setError("targetClasses", {
          type: "manual",
          message: "Please select at least one assigned class",
        });
        return;
      }
      data.targetRoles = ["PARENT"];
      data.targetClasses = chosenClasses;
    }
    await onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-8">
      {error !== undefined && <FormError message={error} />}
      
      <FormSection title="Notice Details">
        <FormField label="Title" required error={errors.title?.message as string | undefined}>
          <Input {...register("title")} placeholder="Notice Title" />
        </FormField>
        
        <FormField label="Description" required error={errors.description?.message as string | undefined}>
          <Textarea {...register("description")} placeholder="Detailed content..." rows={5} />
        </FormField>

        <FormField label="Expiry Date" required error={errors.expiryDate?.message as string | undefined}>
          <Input type="date" {...register("expiryDate", { valueAsDate: true })} />
        </FormField>
        
        <div className="flex items-center space-x-2 pt-2">
          <Switch 
            id="pinned" 
            checked={pinned} 
            onCheckedChange={(val) => setValue("pinned", val)} 
          />
          <Label htmlFor="pinned">Pin Notice (Show at top of Notice Boards)</Label>
        </div>
      </FormSection>

      <FormSection title={isTeacher ? "Target Class" : "Target Audience"}>
        {isTeacher ? (
          <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            Audience: <strong className="text-foreground">Students &amp; Parents</strong> of your selected assigned class(es) only.
          </div>
        ) : (
          <FormField label="Target Audience" required error={errors.targetRoles?.message as string | undefined}>
            <Select 
              value={targetRoles.length > 1 ? "ALL" : targetRoles[0] || ""} 
              onValueChange={(val) => {
                if (val === "ALL") {
                  setValue("targetRoles", ['TEACHER', 'PARENT', 'ALUMNI']);
                } else {
                  setValue("targetRoles", [val]);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select target audience" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Stakeholders</SelectItem>
                <SelectItem value="TEACHER">Teachers</SelectItem>
                <SelectItem value="PARENT">Parents</SelectItem>
                <SelectItem value="ALUMNI">Alumni</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        )}

        {isTeacher && classes.length === 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-200">
            No classes are assigned to your account. Please ask the Principal or Management to assign your class before posting a notice.
          </div>
        )}
        
        {classes.length > 0 && (() => {
          const allSelected = classes.length > 0 && classes.every(c => c.id && targetClasses.includes(c.id));
          const handleToggleAll = (e: React.MouseEvent) => {
            e.preventDefault();
            clearErrors("targetClasses");
            if (allSelected) {
              setValue("targetClasses", []);
            } else {
              setValue("targetClasses", classes.map(c => c.id!).filter(Boolean));
            }
          };

          if (isTeacher && classes.length === 1 && classes[0]) {
            return (
              <div className="space-y-1.5">
                <span className="text-sm font-medium leading-none">Assigned Class</span>
                <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3.5 py-2.5 text-sm font-semibold text-foreground">
                  <Check className="h-4 w-4 text-primary shrink-0" />
                  <span>{classes[0].name}</span>
                </div>
              </div>
            );
          }

          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium leading-none">
                  {isTeacher ? "Select Class(es) *" : "Target Classes (Optional)"}
                </span>
                <div
                  onClick={handleToggleAll}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded border transition-colors select-none cursor-pointer ${
                    allSelected
                      ? "bg-primary/10 border-primary text-primary hover:bg-primary/20"
                      : "bg-muted/50 border-input text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors shrink-0 ${
                    allSelected ? "bg-primary border-primary text-primary-foreground" : "border-slate-300 dark:border-slate-700 bg-background"
                  }`}>
                    {allSelected && <Check className="w-2.5 h-2.5" />}
                  </div>
                  <span>Mark All ({targetClasses.length}/{classes.length})</span>
                </div>
              </div>
              <div className="flex flex-col gap-2 p-2 border rounded-md max-h-48 overflow-y-auto">
                {classes.map(cls => (
                  <label key={cls.id} className="flex items-center space-x-2 cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={targetClasses.includes(cls.id!)}
                      onChange={() => toggleArrayItem("targetClasses", targetClasses, cls.id!)}
                    />
                    <span className="text-sm">{cls.name}</span>
                  </label>
                ))}
              </div>
              {errors.targetClasses?.message && <p className="text-sm text-red-500">{errors.targetClasses.message as string}</p>}
            </div>
          );
        })()}
      </FormSection>
      
      <div className="flex items-center space-x-2 pt-2 px-2">
        <Switch 
          id="isActive" 
          checked={watch("status") === "PUBLISHED"} 
          onCheckedChange={(val) => setValue("status", val ? "PUBLISHED" : "DRAFT")} 
        />
        <Label htmlFor="isActive">Notice is Active (Publish immediately)</Label>
      </div>

      <div className="flex justify-end gap-4">
        <Button 
          type="button" 
          variant="outline" 
          onClick={onCancel ? onCancel : () => window.history.back()}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button 
          type="submit" 
          disabled={isSubmitting || (isTeacher && classes.length === 0)}
        >
          {isSubmitting ? "Submitting..." : "Submit Notice"}
        </Button>
      </div>
    </form>
  );
}

