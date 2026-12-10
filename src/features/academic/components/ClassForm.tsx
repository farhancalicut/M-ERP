"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FormField } from "@/components/forms/FormField";
import { FormError } from "@/components/forms/FormError";
import { classSchema, ClassFormData } from "../schemas/academicSchemas";
import { STANDARD_CLASSES } from "@/constants/academic";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/authStore";
import { staffService } from "@/features/staff/services/staffService";
import { User } from "@/types/schema";
import { Loader2 } from "lucide-react";

interface ClassFormProps {
  onSubmit: (data: ClassFormData) => Promise<void>;
  defaultValues?: Partial<ClassFormData> | undefined;
  isSubmitting?: boolean;
  error?: string | undefined;
}

export function ClassForm({ onSubmit, defaultValues, isSubmitting, error }: ClassFormProps) {
  const { register, handleSubmit, setValue, watch, control, formState: { errors } } = useForm<ClassFormData>({
    resolver: zodResolver(classSchema) as any,
    defaultValues: {
      globalClassId: defaultValues?.globalClassId || "",
      division: defaultValues?.division || "",
      displayOrder: defaultValues?.displayOrder ?? 0,
      isAlumni: defaultValues?.isAlumni ?? false,
      classTeacherId: defaultValues?.classTeacherId || undefined,
    }
  });

  const { userData } = useAuthStore();
  const [teachers, setTeachers] = useState<User[]>([]);

  useEffect(() => {
    async function loadTeachers() {
      if (userData?.madrassaId) {
        try {
          const staff = await staffService.getStaffMembers(userData.madrassaId);
          setTeachers(
            staff
              .filter(s => (s.role === "TEACHER" || s.role === "PRINCIPAL") && s.isActive !== false)
              .sort((a, b) => {
                if (a.role !== b.role) return a.role === "PRINCIPAL" ? -1 : 1;
                return (a.displayName || "").localeCompare(b.displayName || "");
              })
          );
        } catch (error) {
          console.error("Failed to load teachers:", error);
        }
      }
    }
    loadTeachers();
  }, [userData?.madrassaId]);

  const isAlumni = watch("isAlumni");
  const globalClassId = watch("globalClassId");

  // Keep promotion display order synced in background from selected standard class
  useEffect(() => {
    if (globalClassId) {
      const stdClass = STANDARD_CLASSES.find(c => c.id === globalClassId);
      if (stdClass) {
        setValue("displayOrder", stdClass.defaultOrder, { shouldValidate: true });
      }
    }
  }, [globalClassId, setValue]);

  return (
    <form onSubmit={handleSubmit((data: any) => onSubmit(data as ClassFormData))} className="space-y-5 pt-1">
      {error !== undefined && <FormError message={error} />}

      <input type="hidden" {...register("displayOrder", { valueAsNumber: true })} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Class" required error={errors.globalClassId?.message as string | undefined}>
          <Controller
            name="globalClassId"
            control={control}
            render={({ field }) => (
              <Select onValueChange={field.onChange} value={field.value}>
                <SelectTrigger className="rounded-xl">
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {STANDARD_CLASSES.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>

        <FormField label="Division (Optional)" error={errors.division?.message as string | undefined}>
          <Input {...register("division")} placeholder="e.g. A, B, Boys" className="rounded-xl" />
        </FormField>
      </div>

      <FormField label="Class Teacher (Optional)" error={errors.classTeacherId?.message as string | undefined}>
        <Controller
          name="classTeacherId"
          control={control}
          render={({ field }) => (
            <Select
              onValueChange={(val) => field.onChange(val === "none" ? undefined : val)}
              value={field.value || "none"}
            >
              <SelectTrigger className="rounded-xl">
                <SelectValue placeholder="Select a teacher or principal" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">-- No Class Teacher Assigned --</SelectItem>
                {teachers.map(t => {
                  const tId = (t.uid || t.id) as string;
                  return (
                    <SelectItem key={tId} value={tId}>
                      {t.displayName} ({t.role === "PRINCIPAL" ? "Principal" : "Teacher"})
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          )}
        />
      </FormField>

      <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor="isAlumni" className="text-sm font-semibold cursor-pointer">
              Graduating / Alumni Class
            </Label>
            <p className="text-xs text-muted-foreground">
              Students promoted here are marked graduated and moved to the Alumni registry.
            </p>
          </div>
          <Switch
            id="isAlumni"
            checked={isAlumni}
            onCheckedChange={(val) => setValue("isAlumni", val)}
          />
        </div>
      </div>

      <div className="flex justify-end pt-2 border-t border-border/60">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold rounded-xl px-6"
        >
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {isSubmitting ? "Saving..." : "Save Class"}
        </Button>
      </div>
    </form>
  );
}
