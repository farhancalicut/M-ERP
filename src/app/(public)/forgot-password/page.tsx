"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ShieldQuestion, PhoneCall, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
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
            <p className="text-sm font-medium text-muted-foreground mt-1">
              Instructions for recovering account access
            </p>
          </div>
        </div>

        {/* Informational Guidance Card */}
        <div className="rounded-2xl sm:rounded-3xl border border-[#E3DED4] dark:border-border bg-card shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] flex items-center justify-center">
              <ShieldQuestion className="w-6 h-6 text-[#473C33] dark:text-[#FEC868]" />
            </div>
            <h2 className="text-base font-bold text-foreground">
              Contact Your Institution Admin
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground font-medium leading-relaxed">
              For security reasons, password resets are handled directly by your Madrassa Administrator or Principal.
            </p>
          </div>

          <div className="space-y-3 bg-[#F5F3EF] dark:bg-muted/40 p-4 rounded-xl border border-[#E3DED4] dark:border-border/60">
            <div className="flex items-start gap-3">
              <Building2 className="w-4 h-4 text-[#ABC270] shrink-0 mt-0.5" />
              <div className="text-xs text-foreground font-medium">
                <span className="font-bold">Visit or Call the Office:</span> Request a temporary reset password for your account.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PhoneCall className="w-4 h-4 text-[#ABC270] shrink-0 mt-0.5" />
              <div className="text-xs text-foreground font-medium">
                <span className="font-bold">First-Time Login:</span> Once generated, use the temporary password to sign in and set your new permanent password.
              </div>
            </div>
          </div>

          <Button asChild className="w-full h-11 rounded-xl bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold text-sm shadow-xs transition-all">
            <Link href="/login" className="flex items-center justify-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </Link>
          </Button>
        </div>

        <p className="text-center text-xs text-muted-foreground font-medium">
          HikmaERP · An Integrated ERP Solution for Educational Institutions
        </p>
      </div>
    </div>
  );
}
