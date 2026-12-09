"use client";

import React, { useState } from "react";
import {
  Award,
  BarChart3,
  CalendarCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Layers,
  Medal,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/stores/authStore";

const EVENTO_URL = "https://evento-fest.web.app/";
const CONTACT_DISPLAY = "99472 12784";
const CONTACT_TEL = "+919947212784";
const CONTACT_WHATSAPP = "https://wa.me/919947212784";

const FEST_CAPABILITIES = [
  {
    title: "Teams, Zones & Categories",
    description:
      "Organize student participants into houses, teams, and age/class sections such as Sub-Junior, Junior, Senior, and General.",
    icon: Users,
    accent: "bg-[#ABC270]/18 text-[#473C33] dark:text-[#ABC270]",
  },
  {
    title: "Stage & Off-Stage Item Setup",
    description:
      "Configure unlimited Musabaqah, arts, literary, and cultural competition items with per-team participant caps and rules.",
    icon: Layers,
    accent: "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868]",
  },
  {
    title: "Code Letters & Fair Judging",
    description:
      "Generate secret code letters for contestants, streamline judge scoring sheets, and prevent bias during evaluations.",
    icon: ClipboardCheck,
    accent: "bg-[#FDA769]/20 text-[#473C33] dark:text-[#FDA769]",
  },
  {
    title: "Live Scoreboard & Points Table",
    description:
      "Auto-calculate 1st/2nd/3rd places, grade points, live team standings, and Kalaprathibha / Championship rankings.",
    icon: Trophy,
    accent: "bg-[#ABC270]/18 text-[#473C33] dark:text-[#ABC270]",
  },
  {
    title: "Stage Scheduling & Call Sheets",
    description:
      "Build conflict-free stage timetables, green-room reporting lists, and event-day schedules for teachers and volunteers.",
    icon: CalendarCheck,
    accent: "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868]",
  },
  {
    title: "Results, Reports & Certificates",
    description:
      "Publish verified competition results instantaneously and generate official result summaries and participant records.",
    icon: BarChart3,
    accent: "bg-[#FDA769]/20 text-[#473C33] dark:text-[#FDA769]",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "Request Activation for Your Madrassa",
    detail: `Call or WhatsApp our Fest Support Desk on ${CONTACT_DISPLAY} to connect Evento Fest Management with your Hikma ERP institution.`,
  },
  {
    step: "2",
    title: "Open Your Dedicated Evento Workspace",
    detail: `Launch ${EVENTO_URL} anytime from this page to configure fest teams, competition items, judges, and stage schedules.`,
  },
  {
    step: "3",
    title: "Run Fests Live with Instant Scoreboards",
    detail:
      "Enter marks directly from stage panels, calculate grade & championship points automatically, and share live results cleanly.",
  },
];

export function FestManagementClient() {
  const { madrassa } = useAuthStore();
  const [copiedPhone, setCopiedPhone] = useState(false);

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_DISPLAY);
      setCopiedPhone(true);
      toast.success(`Copied ${CONTACT_DISPLAY}`);
      setTimeout(() => setCopiedPhone(false), 2000);
    } catch {
      toast.error("Could not copy number");
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <Badge className="bg-[#ABC270]/25 text-[#473C33] dark:text-[#ABC270] border-0 font-semibold">
              Hikma ERP Fest Suite
            </Badge>
            <Badge variant="outline" className="border-[#FEC868]/60 text-[#473C33] dark:text-[#FEC868] font-semibold">
              Powered by Evento
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Fest Management
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Complete arts, literary, and cultural competition management for{" "}
            {madrassa?.name || "your madrassa"} — integrated via Evento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            asChild
            variant="outline"
            className="rounded-xl h-10 px-4 font-semibold border-border"
          >
            <a href={`tel:${CONTACT_TEL}`}>
              <Phone className="mr-2 h-4 w-4 text-[#5A7224] dark:text-[#ABC270]" />
              Call {CONTACT_DISPLAY}
            </a>
          </Button>
          <Button
            asChild
            className="rounded-xl h-10 px-5 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs"
          >
            <a href={EVENTO_URL} target="_blank" rel="noopener noreferrer">
              Open Evento Portal
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>

      {/* Main Feature Hero Card */}
      <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#FEC868]/15 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-12 h-44 w-44 rounded-full bg-[#ABC270]/15 blur-2xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FEC868]/25 px-3.5 py-1 text-xs font-bold text-[#473C33] dark:text-[#FEC868]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Integrated Event &amp; Musabaqah Platform</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-snug">
              Manage Every Madrassa Arts Fest with{" "}
              <span className="text-[#5A7224] dark:text-[#ABC270]">Evento</span>
            </h2>

            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
              From team registration and secret code-letter allocation to stage scoring,
              auto grade calculation, and live points tables — <strong>Evento</strong> gives
              your institution a dedicated festival command center built alongside Hikma ERP.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85 bg-muted/60 rounded-xl px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#ABC270]" />
                Zero Manual Tallying
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85 bg-muted/60 rounded-xl px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#ABC270]" />
                Live Points Leaderboard
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground/85 bg-muted/60 rounded-xl px-3 py-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#ABC270]" />
                Built for Madrassa Fests
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                asChild
                size="lg"
                className="rounded-2xl bg-[#473C33] hover:bg-[#473C33]/90 text-white dark:bg-[#FEC868] dark:text-[#473C33] font-bold px-6"
              >
                <a href={EVENTO_URL} target="_blank" rel="noopener noreferrer">
                  <Trophy className="mr-2 h-4 w-4" />
                  Launch Evento Fest Suite
                  <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>

              <Button
                asChild
                variant="outline"
                size="lg"
                className="rounded-2xl border-[#ABC270] bg-[#ABC270]/12 hover:bg-[#ABC270]/22 text-[#473C33] dark:text-[#ABC270] font-bold px-5"
              >
                <a href={CONTACT_WHATSAPP} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  WhatsApp for Access
                </a>
              </Button>
            </div>
          </div>

          {/* Right Quick Connect Card */}
          <div className="lg:col-span-4 rounded-2xl border border-border bg-background/90 p-5 space-y-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270]">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Official Fest Module
                </p>
                <p className="text-base font-bold text-foreground">Evento Platform</p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm border-t border-border/70 pt-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">Web Portal</p>
                <a
                  href={EVENTO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#5A7224] dark:text-[#ABC270] hover:underline break-all"
                >
                  {EVENTO_URL}
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>

              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  Activation &amp; Support Contact
                </p>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <a
                    href={`tel:${CONTACT_TEL}`}
                    className="font-mono text-base font-bold text-foreground hover:underline"
                  >
                    {CONTACT_DISPLAY}
                  </a>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyPhone}
                    className="h-8 px-2.5 rounded-lg text-xs"
                  >
                    {copiedPhone ? (
                      <>
                        <Check className="h-3.5 w-3.5 mr-1 text-[#ABC270]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 mr-1" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-muted/60 p-3 flex items-start gap-2.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-[#ABC270] shrink-0 mt-0.5" />
              <span>
                Same Hikma ERP support team handles setup, fest configuration, and live
                training for your staff.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Fest Capabilities Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg sm:text-xl font-bold text-foreground">
              What You Can Manage with Fest Management (Evento)
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Built to handle complete inter-team and stage competitions without spreadsheets.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEST_CAPABILITIES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-5 shadow-2xs hover:shadow-sm transition-shadow space-y-3"
              >
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-base font-bold text-foreground">{item.title}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* How to Get Started + Direct Support Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl border border-border bg-card p-6 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2">
            <Medal className="h-5 w-5 text-[#FEC868]" />
            <h3 className="text-lg font-bold text-foreground">
              How to Start Running Your Fest
            </h3>
          </div>

          <div className="space-y-3">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3.5 rounded-2xl border border-border/70 bg-background/60 p-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#ABC270] text-xs font-bold text-[#473C33]">
                  {item.step}
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-foreground">{item.title}</p>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-[#ABC270]/45 bg-[#ABC270]/10 p-6 flex flex-col justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-bold text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/40">
              <Phone className="h-3.5 w-3.5" />
              Ready to Host Your Next Fest?
            </span>
            <h3 className="text-xl font-bold text-foreground">
              Activate Fest Management Today
            </h3>
            <p className="text-sm text-foreground/85 leading-relaxed">
              Reach out to enable <strong>Evento</strong> for your upcoming madrassa arts
              fest, literary competition, or annual programme. Quick setup and guided
              onboarding included.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Helpline &amp; WhatsApp
              </span>
              <span className="font-mono text-base font-extrabold text-foreground">
                {CONTACT_DISPLAY}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Button
                asChild
                variant="outline"
                className="rounded-xl font-semibold border-border w-full"
              >
                <a href={`tel:${CONTACT_TEL}`}>
                  <Phone className="mr-2 h-4 w-4 text-[#5A7224] dark:text-[#ABC270]" />
                  Call Now
                </a>
              </Button>
              <Button
                asChild
                className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold w-full"
              >
                <a href={CONTACT_WHATSAPP} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  WhatsApp Us
                </a>
              </Button>
            </div>

            <Button
              asChild
              variant="secondary"
              className="rounded-xl font-semibold w-full"
            >
              <a href={EVENTO_URL} target="_blank" rel="noopener noreferrer">
                Visit https://evento-fest.web.app/
                <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
