"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Building2, Save, ArrowLeft, Copy, Check, AlertTriangle, CheckCircle2, CreditCard, User, FileText, Wallet } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { useAuthStore } from "@/stores/authStore";
import { PlatformSubscriptionPlan, PlatformBoard } from "@/types/schema";
import { settingsService } from "@/features/super-admin/services/settingsService";

const INDIAN_STATES = [
  "Kerala",
  "Tamil Nadu",
  "Karnataka",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
  "Other",
];

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  board: z.string().min(1, "Please select a board"),
  addressLine1: z.string().min(5, "Address must be at least 5 characters"),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  pincode: z.string().min(4, "Valid pincode required"),
  contactNumber: z.string().min(10, "Valid contact number required"),
  email: z.string().email("Invalid email address"),
  
  subscriptionPlan: z.string().min(1, "Please select a plan"),
  subscriptionExpiry: z.date({
    message: "Expiry date is required",
  }),
  paymentAmount: z.coerce.number().min(0, "Payment amount cannot be negative"),
  paymentStatus: z.enum(["PAID", "PENDING"]).default("PAID"),
  paymentMethod: z.enum(["CASH", "BANK", "UPI", "OTHER"]).default("UPI"),
  paymentReference: z.string().optional(),
  paymentNotes: z.string().optional(),

  managerName: z.string().min(2, "Manager name required"),
  managerEmail: z.string().email("Invalid manager email"),
  managerMobile: z.string().min(10, "Valid mobile required"),
});

type FormValues = z.infer<typeof formSchema>;

const STEPS = [
  { id: 1, title: "Madrassa & Manager", icon: Building2 },
  { id: 2, title: "Subscription Plan", icon: CreditCard },
  { id: 3, title: "Review & Create", icon: FileText },
];

