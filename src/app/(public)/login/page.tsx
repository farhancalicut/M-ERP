"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { authService } from "@/features/auth/services/authService";
import { AppError } from "@/lib/errors/AppError";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import Image from "next/image";
import { Eye, EyeOff, Lock, User, Sparkles, ArrowRight, ShieldCheck, CheckCircle2, RefreshCw } from "lucide-react";
import {
  ParentOnboardingWizard,
  PendingParentOnboardingInfo,
} from "@/features/auth/components/ParentOnboardingWizard";
import { PendingUser } from "@/types/schema";

// [DEMO] Remove this block to disable demo role login panel
const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const DemoRoleLoginPanel = IS_DEMO_MODE
  ? dynamic(() => import("@/demo/components/DemoRoleLoginPanel").then((m) => m.DemoRoleLoginPanel), { ssr: false })
  : null;

const loginSchema = z.object({
  email: z.string().min(1, "Please enter your email or User ID"),
  password: z.string().min(1, "Please enter your password"),
});

const activationSchema = z.object({
  personalEmail: z.string().email("Please enter a valid App Login Email ID"),
  newPassword: z.string().min(6, "New password must be at least 6 characters long"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export default function LoginPage() {
  const [error, setError] = useState("");
  const [errorRefCode, setErrorRefCode] = useState("");
  const [resettingCache, setResettingCache] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [activationData, setActivationData] = useState<{ email: string; tempPassword: string } | null>(null);
  const [parentOnboarding, setParentOnboarding] = useState<PendingParentOnboardingInfo | null>(null);
  const [activationError, setActivationError] = useState("");
  
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const activationForm = useForm<z.infer<typeof activationSchema>>({
    resolver: zodResolver(activationSchema),
    defaultValues: {
      personalEmail: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function handleResetAppCache() {
    if (resettingCache || typeof window === "undefined") return;
    setResettingCache(true);
    try {
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      }
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
      }
      try {
        Object.keys(sessionStorage).forEach((key) => {
          if (key.startsWith("hikma_startup_")) {
            sessionStorage.removeItem(key);
          }
        });
      } catch {
        // ignore storage errors
      }
    } finally {
      window.location.replace(`/login?refresh=${Date.now()}`);
    }
  }

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    setError("");
    setErrorRefCode("");
    try {
      await authService.login(values);
      // AuthProvider handles redirect automatically when state updates
    } catch (err: any) {
      if (err.code === 'auth/requires-new-password') {
        const pendingUser = err.pendingUser as PendingUser | undefined;
        const needsParentOnboardingWizard =
          pendingUser?.role === "PARENT" &&
          (pendingUser.profileCompleted === false ||
            (Array.isArray(pendingUser.childrenPreview) && pendingUser.childrenPreview.length > 0));

        if (needsParentOnboardingWizard && pendingUser) {
          setParentOnboarding({
            pendingDocId: err.email,
            temporaryPassword: err.temporaryPassword,
            mobile: pendingUser.mobile,
            initialFatherName:
              pendingUser.name && !pendingUser.name.startsWith("Parent (")
                ? pendingUser.name
                : "",
            childrenPreview: pendingUser.childrenPreview || [],
          });
          return;
        }
        const rawPrefillEmail =
          pendingUser?.email || (typeof err.email === "string" ? err.email : "");
        const prefillEmail =
          rawPrefillEmail.includes("@") && !rawPrefillEmail.endsWith(".local")
            ? rawPrefillEmail
            : "";
        activationForm.reset({
          personalEmail: prefillEmail,
          newPassword: "",
          confirmPassword: "",
        });
        setActivationError("");
        setActivationData({ email: err.email, tempPassword: err.temporaryPassword });
        return;
      }
      
      if (err instanceof AppError) {
        setError(err.message);
        const refCode = (err as AppError & { refCode?: string }).refCode;
        setErrorRefCode(refCode || "");
      } else {
        setError("Incorrect email, User ID, or password. Please verify and try again.");
        const rawCode = typeof err?.code === "string" ? err.code : "";
        setErrorRefCode(rawCode);
      }
    }
  }

  async function onActivationSubmit(values: z.infer<typeof activationSchema>) {
    if (!activationData) return;
    setActivationError("");
    
    try {
      await authService.firstLogin({
        email: activationData.email,
        personalEmail: values.personalEmail,
        temporaryPassword: activationData.tempPassword,
        newPassword: values.newPassword
      });
      // AuthProvider will automatically redirect to dashboard on successful login
    } catch (err: unknown) {
      if (err instanceof AppError) {
        setActivationError(err.message);
      } else {
        setActivationError("Could not activate account. Please try again or ask your administrator.");
      }
    }
  }

  if (parentOnboarding) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#F5F3EF] dark:bg-background p-4 sm:p-6 transition-colors">
        <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-lg h-72 bg-[#FEC868]/15 blur-3xl pointer-events-none rounded-full" />
        <div className="fixed bottom-0 right-1/4 w-80 h-80 bg-[#ABC270]/15 blur-3xl pointer-events-none rounded-full" />
        <div className="w-full relative z-10 py-6">
          <ParentOnboardingWizard
            mode="activation"
            pendingInfo={parentOnboarding}
            onCancelActivation={() => setParentOnboarding(null)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-[#F5F3EF] dark:bg-background p-4 sm:p-6 transition-colors">
      {/* Decorative Warm Ambient Glows */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-lg h-72 bg-[#FEC868]/15 blur-3xl pointer-events-none rounded-full" />
      <div className="fixed bottom-0 right-1/4 w-80 h-80 bg-[#ABC270]/15 blur-3xl pointer-events-none rounded-full" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Brand Card Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white shadow-md border border-[#E3DED4] p-1.5 overflow-hidden">
            <Image
              src="/logo.png"
              alt="HikmaERP Logo"
              width={64}
              height={64}
              className="w-full h-full object-contain rounded-xl"
              priority
            />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#473C33] dark:text-foreground">
              HikmaERP
            </h1>
            <p className="text-xs sm:text-sm font-medium text-muted-foreground mt-1 max-w-sm mx-auto">
              An Integrated ERP Solution for Educational Institutions
            </p>
          </div>
        </div>

        {/* [DEMO] Remove DemoRoleLoginPanel to remove demo login cards */}
        {DemoRoleLoginPanel && <DemoRoleLoginPanel />}

        {/* Main Sign In Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E3DED4] dark:border-border bg-card shadow-sm p-6 sm:p-8 space-y-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Email / User ID */}
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-bold uppercase tracking-wider text-[#473C33] dark:text-foreground">
                      Email or User ID
                    </FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                          type="text"
                          autoComplete="username"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="e.g. name@school.com or TCH001"
                          className="pl-10 h-11 rounded-xl border-[#E3DED4] dark:border-border bg-background text-sm font-medium focus-visible:ring-[#ABC270]"
                          {...field}
                        />
                      </div>
                    </FormControl>
                    <FormMessage className="text-xs font-medium text-destructive" />
                  </FormItem>
                )}
              />

              {/* Password */}
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <FormLabel className="text-xs font-bold uppercase tracking-wider text-[#473C33] dark:text-foreground">
                        Password
                      </FormLabel>
                      <Link 
                        href="/forgot-password" 
                        className="text-xs font-semibold text-[#473C33] dark:text-[#ABC270] hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <FormControl>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
                        <Input
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="Enter your password"
                          className="pl-10 pr-10 h-11 rounded-xl border-[#E3DED4] dark:border-border bg-background text-sm font-medium focus-visible:ring-[#ABC270]"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground p-0.5 rounded-md"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-xs font-medium text-destructive" />
                  </FormItem>
                )}
              />

              {/* Error Message Box */}
              {error && (
                <div className="text-xs font-semibold text-destructive p-3 bg-destructive/10 rounded-xl border border-destructive/20 text-center animate-in fade-in space-y-1">
                  <p>{error}</p>
                  {errorRefCode && (
                    <p className="text-[10px] font-mono opacity-80">Ref: {errorRefCode}</p>
                  )}
                </div>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={form.formState.isSubmitting}
                className="w-full h-11 rounded-xl bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold text-sm shadow-xs transition-all mt-2"
              >
                {form.formState.isSubmitting ? (
                  "Signing in..."
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </span>
                )}
              </Button>
            </form>
          </Form>

          {/* Institutional Trust Note + PWA Recovery */}
          <div className="pt-3 border-t border-[#E3DED4]/60 dark:border-border/60 text-center space-y-2">
            <p className="text-[11px] text-muted-foreground font-medium flex items-center justify-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#ABC270]" />
              Multi-tenant School Enterprise Platform
            </p>
            <button
              type="button"
              onClick={handleResetAppCache}
              disabled={resettingCache}
              className="inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2 disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${resettingCache ? "animate-spin" : ""}`} />
              {resettingCache ? "Refreshing app..." : "Having trouble in the app? Reset App Cache"}
            </button>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-center text-xs text-muted-foreground font-medium">
          Need an account? Contact your madrassa office or administrator.
        </p>
      </div>

      {/* Account Activation Dialog (First-time password change) */}
      <Dialog open={!!activationData} onOpenChange={(open) => !open && setActivationData(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl sm:rounded-3xl p-6 border-[#E3DED4] dark:border-border bg-card">
          <DialogHeader className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5 text-[#ABC270]" />
            </div>
            <DialogTitle className="text-xl font-bold text-foreground">
              Activate Your Account
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground font-medium">
              You logged in with a temporary password. Confirm or update your App Login Email ID and set a permanent password to finish activating your account.
            </DialogDescription>
          </DialogHeader>

          <Form {...activationForm}>
            <form onSubmit={activationForm.handleSubmit(onActivationSubmit)} className="space-y-4 pt-2">
              <FormField
                control={activationForm.control}
                name="personalEmail"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-bold text-foreground">App Login Email ID</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="you@gmail.com"
                        className="h-10 rounded-xl border-[#E3DED4] dark:border-border"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs font-medium text-destructive" />
                  </FormItem>
                )}
              />

              <FormField
                control={activationForm.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-bold text-foreground">New Permanent Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input
                          type={showNewPassword ? "text" : "password"}
                          placeholder="At least 6 characters"
                          className="h-10 rounded-xl pr-10 border-[#E3DED4] dark:border-border"
                          {...field}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage className="text-xs font-medium text-destructive" />
                  </FormItem>
                )}
              />

              <FormField
                control={activationForm.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <FormLabel className="text-xs font-bold text-foreground">Confirm New Password</FormLabel>
                    <FormControl>
                      <Input
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Re-enter your new password"
                        className="h-10 rounded-xl border-[#E3DED4] dark:border-border"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs font-medium text-destructive" />
                  </FormItem>
                )}
              />

              {activationError && (
                <div className="text-xs font-semibold text-destructive p-3 bg-destructive/10 rounded-xl border border-destructive/20 text-center">
                  {activationError}
                </div>
              )}

              <DialogFooter className="gap-2 pt-2 sm:gap-0">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setActivationData(null)}
                  className="rounded-xl border-border h-10 font-medium"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={activationForm.formState.isSubmitting}
                  className="rounded-xl bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold h-10"
                >
                  {activationForm.formState.isSubmitting ? "Activating..." : "Save & Continue"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
