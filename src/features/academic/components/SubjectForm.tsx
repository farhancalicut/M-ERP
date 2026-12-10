"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/FormField";
import { FormError } from "@/components/forms/FormError";
import { subjectSchema, SubjectFormData } from "../schemas/academicSchemas";
import { Class } from "@/types/schema";
import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

interface SubjectFormProps {
  onSubmit: (data: SubjectFormData) => Promise<void>;
  classes: Class[];
  defaultValues?: Partial<SubjectFormData> | undefined;
  isSubmitting?: boolean;
  error?: string | undefined;
}

export function SubjectForm({
  onSubmit,
  classes,
  defaultValues,
  isSubmitting,
  error,
}: SubjectFormProps) {
  const isEditing = Boolean(defaultValues?.name);
  const allClassIds = classes.map((c) => c.id!).filter(Boolean);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: defaultValues?.name || "",
      classIds: isEditing ? defaultValues?.classIds || [] : allClassIds,
      defaultTotalMarks: defaultValues?.defaultTotalMarks ?? 100,
      defaultPassMarks: defaultValues?.defaultPassMarks ?? 35,
    },
  });

  // Pre-select all active classes for new subjects if classes finish loading asynchronously
  useEffect(() => {
    if (!isEditing && allClassIds.length > 0) {
      const current = watch("classIds") as string[] | undefined;
      if (!current || current.length === 0) {
        setValue("classIds", allClassIds);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classes.length, isEditing]);

  const selectedClassIds: string[] = watch("classIds") || [];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 pt-1">
      {error !== undefined && <FormError message={error} />}

      <input type="hidden" {...register("defaultTotalMarks", { valueAsNumber: true })} />
      <input type="hidden" {...register("defaultPassMarks", { valueAsNumber: true })} />

      <div className="space-y-4">
        <FormField
          label="Subject Name"
          required
          error={errors.name?.message as string | undefined}
        >
          <Input
            {...register("name")}
            placeholder="e.g. Quran, Fiqh, Aqeedah, Arabic"
            className="rounded-xl h-11 text-base"
          />
        </FormField>

        <div className="space-y-2.5 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <Label>Applies to Classes</Label>
              <p className="text-xs text-muted-foreground">
                Keeps Homework, Timetable, and Marks dropdowns organized per class.
              </p>
            </div>
            {classes.length > 0 &&
              (() => {
                const allSelected = classes.every(
                  (c) => c.id && selectedClassIds.includes(c.id)
                );
                const handleToggleAll = () => {
                  setValue("classIds", allSelected ? [] : allClassIds);
                };
                return (
                  <button
                    type="button"
                    onClick={handleToggleAll}
                    className={cn(
                      "inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors select-none self-start sm:self-auto",
                      allSelected
                        ? "bg-[#ABC270]/20 border-[#ABC270] text-[#473C33] dark:text-[#ABC270]"
                        : "bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "w-4 h-4 rounded border flex items-center justify-center shrink-0",
                        allSelected
                          ? "bg-[#ABC270] border-[#ABC270] text-[#473C33]"
                          : "border-slate-300 dark:border-slate-700"
                      )}
                    >
                      {allSelected && <Check className="w-3 h-3" />}
                    </span>
                    <span>All Classes ({selectedClassIds.length}/{classes.length})</span>
                  </button>
                );
              })()}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3.5 border border-border rounded-xl bg-muted/25 max-h-56 overflow-y-auto">
            {classes.length === 0 ? (
              <p className="text-sm text-muted-foreground col-span-full">
                No active classes found. Add classes first in Class Config.
              </p>
            ) : (
              classes.map((cls) => {
                const isSelected = selectedClassIds.includes(cls.id!);
                return (
                  <label
                    key={cls.id}
                    className={cn(
                      "flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all",
                      isSelected
                        ? "border-[#ABC270] bg-[#ABC270]/12"
                        : "border-border bg-card hover:border-border/80"
                    )}
                  >
                    <input
                      type="checkbox"
                      className="hidden"
                      checked={isSelected}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setValue("classIds", [...selectedClassIds, cls.id!]);
                        } else {
                          setValue(
                            "classIds",
                            selectedClassIds.filter((id: string) => id !== cls.id)
                          );
                        }
                      }}
                    />
                    <div
                      className={cn(
                        "w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0",
                        isSelected
                          ? "bg-[#ABC270] border-[#ABC270] text-[#473C33]"
                          : "border-slate-300 dark:border-slate-700"
                      )}
                    >
                      {isSelected && <Check className="w-3 h-3" />}
                    </div>
                    <span className="text-xs sm:text-sm font-medium leading-none truncate">
                      {cls.name}
                    </span>
                  </label>
                );
              })
            )}
          </div>
          {errors.classIds?.message && (
            <p className="text-xs text-red-500">{errors.classIds.message as string}</p>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-3 border-t border-border/60">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto min-w-[140px] bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl"
        >
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? "Saving..." : "Save Subject"}
        </Button>
      </div>
    </form>
  );
}