export default function NewMadrassaPage() {
  const router = useRouter();
  const { userData } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [credentials, setCredentials] = useState<{ madrassaCode: string; managerEmail: string; tempPassword: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [sameAsInstitution, setSameAsInstitution] = useState(true);
  
  const [step, setStep] = useState(1);
  const [plans, setPlans] = useState<PlatformSubscriptionPlan[]>([]);
  const [boards, setBoards] = useState<PlatformBoard[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [isLoadingBoards, setIsLoadingBoards] = useState(true);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema) as any,
    defaultValues: {
      name: "",
      addressLine1: "",
      city: "",
      state: "",
      pincode: "",
      contactNumber: "",
      email: "",
      subscriptionPlan: "",
      paymentAmount: 0,
      paymentStatus: "PAID",
      paymentMethod: "UPI",
      paymentReference: "",
      paymentNotes: "",
      managerName: "",
      managerEmail: "",
      managerMobile: "",
    },
  });

  useEffect(() => {
    const loadData = async () => {
      try {
        const [fetchedPlans, fetchedBoards] = await Promise.all([
          madrassaService.getSubscriptionPlans(),
          settingsService.getBoards()
        ]);
        setPlans(fetchedPlans);
        setBoards(fetchedBoards);
      } catch (error) {
        toast.error("Failed to load plans or boards");
      } finally {
        setIsLoadingPlans(false);
        setIsLoadingBoards(false);
      }
    };
    loadData();
  }, []);

  const handleNext = async () => {
    let fieldsToValidate: any[] = [];
    if (step === 1) {
      if (sameAsInstitution) {
        form.setValue("managerEmail", form.getValues("email"), { shouldValidate: true });
        form.setValue("managerMobile", form.getValues("contactNumber"), { shouldValidate: true });
      }
      fieldsToValidate = [
        "name",
        "board",
        "addressLine1",
        "city",
        "state",
        "pincode",
        "contactNumber",
        "email",
        "managerName",
        "managerEmail",
        "managerMobile",
      ];
    } else if (step === 2) {
      fieldsToValidate = ["subscriptionPlan", "subscriptionExpiry", "paymentAmount", "paymentStatus", "paymentMethod"];
    }

    const isValid = await form.trigger(fieldsToValidate as any);
    if (isValid) {
      setStep(s => Math.min(s + 1, 3));
    }
  };

  const handleBack = () => {
    setStep(s => Math.max(s - 1, 1));
  };

  const onSubmit = async (data: FormValues) => {
    // Guard: only submit if we are on the final review step
    if (step !== 3) return;
    if (!userData?.uid) return;
    
    setIsSubmitting(true);
    try {
      // Fake delay for progress indicator as requested (2-4 seconds)
      await new Promise(resolve => setTimeout(resolve, 2500));
      
      const result = await madrassaService.onboardMadrassa(data as any, userData.uid);
      setCredentials(result);
      toast.success("Madrassa added successfully.");
    } catch (error: any) {
      toast.error(error.message || "Failed to add madrassa");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinalSubmit = () => {
    if (step !== 3) return;
    form.handleSubmit(onSubmit)();
  };

  const copyCredentials = () => {
    if (!credentials) return;
    const text = `Welcome to HikmaERP!
App Link: https://hikmaerp.vercel.app
Madrassa Name: ${form.getValues().name}
Madrassa Code: ${credentials.madrassaCode}
Manager Email: ${credentials.managerEmail}
Temporary Password: ${credentials.tempPassword}

Open https://hikmaerp.vercel.app and log in with your Email and Temporary Password to activate your account.`;
    navigator.clipboard.writeText(text);
    toast.success("Credentials & app link copied!");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (credentials) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/super-admin/madrassas">
              <ArrowLeft className="w-5 h-5" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">Onboarding Complete</h1>
        </div>

        <div className="bg-card border rounded-lg p-8 shadow-sm text-center space-y-6">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto">
            <Check className="w-8 h-8" />
          </div>
          
          <div>
            <h2 className="text-2xl font-semibold mb-2">Madrassa Created Successfully!</h2>
            <p className="text-muted-foreground">
              Please share these credentials with the Madrassa Manager securely. They will be prompted to change their password upon first login.
            </p>
          </div>

          <div className="bg-muted p-6 rounded-md text-left space-y-3 font-mono text-sm relative">
            <Button 
              variant="outline" 
              size="sm" 
              className="absolute top-4 right-4"
              onClick={copyCredentials}
            >
              {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            
            <p><span className="text-muted-foreground">Madrassa Name:</span> <span className="font-bold">{form.getValues().name}</span></p>
            <p><span className="text-muted-foreground">Subscription Plan:</span> <span className="font-bold capitalize">{form.getValues().subscriptionPlan.toLowerCase()}</span></p>
            {Number(form.getValues().paymentAmount || 0) > 0 && (
              <p>
                <span className="text-muted-foreground">Onboarding Payment:</span>{" "}
                <span className="font-bold">
                  ₹{Number(form.getValues().paymentAmount).toLocaleString()} ({form.getValues().paymentStatus === "PENDING" ? "Pending in Finance" : `Paid via ${form.getValues().paymentMethod}`})
                </span>
              </p>
            )}
            <div className="border-t border-border/50 my-2 pt-2"></div>
            <p><span className="text-muted-foreground">App Link:</span> <span className="font-semibold text-[#5A7224] dark:text-[#ABC270]">https://hikmaerp.vercel.app</span></p>
            <p><span className="text-muted-foreground">Manager Email:</span> {credentials.managerEmail}</p>
            <p><span className="text-muted-foreground">Temp Password:</span> <span className="font-bold">{credentials.tempPassword}</span></p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button variant="outline" className="w-full" asChild>
              <Link href="/super-admin/finance">View in Finance</Link>
            </Button>
            <Button className="w-full" asChild>
              <Link href="/super-admin/madrassas">Return to Madrassas</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const selectedPlan = plans.find(p => p.name === form.watch("subscriptionPlan"));

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/super-admin/madrassas">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Onboard New Madrassa</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Follow the steps to set up a new institution.
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between relative max-w-2xl mx-auto">
          <div className="absolute left-6 right-6 top-5 h-1 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-[#ABC270] transition-all duration-300"
              style={{ width: `${((step - 1) / 2) * 100}%` }}
            />
          </div>
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isCompleted = step > s.id;
            const isCurrent = step === s.id;
            
            return (
              <div key={s.id} className="relative z-10 flex flex-col items-center gap-2 bg-card px-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${
                  isCompleted ? 'bg-[#ABC270] border-[#ABC270] text-[#473C33]' : 
                  isCurrent ? 'border-[#ABC270] text-[#473C33] dark:text-[#ABC270] bg-background ring-4 ring-[#ABC270]/15' : 
                  'border-muted bg-background text-muted-foreground'
                }`}>
                  {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                </div>
                <span className={`text-xs font-semibold text-center ${isCurrent || isCompleted ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs p-5 sm:p-6">
        <Form {...form}>
          <form onSubmit={(e) => e.preventDefault()} className="space-y-6">
            
            {/* STEP 1: MADRASSA & MANAGER DETAILS */}
            <div className={step === 1 ? 'space-y-8' : 'hidden'}>
              <div>
                <h3 className="text-lg sm:text-xl font-bold mb-1 flex items-center gap-2 text-[#473C33] dark:text-[#F5F3EF]">
                  <Building2 className="w-5 h-5 text-[#8aa44d]" /> Step 1: Madrassa Details
                </h3>
                <p className="text-xs text-muted-foreground mb-5">Enter the institution&apos;s address, contact details, and board.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Madrassa Name</FormLabel>
                        <FormControl><Input placeholder="e.g. Al-Noor Islamic Academy" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="board"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Board Assignment</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select board" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {isLoadingBoards ? (
                              <SelectItem value="loading" disabled>Loading boards...</SelectItem>
                            ) : boards.length === 0 ? (
                              <SelectItem value="none" disabled>No boards found</SelectItem>
                            ) : (
                              boards.map(b => (
                                <SelectItem key={b.id} value={b.code}>{b.name}</SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        <div className="bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 p-2 rounded-lg flex items-start gap-2 text-xs mt-1 border border-amber-200 dark:border-amber-800">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <p>Board cannot be changed later without Super Admin assistance.</p>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Institution Email</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="contact@alnoor.edu"
                            type="email"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              if (sameAsInstitution) {
                                form.setValue("managerEmail", e.target.value);
                              }
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="contactNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="+91 98765 43210"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              if (sameAsInstitution) {
                                form.setValue("managerMobile", e.target.value);
                              }
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="addressLine1"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Address Line 1</FormLabel>
                        <FormControl>
                          <Input placeholder="Street address, building name..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>City / Place</FormLabel>
                        <FormControl>
                          <Input placeholder="City or town" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="state"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>State</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select state" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="max-h-64">
                            {INDIAN_STATES.map((st) => (
                              <SelectItem key={st} value={st}>
                                {st}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="pincode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pincode</FormLabel>
                        <FormControl>
                          <Input placeholder="Pincode" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Integrated Manager Account Section */}
              <div className="pt-6 border-t border-border/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h4 className="text-base font-bold flex items-center gap-2 text-[#473C33] dark:text-[#F5F3EF]">
                      <User className="w-4 h-4 text-[#8aa44d]" /> Manager Login Details
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Creates the first Management login account for this madrassa.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none bg-muted/40 border border-border/60 rounded-xl px-3 py-2">
                    <Checkbox
                      checked={sameAsInstitution}
                      onCheckedChange={(checked) => {
                        const isSame = Boolean(checked);
                        setSameAsInstitution(isSame);
                        if (isSame) {
                          form.setValue("managerEmail", form.getValues("email") || "", { shouldValidate: true });
                          form.setValue("managerMobile", form.getValues("contactNumber") || "", { shouldValidate: true });
                        }
                      }}
                    />
                    Same email &amp; phone as institution
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="managerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager Name</FormLabel>
                        <FormControl><Input placeholder="e.g. Ahmed Hassan" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="managerEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager Login Email</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="manager@example.com"
                            type="email"
                            disabled={sameAsInstitution}
                            className={sameAsInstitution ? "bg-muted" : ""}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="managerMobile"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager Mobile</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="+91 98765 43210"
                            disabled={sameAsInstitution}
                            className={sameAsInstitution ? "bg-muted" : ""}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
            </div>

            {/* STEP 2: SUBSCRIPTION PLAN */}
            <div className={step === 2 ? 'block' : 'hidden'}>
              <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-primary" /> Step 2: Subscription Plan
              </h3>
              
              {isLoadingPlans ? (
                <div className="py-8 text-center text-muted-foreground">Loading plans...</div>
              ) : plans.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">No subscription plans found. Please configure them in Settings.</div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {plans.map((plan) => {
                      const isSelected = form.watch("subscriptionPlan") === plan.name;
                      return (
                        <div 
                          key={plan.id}
                          className={`border rounded-lg p-4 cursor-pointer transition-all ${isSelected ? 'border-primary ring-2 ring-primary/20 bg-primary/5' : 'hover:border-primary/50'}`}
                          onClick={() => {
                            form.setValue("subscriptionPlan", plan.name);
                            form.setValue("paymentAmount", plan.amount ?? 0);
                            if (plan.isTrial) {
                              const d = new Date();
                              d.setDate(d.getDate() + (plan.trialDays || 30));
                              form.setValue("subscriptionExpiry", d);
                            } else {
                              // Default to 1 year for paid plans initially
                              const d = new Date();
                              d.setFullYear(d.getFullYear() + 1);
                              form.setValue("subscriptionExpiry", d);
                            }
                          }}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <h4 className="font-semibold">{plan.name} {plan.isTrial && <span className="ml-2 text-xs bg-muted px-2 py-0.5 rounded-full">Trial</span>}</h4>
                            <span className="text-lg font-bold">₹{plan.amount}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-4">
                            {plan.studentLimit === 'Unlimited' ? 'Unlimited students' : `Up to ${plan.studentLimit} students`}
                          </p>
                          {isSelected && (
                            <div className="mt-2 text-sm text-primary flex items-center gap-1 font-medium">
                              <CheckCircle2 className="w-4 h-4" /> Selected
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  
                  {form.formState.errors.subscriptionPlan && (
                    <p className="text-sm text-destructive">{form.formState.errors.subscriptionPlan.message}</p>
                  )}

                  {selectedPlan && (
                    <div className="mt-6 pt-6 border-t space-y-6">
                      <FormField
                        control={form.control}
                        name="subscriptionExpiry"
                        render={({ field }) => (
                          <FormItem className="max-w-xs">
                            <FormLabel>Expiry Date</FormLabel>
                            <FormControl>
                              <Input 
                                type="date"
                                disabled={selectedPlan.isTrial}
                                value={field.value ? format(field.value, "yyyy-MM-dd") : ""}
                                onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                                className={selectedPlan.isTrial ? "bg-muted" : ""}
                              />
                            </FormControl>
                            {selectedPlan.isTrial && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Trial expiry is locked to {selectedPlan.trialDays || 30} days automatically.
                              </p>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <div className="rounded-lg border bg-muted/30 p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-semibold text-sm flex items-center gap-2">
                            <Wallet className="w-4 h-4 text-primary" /> Onboarding Payment (Finance)
                          </h4>
                          {Number(form.watch("paymentAmount") || 0) > 0 && (
                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-full">
                              Auto-recorded in Finance
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <FormField
                            control={form.control}
                            name="paymentAmount"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Amount (₹)</FormLabel>
                                <FormControl>
                                  <Input
                                    type="number"
                                    min={0}
                                    placeholder="0"
                                    value={field.value ?? 0}
                                    onChange={(e) => field.onChange(e.target.value)}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          {Number(form.watch("paymentAmount") || 0) > 0 && (
                            <>
                              <FormField
                                control={form.control}
                                name="paymentStatus"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Payment Status</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="Select status" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="PAID">Paid Now</SelectItem>
                                        <SelectItem value="PENDING">Pending (Pay Later)</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {form.watch("paymentStatus") === "PAID" && (
                                <FormField
                                  control={form.control}
                                  name="paymentMethod"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Payment Method</FormLabel>
                                      <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                          <SelectTrigger>
                                            <SelectValue placeholder="Select method" />
                                          </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                          <SelectItem value="UPI">UPI</SelectItem>
                                          <SelectItem value="BANK">Bank Transfer</SelectItem>
                                          <SelectItem value="CASH">Cash</SelectItem>
                                          <SelectItem value="OTHER">Other</SelectItem>
                                        </SelectContent>
                                      </Select>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              )}
                            </>
                          )}
                        </div>

                        {Number(form.watch("paymentAmount") || 0) > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <FormField
                              control={form.control}
                              name="paymentReference"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Reference / Transaction ID (Optional)</FormLabel>
                                  <FormControl>
                                    <Input placeholder="e.g. UTR / Receipt #" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control}
                              name="paymentNotes"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Payment Notes (Optional)</FormLabel>
                                  <FormControl>
                                    <Input placeholder="Initial onboarding payment" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            Amount is ₹0 (Free / Trial). No payment entry will be added to Finance unless an amount greater than ₹0 is entered.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* STEP 3: REVIEW & SUBMIT */}
            <div className={step === 3 ? 'block' : 'hidden'}>
              <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#8aa44d]" /> Step 3: Review &amp; Create
              </h3>
              
              <div className="space-y-6">
                <div className="bg-muted/50 p-4 sm:p-5 rounded-lg border border-border/50">
                  <h4 className="font-medium mb-3 pb-2 border-b">Madrassa Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-sm">
                    <p className="text-muted-foreground">Name:</p>
                    <p className="font-medium sm:text-right">{form.getValues().name}</p>
                    <p className="text-muted-foreground">Board:</p>
                    <p className="font-medium sm:text-right">{form.getValues().board}</p>
                    <p className="text-muted-foreground">Phone:</p>
                    <p className="sm:text-right">{form.getValues().contactNumber}</p>
                    <p className="text-muted-foreground">Email:</p>
                    <p className="break-all sm:text-right">{form.getValues().email}</p>
                    <p className="text-muted-foreground">Address:</p>
                    <p className="sm:text-right">{form.getValues().addressLine1}, {form.getValues().city}, {form.getValues().state} {form.getValues().pincode}</p>
                  </div>
                </div>

                <div className="bg-muted/50 p-4 sm:p-5 rounded-lg border border-border/50">
                  <h4 className="font-medium mb-3 pb-2 border-b">Subscription & Payment</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-sm">
                    <p className="text-muted-foreground">Plan:</p>
                    <p className="font-medium capitalize sm:text-right">{form.getValues().subscriptionPlan?.toLowerCase()}</p>
                    <p className="text-muted-foreground">Expiry Date:</p>
                    <p className="sm:text-right">{form.getValues().subscriptionExpiry ? format(form.getValues().subscriptionExpiry, 'dd/MM/yyyy') : 'N/A'}</p>
                    <p className="text-muted-foreground">Onboarding Amount:</p>
                    <p className="font-semibold sm:text-right">₹{Number(form.getValues().paymentAmount || 0).toLocaleString()}</p>
                    {Number(form.getValues().paymentAmount || 0) > 0 && (
                      <>
                        <p className="text-muted-foreground">Payment Status:</p>
                        <p className="font-medium sm:text-right">
                          {form.getValues().paymentStatus === "PENDING"
                            ? "Pending (Due in 7 days)"
                            : `Paid via ${form.getValues().paymentMethod}`}
                        </p>
                        {form.getValues().paymentReference && (
                          <>
                            <p className="text-muted-foreground">Reference #:</p>
                            <p className="sm:text-right">{form.getValues().paymentReference}</p>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="bg-muted/50 p-4 sm:p-5 rounded-lg border border-border/50">
                  <h4 className="font-medium mb-3 pb-2 border-b">Manager Account</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-sm">
                    <p className="text-muted-foreground">Name:</p>
                    <p className="font-medium sm:text-right">{form.getValues().managerName}</p>
                    <p className="text-muted-foreground">Email:</p>
                    <p className="break-all sm:text-right">{form.getValues().managerEmail}</p>
                    <p className="text-muted-foreground">Mobile:</p>
                    <p className="sm:text-right">{form.getValues().managerMobile}</p>
                  </div>
                </div>
              </div>

              {isSubmitting && (
                <div className="mt-6 flex flex-col items-center justify-center p-6 bg-muted/30 rounded-lg border border-border/50">
                  <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p className="text-sm font-medium">Provisioning tenant & generating credentials...</p>
                  <p className="text-xs text-muted-foreground mt-1">This may take a few seconds.</p>
                </div>
              )}
            </div>

            {/* NAVIGATION BUTTONS */}
            <div className="flex flex-col-reverse sm:flex-row justify-between gap-3 pt-6 border-t mt-8">
              <Button 
                variant="outline" 
                type="button" 
                onClick={handleBack}
                disabled={step === 1 || isSubmitting}
                className="w-full sm:w-auto"
              >
                Back
              </Button>

              {step < 3 ? (
                <Button
                  type="button"
                  onClick={handleNext}
                  className="w-full sm:w-auto bg-[#ABC270] hover:bg-[#9ab25e] text-[#473C33] font-semibold rounded-xl"
                >
                  Next Step
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={isSubmitting}
                  className="w-full sm:w-auto bg-[#ABC270] hover:bg-[#9ab25e] text-[#473C33] font-semibold rounded-xl"
                >
                  {isSubmitting ? "Creating..." : "Confirm & Create Madrassa"}
                  {!isSubmitting && <Save className="w-4 h-4 ml-2" />}
                </Button>
              )}
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
