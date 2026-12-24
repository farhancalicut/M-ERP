"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { studentAdmissionSchema, StudentAdmissionData } from "../schemas/studentSchema";
import { FormField } from "@/components/forms/FormField";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CloudinaryUpload } from "@/components/shared/CloudinaryUpload";
import { CheckCircle2, ChevronRight, ChevronLeft, Search, User, Loader2, AlertCircle } from "lucide-react";
import { parentService } from "../services/parentService";
import { classService } from "@/features/academic/services/classService";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { Class, FeeCategory } from "@/types/schema";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/utils/date";

interface StudentAdmissionWizardProps {
  onSubmit: (data: StudentAdmissionData) => Promise<void>;
  isSubmitting?: boolean | undefined;
  error?: { title: string; description: string; actionHint?: string } | string | undefined;
}

const ALL_STEPS = [
  { id: "student", title: "Student Details" },
  { id: "guardian", title: "Guardian Details" },
  { id: "academic", title: "Academic Info" },
  { id: "payment", title: "Payment" },
  { id: "finalize", title: "Finalize" },
] as const;

export function StudentAdmissionWizard({ onSubmit, isSubmitting, error }: StudentAdmissionWizardProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const { userData } = useAuthStore();
  
  // Parent Search State
  const [searchPhone, setSearchPhone] = useState("");
  const [isSearchingParent, setIsSearchingParent] = useState(false);
  const [foundParent, setFoundParent] = useState<any | null>(null);
  const [isParentLocked, setIsParentLocked] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [searchMessage, setSearchMessage] = useState<{ text: string, type: 'error' | 'info' } | null>(null);

  // Classes State
  const [classes, setClasses] = useState<Class[]>([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);

  // Fee State
  const [admissionCategory, setAdmissionCategory] = useState<FeeCategory | null>(null);
  const [isFeesLoaded, setIsFeesLoaded] = useState(false);

  // Step transition lock & loading state (prevents multi-click jumps during async guardian checks)
  const [isValidatingStep, setIsValidatingStep] = useState(false);
  const isNextStepRunningRef = useRef(false);

  const { register, handleSubmit, setValue, getValues, watch, trigger, formState: { errors } } = useForm<StudentAdmissionData>({
    resolver: zodResolver(studentAdmissionSchema) as any,
    defaultValues: {
      photoUrl: "",
      guardianRelation: "FATHER",
      rollNumber: null,
      admissionFeePaymentMethod: "PENDING",
    },
    mode: "onChange"
  });

  // Dynamic steps: skip Payment step if no active Admission Fee category is configured
  const hasAdmissionFee = Boolean(admissionCategory);
  const activeSteps = isFeesLoaded && !hasAdmissionFee
    ? ALL_STEPS.filter((s) => s.id !== "payment")
    : [...ALL_STEPS];
  const safeStepIndex = Math.min(currentStep, activeSteps.length - 1);
  const currentStepId = activeSteps[safeStepIndex]?.id ?? "student";

  const nextStep = async () => {
    if (isNextStepRunningRef.current) return;
    isNextStepRunningRef.current = true;
    setIsValidatingStep(true);

    try {
      let fieldsToValidate: any[] = [];
      if (currentStepId === "student") {
        fieldsToValidate = ['name', 'gender', 'dob', 'bloodGroup', 'medicalNotes', 'identityMark', 'majorAchievements', 'photoUrl'];
      } else if (currentStepId === "guardian") {
        fieldsToValidate = ['fatherName', 'motherName', 'parentMobile', 'parentEmail', 'address'];
      } else if (currentStepId === "academic") {
        fieldsToValidate = ['classId', 'admissionDate', 'rollNumber'];
      } else if (currentStepId === "payment") {
        fieldsToValidate = ['admissionFeeAmount', 'admissionFeePaymentMethod'];
      }

      const isStepValid = await trigger(fieldsToValidate as any);
      
      if (isStepValid && currentStepId === "guardian" && !isParentLocked && userData?.madrassaId) {
        // User is manually entering guardian details. Check if mobile or email exists.
        const mobile = getValues("parentMobile");
        const email = getValues("parentEmail");
        
        try {
          const existingByMobile = await parentService.getParentByMobile(userData.madrassaId, mobile);
          if (existingByMobile) {
            toast.error(`Phone number ${mobile} is already registered to another guardian.`);
            return;
          }
          
          if (email && email !== "noemail@m-erp.com") {
             const existingByEmail = await parentService.getParentByEmail(userData.madrassaId, email);
             if (existingByEmail) {
               toast.error(`Email ${email} is already registered to another guardian.`);
               return;
             }
          }
        } catch (e) {
          toast.error("Error validating guardian details.");
          return;
        }
      }

      if (isStepValid) {
        setCurrentStep(s => Math.min(s + 1, activeSteps.length - 1));
      }
    } finally {
      isNextStepRunningRef.current = false;
      setIsValidatingStep(false);
    }
  };

  const prevStep = () => {
    setCurrentStep(s => Math.max(s - 1, 0));
  };

  useEffect(() => {
    const cleanPhone = searchPhone.replace(/[\s-]/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      setFoundParent(null);
      setShowManualForm(false);
      setSearchMessage(null);
      if (!isParentLocked) {
        setValue("parentMobile", "");
      }
      return;
    }

    const timer = setTimeout(async () => {
      if (!userData?.madrassaId) return;
      setIsSearchingParent(true);
      setSearchMessage(null);
      try {
        const parent = await parentService.getParentByMobile(userData.madrassaId, cleanPhone);
        if (parent) {
          setFoundParent(parent);
          setShowManualForm(false);
        } else {
          setFoundParent(null);
          setShowManualForm(true);
          setValue("parentMobile", cleanPhone, { shouldValidate: true });
          setSearchMessage({ 
            text: `No existing guardian found for ${cleanPhone}. Please enter the remaining details below.`, 
            type: "info" 
          });
        }
      } catch (err) {
        setFoundParent(null);
        setShowManualForm(true);
        setValue("parentMobile", cleanPhone, { shouldValidate: true });
        setSearchMessage({ 
          text: "Error searching for guardian. You may enter details manually.", 
          type: "error" 
        });
      } finally {
        setIsSearchingParent(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchPhone, userData?.madrassaId, isParentLocked, setValue]);

  useEffect(() => {
    if (userData?.madrassaId) {
      classService.getClasses(userData.madrassaId, "ALL").then(res => {
        setClasses(res.classes);
        setIsLoadingClasses(false);
      });
      feeCategoryService.getFeeCategories(userData.madrassaId).then(res => {
        const admissionCat = res.categories.find(c => c.feeType === "ADMISSION" && c.status === "ACTIVE");
        if (admissionCat) {
          setAdmissionCategory(admissionCat);
          setValue("admissionFeeCategoryId", admissionCat.id);
        } else {
          setAdmissionCategory(null);
          setValue("admissionFeeCategoryId", "");
          setValue("admissionFeeAmount", 0);
          setValue("admissionFeePaymentMethod", "PENDING");
        }
        setIsFeesLoaded(true);
      });
    }
  }, [userData?.madrassaId, setValue]);

  // Load draft from localStorage on mount
  useEffect(() => {
    const draft = localStorage.getItem("student_admission_draft");
    if (draft) {
      try {
        const parsed = JSON.parse(draft);
        if (parsed.dob) parsed.dob = new Date(parsed.dob);
        if (parsed.admissionDate) parsed.admissionDate = new Date(parsed.admissionDate);
        Object.keys(parsed).forEach(key => {
          setValue(key as any, parsed[key]);
        });
        if (parsed.parentMobile) {
          setSearchPhone(parsed.parentMobile);
        }
        toast.info("Draft restored from previous session.");
      } catch (e) {
        console.error("Failed to parse draft", e);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save draft to localStorage on change
  useEffect(() => {
    const subscription = watch((value) => {
      localStorage.setItem("student_admission_draft", JSON.stringify(value));
    });
    return () => subscription.unsubscribe();
  }, [watch]);

  // Update admission fee when class changes
  const selectedClassId = watch("classId");
  useEffect(() => {
    if (admissionCategory) {
      let amount = admissionCategory.amount;
      if (admissionCategory.isClassWise && selectedClassId && admissionCategory.classAmounts?.[selectedClassId]) {
        amount = admissionCategory.classAmounts[selectedClassId];
      }
      setValue("admissionFeeAmount", amount);
    }
  }, [selectedClassId, admissionCategory, setValue]);

  const useFoundGuardian = () => {
    if (foundParent) {
      setValue("fatherName", foundParent.fatherName || "", { shouldValidate: true });
      setValue("motherName", foundParent.motherName || "", { shouldValidate: true });
      setValue("parentMobile", foundParent.mobile || "", { shouldValidate: true });
      setValue("parentEmail", foundParent.email || "noemail@m-erp.com", { shouldValidate: true });
      setValue("address", foundParent.address || "", { shouldValidate: true });
      setIsParentLocked(true);
      toast.success("Guardian details populated and locked.");
    }
  };

  const clearGuardianSearch = () => {
    setFoundParent(null);
    setSearchPhone("");
    setIsParentLocked(false);
    setShowManualForm(false);
    setSearchMessage(null);
    setValue("fatherName", "");
    setValue("motherName", "");
    setValue("parentMobile", "");
    setValue("parentEmail", "");
    setValue("address", "");
  };

  const values = getValues();

  return (
    <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
      {/* Wizard Header */}
      <div className="p-4 sm:p-6 border-b border-border/60 bg-muted/20">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#ABC270]">Step {safeStepIndex + 1} of {activeSteps.length}</span>
            <h2 className="text-xl sm:text-2xl font-bold text-foreground mt-0.5">{activeSteps[safeStepIndex]?.title}</h2>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button variant="ghost" size="sm" type="button" className="text-xs text-muted-foreground hover:text-destructive rounded-xl h-9" onClick={() => {
              if (confirm("Are you sure you want to clear the form?")) {
                localStorage.removeItem("student_admission_draft");
                window.location.reload();
              }
            }}>Clear Draft</Button>
            <span className="text-xs font-bold px-3 py-1 bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] rounded-full whitespace-nowrap">
              {Math.round((safeStepIndex / Math.max(activeSteps.length - 1, 1)) * 100)}% Completed
            </span>
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          {activeSteps.map((step, idx) => (
            <div key={step.id} className="flex-1 min-w-0">
              <div 
                className={`h-2.5 w-full rounded-full transition-all duration-300 ${
                  safeStepIndex >= idx ? 'bg-[#ABC270]' : 'bg-muted'
                }`}
              />
              <span className={`hidden sm:block text-[11px] mt-2 text-center font-semibold truncate transition-colors ${
                safeStepIndex >= idx ? 'text-foreground' : 'text-muted-foreground/60'
              }`}>
                {step.title}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {error && (
          <div className="mb-6 p-4 bg-red-50/90 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-2xl text-sm border border-red-200 dark:border-red-900/50 shadow-xs flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1 flex-1">
              {typeof error === "string" ? (
                <p className="font-semibold">{error}</p>
              ) : (
                <>
                  <p className="font-bold text-base text-red-900 dark:text-red-100">{error.title}</p>
                  <p className="text-sm text-red-800 dark:text-red-200 leading-relaxed">{error.description}</p>
                  {error.actionHint && (
                    <div className="mt-2 pt-2 border-t border-red-200/60 dark:border-red-900/50 flex items-center justify-between gap-3">
                      <p className="text-xs font-medium text-red-700 dark:text-red-300">
                        💡 <strong>What you can do:</strong> {error.actionHint}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => window.location.reload()}
                        className="h-7 px-2.5 rounded-lg text-xs font-semibold bg-white dark:bg-card border-red-300 dark:border-red-800 hover:bg-red-100 text-red-800 dark:text-red-200 shrink-0"
                      >
                        Refresh Page
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        <form 
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.target as any).tagName !== 'TEXTAREA') {
              e.preventDefault();
              if (safeStepIndex < activeSteps.length - 1) nextStep();
            }
          }}
          className="flex-1 overflow-y-auto relative"
        >
          {/* STEP 1: Student Details */}
          <div className={currentStepId === "student" ? "block" : "hidden"}>
            <div className="space-y-6">
              <div className="flex justify-center mb-6">
                <CloudinaryUpload onUpload={(url) => setValue("photoUrl", url)} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField label="Full Name" required error={errors.name?.message}>
                  <Input {...register("name")} placeholder="Student's legal name" />
                </FormField>
                <FormField label="Gender" required error={errors.gender?.message}>
                  <Select value={watch("gender")} onValueChange={(val) => setValue("gender", val as any, { shouldValidate: true })}>
                    <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Date of Birth" required error={errors.dob?.message}>
                  <Input type="date" {...register("dob", { valueAsDate: true })} />
                </FormField>
                <FormField label="Blood Group" error={errors.bloodGroup?.message}>
                  <Select 
                    value={watch("bloodGroup") || ""} 
                    onValueChange={(val) => setValue("bloodGroup", val === "none" ? "" : val, { shouldValidate: true })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select blood group" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not Specified</SelectItem>
                      <SelectItem value="A+">A+</SelectItem>
                      <SelectItem value="A-">A-</SelectItem>
                      <SelectItem value="B+">B+</SelectItem>
                      <SelectItem value="B-">B-</SelectItem>
                      <SelectItem value="AB+">AB+</SelectItem>
                      <SelectItem value="AB-">AB-</SelectItem>
                      <SelectItem value="O+">O+</SelectItem>
                      <SelectItem value="O-">O-</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField label="Identity Mark" error={errors.identityMark?.message}>
                  <Input {...register("identityMark")} placeholder="Any visible identification mark" />
                </FormField>
                <FormField label="Major Achievements" error={errors.majorAchievements?.message}>
                  <Input {...register("majorAchievements")} placeholder="Previous awards or achievements" />
                </FormField>
                <div className="md:col-span-2">
                  <FormField label="Medical Notes" error={errors.medicalNotes?.message}>
                    <Textarea {...register("medicalNotes")} placeholder="Any allergies, medications, or health conditions" className="resize-none" />
                  </FormField>
                </div>
              </div>
            </div>
          </div>

          {/* STEP 2: Guardian Details */}
          <div className={currentStepId === "guardian" ? "block" : "hidden"}>
            <div className="space-y-6">
              
              {/* Search Existing Guardian Block */}
              {!isParentLocked && (
                <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 mb-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Guardian Mobile Number
                    </h3>
                    <span className="text-xs text-muted-foreground">Lookup & Link</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Enter the guardian&apos;s mobile number. If a profile already exists, you can link it directly; otherwise, this number will be automatically populated into the form.
                  </p>
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input 
                        placeholder="Enter 10-digit mobile number (e.g. 9876543210)" 
                        className="pl-9"
                        value={searchPhone}
                        onChange={(e) => setSearchPhone(e.target.value)}
                      />
                    </div>
                    {isSearchingParent && (
                      <div className="flex items-center justify-center px-4 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-950">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  {searchMessage && (
                    <div className={`text-sm mt-2 px-2 ${searchMessage.type === 'error' ? 'text-red-500' : 'text-blue-600 dark:text-blue-400'}`}>
                      {searchMessage.text}
                    </div>
                  )}

                  {foundParent && (
                    <div className="mt-4 p-4 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
                        <div className="h-10 w-10 shrink-0 bg-teal-100 dark:bg-teal-900 text-teal-600 dark:text-teal-400 rounded-full flex items-center justify-center">
                          <User className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-teal-900 dark:text-teal-100 break-words">{foundParent.fatherName || foundParent.motherName}</h4>
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full uppercase shrink-0">Existing</span>
                          </div>
                          <p className="text-sm text-teal-700 dark:text-teal-300 break-words">Phone: {foundParent.mobile} • Relation: Existing Parent</p>
                          <p className="text-xs text-teal-600/80 dark:text-teal-400/80 mt-1 break-words">{foundParent.address}</p>
                        </div>
                      </div>
                      <Button type="button" onClick={useFoundGuardian} className="w-full sm:w-auto shrink-0 bg-teal-600 hover:bg-teal-700 text-white">
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Use this guardian
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Placeholder when user hasn't entered a phone number yet */}
              {!isParentLocked && !foundParent && !showManualForm && (
                <div className="text-center py-8 px-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-muted-foreground bg-slate-50/50 dark:bg-slate-900/30 space-y-1">
                  <Search className="h-7 w-7 mx-auto text-slate-400 mb-2" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Enter Guardian Mobile Number to Proceed</p>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                    We will first check if an existing guardian record is found. If not, the new guardian form will be opened automatically with this number.
                  </p>
                </div>
              )}

              {isParentLocked && (
                <div className="p-4 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8">
                   <div className="min-w-0">
                     <p className="font-semibold text-teal-900 dark:text-teal-100 flex items-center">
                       <CheckCircle2 className="mr-2 h-4 w-4 text-teal-600 shrink-0" />
                       Using Existing Guardian Profile
                     </p>
                     <p className="text-xs text-teal-700 dark:text-teal-300 mt-1">Fields are locked. Edits can be made in the Parents management page.</p>
                   </div>
                   <Button type="button" variant="outline" size="sm" onClick={clearGuardianSearch} className="w-full sm:w-auto shrink-0 border-teal-200 text-teal-700 hover:bg-teal-100">
                     Change Guardian / Search Another
                   </Button>
                </div>
              )}

              {(showManualForm || isParentLocked) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-4 duration-500">
                  <FormField label="Father's Name" required error={errors.fatherName?.message}>
                    <Input {...register("fatherName")} readOnly={isParentLocked} className={isParentLocked ? "bg-muted" : ""} placeholder="Father's full name" />
                  </FormField>
                  <FormField label="Mother's Name" required error={errors.motherName?.message}>
                    <Input {...register("motherName")} readOnly={isParentLocked} className={isParentLocked ? "bg-muted" : ""} placeholder="Mother's full name" />
                  </FormField>
                  <FormField label="Parent Mobile" required error={errors.parentMobile?.message}>
                    <div className="relative">
                      <Input 
                        type="tel" 
                        {...register("parentMobile")} 
                        readOnly 
                        className="bg-muted cursor-not-allowed select-none font-medium pr-24" 
                        placeholder="Populated from mobile search" 
                      />
                      <div className="absolute right-2 top-2">
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-300/60 dark:border-slate-700">
                          Non-editable
                        </span>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Populated automatically from the search number above.
                    </p>
                  </FormField>
                  <FormField label="Parent Email" required error={errors.parentEmail?.message}>
                    <Input type="email" {...register("parentEmail")} readOnly={isParentLocked} className={isParentLocked ? "bg-muted" : ""} placeholder="parent@example.com" />
                  </FormField>
                  <div className="md:col-span-2">
                    <FormField label="Permanent Address" required error={errors.address?.message}>
                      <Textarea {...register("address")} readOnly={isParentLocked} className={`resize-none ${isParentLocked ? "bg-muted" : ""}`} placeholder="Full residential address" />
                    </FormField>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* STEP 3: Academic Information */}
          <div className={currentStepId === "academic" ? "block" : "hidden"}>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField label="Class Admission" required error={errors.classId?.message}>
                  <Select value={watch("classId")} onValueChange={(val) => setValue("classId", val, { shouldValidate: true })} disabled={isLoadingClasses}>
                    <SelectTrigger>
                      <SelectValue placeholder={isLoadingClasses ? "Loading classes..." : "Select a class"} />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((cls) => (
                        <SelectItem key={cls.id} value={cls.id!}>{cls.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                
                <FormField label="Admission Date" required error={errors.admissionDate?.message}>
                  <Input type="date" {...register("admissionDate", { valueAsDate: true })} />
                </FormField>

                <FormField
                  label="Roll Number (Optional)"
                  error={errors.rollNumber?.message}
                >
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    placeholder="Auto-assigned (next in class)"
                    {...register("rollNumber", {
                      setValueAs: (v) =>
                        v === "" || v === null || v === undefined || Number.isNaN(Number(v))
                          ? null
                          : Math.trunc(Number(v)),
                    })}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Leave blank to auto-assign the next number in this class.
                  </p>
                </FormField>
             </div>
          </div>

          {/* Hidden Fields */}
          <input type="hidden" {...register("admissionFeeCategoryId")} />

          {/* STEP 4: Payment (only when active Admission Fee category exists) */}
          <div className={currentStepId === "payment" ? "block" : "hidden"}>
            <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
              <h4 className="text-sm font-semibold text-primary mb-5">Admission Fee Payment</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField label="Fee Amount (₹)" required error={errors.admissionFeeAmount?.message}>
                  <Input type="number" {...register("admissionFeeAmount")} readOnly className="bg-muted/50 cursor-not-allowed" />
                </FormField>
                
                <FormField label="Payment Status / Method" required error={errors.admissionFeePaymentMethod?.message}>
                  <Select value={watch("admissionFeePaymentMethod")} onValueChange={(val) => setValue("admissionFeePaymentMethod", val as any, { shouldValidate: true })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PENDING">Keep as Unpaid (Pending)</SelectItem>
                      <SelectItem value="CASH">Paid via Cash</SelectItem>
                      <SelectItem value="BANK">Paid via Bank Transfer</SelectItem>
                      <SelectItem value="UPI">Paid via UPI</SelectItem>
                      <SelectItem value="OTHER">Other Paid Method</SelectItem>
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
            </div>
          </div>

          {/* STEP 5: Finalize */}
          <div className={currentStepId === "finalize" ? "block" : "hidden"}>
            <div className="space-y-6">
              <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800">
                <h3 className="text-lg font-bold mb-4 border-b pb-2">Review Admission Details</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                  <div>
                    <h4 className="text-sm font-semibold text-primary mb-3">Student Information</h4>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between"><dt className="text-muted-foreground">Name:</dt><dd className="font-medium">{values.name || '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Gender:</dt><dd className="font-medium">{values.gender || '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">DOB:</dt><dd className="font-medium">{values.dob ? formatDate(values.dob, "dd/MM/yyyy", "—") : '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Blood Group:</dt><dd className="font-medium">{values.bloodGroup || '—'}</dd></div>
                    </dl>
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-primary mb-3">Guardian Information</h4>
                    <dl className="space-y-2 text-sm">
                      <div className="flex justify-between"><dt className="text-muted-foreground">Father:</dt><dd className="font-medium">{values.fatherName || '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Mother:</dt><dd className="font-medium">{values.motherName || '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Mobile:</dt><dd className="font-medium">{values.parentMobile || '—'}</dd></div>
                    </dl>
                  </div>

                  <div className="md:col-span-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <h4 className="text-sm font-semibold text-primary mb-3">Academic Placement</h4>
                    <dl className="space-y-2 text-sm max-w-sm">
                      <div className="flex justify-between"><dt className="text-muted-foreground">Class:</dt><dd className="font-medium">{classes.find(c => c.id === values.classId)?.name || '—'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Roll No:</dt><dd className="font-medium">{values.rollNumber ? `#${values.rollNumber}` : "Auto-assigned (next in class)"}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">Admission Date:</dt><dd className="font-medium">{values.admissionDate ? formatDate(values.admissionDate, "dd/MM/yyyy", "—") : '—'}</dd></div>
                    </dl>
                  </div>
                  
                  {/* Payment Details Overview (only when admission fee applies) */}
                  {hasAdmissionFee && Number(values.admissionFeeAmount || 0) > 0 && (
                    <div className="md:col-span-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                      <h4 className="text-sm font-semibold text-primary mb-3">Admission Fee Payment</h4>
                      <dl className="space-y-2 text-sm max-w-sm">
                        <div className="flex justify-between"><dt className="text-muted-foreground">Amount:</dt><dd className="font-medium">₹{values.admissionFeeAmount || '0'}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Status / Method:</dt><dd className="font-medium">{values.admissionFeePaymentMethod || 'PENDING'}</dd></div>
                      </dl>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-8 pt-6 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={prevStep}
              disabled={safeStepIndex === 0 || isSubmitting || isValidatingStep}
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Previous Step
            </Button>
            
            {safeStepIndex < activeSteps.length - 1 ? (
              <Button type="button" onClick={nextStep} disabled={isValidatingStep || isSubmitting}>
                {isValidatingStep ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  <>
                    Next Step
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit(onSubmit)} disabled={isSubmitting} className="bg-primary hover:bg-primary/90">
                {isSubmitting ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Admitting...</>
                ) : (
                  <><CheckCircle2 className="mr-2 h-4 w-4" /> Finalize Admission</>
                )}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
