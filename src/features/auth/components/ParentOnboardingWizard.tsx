"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { doc, serverTimestamp, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { toast } from "sonner";

import { db } from "@/lib/firebase/firestore";
import { authService } from "@/features/auth/services/authService";
import { Parent, Student } from "@/features/students/types";
import { Gender } from "@/types/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface PendingParentOnboardingInfo {
  pendingDocId: string;
  temporaryPassword: string;
  mobile?: string | undefined;
  initialFatherName?: string | undefined;
  childrenPreview: { studentId: string; name: string; className?: string | undefined }[];
}

interface ChildFormState {
  studentId: string;
  name: string;
  className?: string | undefined;
  gender: "" | Gender;
  dob: string;
  bloodGroup: string;
  medicalNotes: string;
}

interface ParentOnboardingWizardProps {
  mode: "activation" | "existing-auth";
  pendingInfo?: PendingParentOnboardingInfo | undefined;
  onCancelActivation?: (() => void) | undefined;
  existingParent?: Parent | null | undefined;
  existingStudents?: Student[] | undefined;
  authUid?: string | undefined;
  onCompleted?: (() => void | Promise<void>) | undefined;
}

export function ParentOnboardingWizard({
  mode,
  pendingInfo,
  onCancelActivation,
  existingParent,
  existingStudents = [],
  authUid,
  onCompleted,
}: ParentOnboardingWizardProps) {
  const todayStr = new Date().toISOString().split("T")[0]!;

  const needsParentDetails =
    mode === "activation" || !existingParent || existingParent.profileCompleted === false;

  const targetChildren = useMemo(() => {
    if (mode === "activation") {
      return (pendingInfo?.childrenPreview || []).map((c) => ({
        studentId: c.studentId,
        name: c.name,
        className: c.className,
        gender: "" as "" | Gender,
        dob: "",
        bloodGroup: "",
        medicalNotes: "",
      }));
    }
    return existingStudents
      .filter((s) => s.profileCompleted === false)
      .map((s) => ({
        studentId: s.studentId,
        name: s.name,
        className: s.className,
        gender: (s.gender || "") as "" | Gender,
        dob: s.dob?.toDate ? s.dob.toDate().toISOString().split("T")[0]! : "",
        bloodGroup: s.bloodGroup || "",
        medicalNotes: s.medicalNotes || "",
      }));
  }, [mode, pendingInfo, existingStudents]);

  const [step, setStep] = useState<number>(needsParentDetails ? 1 : 2);
  const [fatherName, setFatherName] = useState<string>(
    mode === "activation"
      ? pendingInfo?.initialFatherName || ""
      : existingParent?.fatherName || ""
  );
  const [motherName, setMotherName] = useState<string>(
    mode === "existing-auth" ? existingParent?.motherName || "" : ""
  );
  const [address, setAddress] = useState<string>(
    mode === "existing-auth" ? existingParent?.address || "" : ""
  );

  const [childrenForm, setChildrenForm] = useState<ChildFormState[]>(targetChildren);
  const [email, setEmail] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const totalSteps = mode === "activation" ? 3 : needsParentDetails ? 2 : 1;
  const displayStep =
    mode === "activation" ? step : needsParentDetails ? step : 1;

  const updateChild = (studentId: string, patch: Partial<ChildFormState>) => {
    setChildrenForm((prev) =>
      prev.map((c) => (c.studentId === studentId ? { ...c, ...patch } : c))
    );
  };

  const validateParentStep = () => {
    if (!fatherName.trim()) return "Please enter Father's Name.";
    if (!motherName.trim()) return "Please enter Mother's Name.";
    if (address.trim().length < 5) return "Please enter full home address.";
    return null;
  };

  const validateChildrenStep = () => {
    for (const c of childrenForm) {
      if (!c.gender) return `Please select Gender for ${c.name}.`;
      if (!c.dob) return `Please enter Date of Birth for ${c.name}.`;
      const dobDate = new Date(c.dob);
      if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
        return `Please enter a valid Date of Birth for ${c.name}.`;
      }
    }
    return null;
  };

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1) {
      const err = validateParentStep();
      if (err) {
        setErrorMsg(err);
        return;
      }
      if (childrenForm.length === 0 && mode === "activation") {
        setStep(3);
      } else {
        setStep(2);
      }
      return;
    }

    if (step === 2) {
      const err = validateChildrenStep();
      if (err) {
        setErrorMsg(err);
        return;
      }
      if (mode === "activation") {
        setStep(3);
      }
    }
  };

  const handleBack = () => {
    setErrorMsg("");
    if (step === 3 && childrenForm.length === 0) {
      setStep(1);
    } else if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (needsParentDetails) {
      const pErr = validateParentStep();
      if (pErr) {
        setErrorMsg(pErr);
        setStep(1);
        return;
      }
    }

    const cErr = validateChildrenStep();
    if (cErr) {
      setErrorMsg(cErr);
      setStep(2);
      return;
    }

    if (mode === "activation") {
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setErrorMsg("Please enter a valid email address.");
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg("Password must be at least 6 characters long.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg("Passwords do not match.");
        return;
      }
      if (!pendingInfo) return;

      setSubmitting(true);
      try {
        await authService.completeParentOnboardingAndActivate({
          pendingDocId: pendingInfo.pendingDocId,
          temporaryPassword: pendingInfo.temporaryPassword,
          personalEmail: email.trim(),
          newPassword,
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          address: address.trim(),
          childrenDetails: childrenForm.map((c) => ({
            studentId: c.studentId,
            gender: c.gender as Gender,
            dob: new Date(c.dob),
            ...(c.bloodGroup.trim() ? { bloodGroup: c.bloodGroup.trim() } : {}),
            ...(c.medicalNotes.trim() ? { medicalNotes: c.medicalNotes.trim() } : {}),
          })),
        });
        toast.success("Profile completed and permanent account created!");
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to complete profile setup."
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Existing authenticated parent mode
    if (!authUid) return;
    setSubmitting(true);
    try {
      const resolvedAddress = address.trim() || existingParent?.address || "";

      if (existingParent && existingParent.profileCompleted === false) {
        await updateDoc(doc(db, "parents", existingParent.parentId), {
          fatherName: fatherName.trim(),
          motherName: motherName.trim(),
          address: resolvedAddress,
          profileCompleted: true,
          updatedAt: serverTimestamp(),
          updatedBy: authUid,
        });
      }

      if (childrenForm.length > 0) {
        const batch = writeBatch(db);
        childrenForm.forEach((child) => {
          batch.update(doc(db, "students", child.studentId), {
            gender: child.gender as Gender,
            dob: Timestamp.fromDate(new Date(child.dob)),
            ...(resolvedAddress ? { address: resolvedAddress } : {}),
            ...(child.bloodGroup.trim() ? { bloodGroup: child.bloodGroup.trim() } : {}),
            ...(child.medicalNotes.trim() ? { medicalNotes: child.medicalNotes.trim() } : {}),
            profileCompleted: true,
            updatedAt: serverTimestamp(),
            updatedBy: authUid,
          });
        });
        await batch.commit();
      }

      toast.success("Profile completed successfully!");
      if (onCompleted) await onCompleted();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save profile. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isFinalStep =
    (mode === "activation" && step === 3) ||
    (mode === "existing-auth" && (step === 2 || (step === 1 && childrenForm.length === 0)));

  return (
    <div className="w-full max-w-xl mx-auto">
      <Card className="rounded-2xl sm:rounded-3xl border-[#E3DED4] dark:border-border bg-card shadow-lg overflow-hidden">
        <CardHeader className="bg-muted/30 border-b border-border/60 p-5 sm:p-6 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5A7224] dark:text-[#ABC270]">
              <ShieldCheck className="h-4 w-4" />
              <span>Required Profile Setup</span>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              Step {displayStep} of {totalSteps}
            </span>
          </div>
          <CardTitle className="text-xl font-bold text-foreground">
            {step === 1
              ? "Parent & Home Details"
              : step === 2
                ? "Student Information"
                : "Create Permanent Login"}
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {step === 1
              ? "Please enter parent names and home address to continue."
              : step === 2
                ? "Fill the remaining details for your child(ren)."
                : "Enter your email and set a permanent password for future logins."}
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleFinalSubmit}>
          <CardContent className="p-5 sm:p-6 space-y-4">
            {step === 1 && (
              <div className="space-y-4">
                {(pendingInfo?.mobile || existingParent?.mobile) && (
                  <div className="p-3 rounded-xl bg-muted/40 border border-border text-xs flex items-center justify-between">
                    <span className="text-muted-foreground font-medium">Registered Mobile</span>
                    <span className="font-mono font-bold text-foreground">
                      {pendingInfo?.mobile || existingParent?.mobile}
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-father">
                    Father&apos;s Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="wiz-father"
                    placeholder="Enter father's full name"
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-mother">
                    Mother&apos;s Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="wiz-mother"
                    placeholder="Enter mother's full name"
                    value={motherName}
                    onChange={(e) => setMotherName(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-address">
                    Home Address <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="wiz-address"
                    rows={3}
                    placeholder="House name, street, town..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                {childrenForm.map((child, idx) => (
                  <div
                    key={child.studentId}
                    className="p-4 rounded-2xl border border-border bg-muted/20 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270] flex items-center justify-center">
                          <GraduationCap className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-foreground">{child.name}</p>
                          {child.className && (
                            <p className="text-[11px] text-muted-foreground">{child.className}</p>
                          )}
                        </div>
                      </div>
                      {childrenForm.length > 1 && (
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          Child {idx + 1}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>
                          Gender <span className="text-red-500">*</span>
                        </Label>
                        <Select
                          value={child.gender}
                          onValueChange={(v) =>
                            updateChild(child.studentId, { gender: v as Gender })
                          }
                        >
                          <SelectTrigger className="h-10 rounded-xl bg-background">
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="MALE">Male</SelectItem>
                            <SelectItem value="FEMALE">Female</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>
                          Date of Birth <span className="text-red-500">*</span>
                        </Label>
                        <Input
                          type="date"
                          max={todayStr}
                          value={child.dob}
                          onChange={(e) =>
                            updateChild(child.studentId, { dob: e.target.value })
                          }
                          className="h-10 rounded-xl bg-background"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label>Blood Group (Optional)</Label>
                        <Select
                          value={child.bloodGroup || "NOT_SPECIFIED"}
                          onValueChange={(v) =>
                            updateChild(child.studentId, {
                              bloodGroup: v === "NOT_SPECIFIED" ? "" : v,
                            })
                          }
                        >
                          <SelectTrigger className="h-10 rounded-xl bg-background">
                            <SelectValue placeholder="Select blood group" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NOT_SPECIFIED">Not Specified</SelectItem>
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
                      </div>

                      <div className="space-y-1.5">
                        <Label>Medical Notes (Optional)</Label>
                        <Input
                          placeholder="Allergies, etc."
                          value={child.medicalNotes}
                          onChange={(e) =>
                            updateChild(child.studentId, { medicalNotes: e.target.value })
                          }
                          className="h-10 rounded-xl bg-background"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {step === 3 && mode === "activation" && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-[#ABC270]/15 border border-[#ABC270]/35 text-xs text-foreground flex items-start gap-2">
                  <UserCheck className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0 mt-0.5" />
                  <span>
                    This email and password will become your permanent login. Your temporary login will be removed automatically.
                  </span>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-email">
                    Email Address <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="wiz-email"
                    type="email"
                    placeholder="parent@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-pass">
                    New Permanent Password <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="wiz-pass"
                      type={showPassword ? "text" : "password"}
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-10 rounded-xl pl-10 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-confirm">
                    Confirm Password <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="wiz-confirm"
                    type={showPassword ? "text" : "password"}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="text-xs font-semibold text-destructive p-3 bg-destructive/10 rounded-xl border border-destructive/20 text-center">
                {errorMsg}
              </div>
            )}
          </CardContent>

          <CardFooter className="p-5 sm:p-6 pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/15">
            <div>
              {step > (needsParentDetails ? 1 : 2) ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={submitting}
                  className="rounded-xl h-10"
                >
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Back
                </Button>
              ) : mode === "activation" && onCancelActivation ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onCancelActivation}
                  disabled={submitting}
                  className="rounded-xl h-10 text-muted-foreground"
                >
                  Back to Login
                </Button>
              ) : null}
            </div>

            {!isFinalStep ? (
              <Button
                type="button"
                onClick={handleNext}
                className="rounded-xl h-10 px-5 bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold"
              >
                Next
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl h-10 px-5 bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    {mode === "activation"
                      ? "Save Profile & Create Account"
                      : "Save Profile"}
                  </>
                )}
              </Button>
            )}
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
