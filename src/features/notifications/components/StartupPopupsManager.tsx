"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Megaphone,
  Pin,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  AlertTriangle,
  BellRing,
  ArrowRight,
  CalendarOff,
  CheckSquare,
  ClipboardList,
  CreditCard,
  Settings,
  ExternalLink,
  PartyPopper,
  CheckCircle2,
  Users,
  CalendarDays,
  Sparkles,
} from "lucide-react";

import { doc, getDoc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/firestore";
import { useAuthStore } from "@/stores/authStore";
import { safeSessionStorage } from "@/lib/safeStorage";
import { toValidDate } from "@/utils/date";
import { noticeService } from "@/features/notifications/services/noticeService";
import { studentService } from "@/features/students/services/studentService";
import {
  actionAlertsService,
  RoleActionAlert,
} from "@/features/notifications/services/actionAlertsService";
import { Notice, PlatformSubscriptionPlan } from "@/types/schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const NOTICE_SEEN_KEY = (uid: string) => `hikma_startup_notice_${uid}`;
const ACTION_SEEN_KEY = (uid: string) => `hikma_startup_actions_${uid}`;

const ACTION_ROLES = new Set(["MANAGEMENT", "PRINCIPAL", "TEACHER"]);

const categoryIconMap: Record<RoleActionAlert["category"], React.ElementType> = {
  LEAVE: CalendarOff,
  ATTENDANCE: CheckSquare,
  EXAMS: ClipboardList,
  SUBSCRIPTION: CreditCard,
  SETUP: Settings,
};

export function StartupPopupsManager() {
  const router = useRouter();
  const { user, userData, setUserData, madrassa, currentAcademicYear, isInitialized } = useAuthStore();

  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);
  const [welcomePlan, setWelcomePlan] = useState<PlatformSubscriptionPlan | null>(null);

  const [activeNotices, setActiveNotices] = useState<Notice[]>([]);
  const [noticeIndex, setNoticeIndex] = useState(0);
  const [isNoticeOpen, setIsNoticeOpen] = useState(false);

  const [actionAlerts, setActionAlerts] = useState<RoleActionAlert[]>([]);
  const [isActionOpen, setIsActionOpen] = useState(false);

  const uid = userData?.uid || user?.uid || userData?.id;
  const isLocked = userData?.subscriptionStatus === "LOCKED";

  useEffect(() => {
    if (!isInitialized || !userData?.madrassaId || !uid || isLocked) return;

    let cancelled = false;
    const noticeKey = NOTICE_SEEN_KEY(uid);
    const actionKey = ACTION_SEEN_KEY(uid);

    const shouldShowWelcome =
      userData.role === "MANAGEMENT" &&
      userData.needsWelcomeCongrats === true &&
      Boolean(madrassa);

    if (shouldShowWelcome && madrassa) {
      setIsWelcomeOpen(true);
      const planId = madrassa.subscriptionPlan;
      if (planId) {
        getDoc(doc(db, "subscriptionPlans", planId))
          .then((snap) => {
            if (!cancelled && snap.exists()) {
              setWelcomePlan({ id: snap.id, ...snap.data() } as PlatformSubscriptionPlan);
            }
          })
          .catch(() => {});
      }
      return () => {
        cancelled = true;
      };
    }

    const shouldCheckNotices =
      typeof window !== "undefined" && !safeSessionStorage.getItem(noticeKey);
    const shouldCheckActions =
      typeof window !== "undefined" &&
      ACTION_ROLES.has(userData.role) &&
      !safeSessionStorage.getItem(actionKey);

    if (!shouldCheckNotices && !shouldCheckActions) return;

    async function loadStartupPopups() {
      let viewerClassIds: string[] | undefined = undefined;
      if (userData!.role === "PARENT") {
        try {
          const parentIdentifier = (userData as any).domainId || userData!.uid;
          const myStudents = await studentService.getStudentsByParent(userData!.madrassaId, parentIdentifier);
          viewerClassIds = Array.from(new Set(myStudents.map((s) => s.classId).filter(Boolean)));
        } catch {
          viewerClassIds = [];
        }
      } else if (userData!.role === "TEACHER") {
        viewerClassIds = userData!.assignedClassIds || [];
      }

      const [noticesRes, actionsRes] = await Promise.allSettled([
        shouldCheckNotices
          ? noticeService.getActiveNotices(userData!.madrassaId, userData!.role, viewerClassIds)
          : Promise.resolve([] as Notice[]),
        shouldCheckActions
          ? actionAlertsService.getPendingActions(
              userData!,
              madrassa,
              currentAcademicYear?.id
            )
          : Promise.resolve([] as RoleActionAlert[]),
      ]);

      if (cancelled) return;

      const fetchedNotices =
        noticesRes.status === "fulfilled" ? noticesRes.value : [];
      const fetchedActions =
        actionsRes.status === "fulfilled" ? actionsRes.value : [];

      if (shouldCheckNotices && fetchedNotices.length === 0) {
        safeSessionStorage.setItem(noticeKey, "1");
      }
      if (shouldCheckActions && fetchedActions.length === 0) {
        safeSessionStorage.setItem(actionKey, "1");
      }

      setActiveNotices(fetchedNotices);
      setNoticeIndex(0);
      setActionAlerts(fetchedActions);

      if (fetchedNotices.length > 0) {
        setIsNoticeOpen(true);
      } else if (fetchedActions.length > 0) {
        setIsActionOpen(true);
      }
    }

    loadStartupPopups();

    return () => {
      cancelled = true;
    };
  }, [
    isInitialized,
    uid,
    userData?.madrassaId,
    userData?.role,
    userData?.needsWelcomeCongrats,
    madrassa,
    currentAcademicYear?.id,
    isLocked,
  ]);

  const closeWelcomePopup = () => {
    setIsWelcomeOpen(false);
    if (userData && uid) {
      setUserData({ ...userData, needsWelcomeCongrats: false });
      updateDoc(doc(db, "users", uid), { needsWelcomeCongrats: false }).catch((err) => {
        console.error("Failed to clear welcome flag:", err);
      });
    }
  };

  const closeNoticePopup = () => {
    if (uid && typeof window !== "undefined") {
      safeSessionStorage.setItem(NOTICE_SEEN_KEY(uid), "1");
    }
    setIsNoticeOpen(false);

    // Chain to Action Required popup if there are pending actions not yet seen
    if (
      uid &&
      actionAlerts.length > 0 &&
      typeof window !== "undefined" &&
      !safeSessionStorage.getItem(ACTION_SEEN_KEY(uid))
    ) {
      setTimeout(() => setIsActionOpen(true), 150);
    }
  };

  const closeActionPopup = () => {
    if (uid && typeof window !== "undefined") {
      safeSessionStorage.setItem(ACTION_SEEN_KEY(uid), "1");
    }
    setIsActionOpen(false);
  };

  const handleActionNavigate = (href: string) => {
    closeActionPopup();
    router.push(href);
  };

  const handleViewNoticeBoard = () => {
    closeNoticePopup();
    if (userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL") {
      router.push("/notices");
    } else if (userData?.role === "ALUMNI") {
      router.push("/alumni/news");
    } else {
      router.push("/notifications");
    }
  };

  const currentNotice = activeNotices[noticeIndex];

  return (
    <>
      {/* 0. First-Time Management Activation Congratulations & Plan Box */}
      <Dialog
        open={isWelcomeOpen && userData?.role === "MANAGEMENT" && !!madrassa}
        onOpenChange={(open) => {
          if (!open) closeWelcomePopup();
        }}
      >
        <DialogContent className="sm:max-w-[520px] rounded-3xl p-0 overflow-hidden border-border">
          {madrassa && (
            <>
              <div className="bg-gradient-to-br from-[#ABC270]/30 via-[#FEC868]/20 to-background px-6 py-6 border-b border-border/60 text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ABC270] text-[#473C33] flex items-center justify-center shadow-sm">
                  <PartyPopper className="h-7 w-7" />
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-background/80 border border-border px-3 py-0.5 text-[11px] font-bold text-[#473C33] dark:text-[#ABC270]">
                  <Sparkles className="h-3 w-3 text-[#FEC868]" />
                  Account Activated
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-extrabold text-foreground">
                  Congratulations! Welcome to Hikma ERP
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                  Your Management account for{" "}
                  <strong className="text-foreground">{madrassa.name}</strong> (
                  <span className="font-mono">{madrassa.code}</span>) is now ready.
                </DialogDescription>
              </div>

              <div className="p-6 space-y-4">
                <div className="rounded-2xl border border-[#ABC270]/45 bg-[#ABC270]/10 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <CreditCard className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                      Your Subscription Plan
                    </span>
                    <Badge className="bg-[#ABC270] text-[#473C33] border-0 font-bold text-xs">
                      {madrassa.subscriptionStatus || "ACTIVE"}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="rounded-xl bg-background/90 border border-border/70 p-3">
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Plan Name
                      </p>
                      <p className="text-base font-extrabold text-foreground capitalize mt-0.5">
                        {welcomePlan?.name || madrassa.subscriptionPlan || "Active Plan"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-background/90 border border-border/70 p-3">
                      <p className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                        <Users className="h-3 w-3" /> Student Limit
                      </p>
                      <p className="text-base font-extrabold text-foreground mt-0.5">
                        {welcomePlan?.studentLimit === "Unlimited"
                          ? "Unlimited Students"
                          : welcomePlan?.studentLimit !== undefined
                            ? `${welcomePlan.studentLimit} Students`
                            : "Configured"}
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const expiryDate = toValidDate(madrassa.subscriptionExpiry);
                    if (!expiryDate) return null;
                    return (
                      <div className="flex items-center justify-between text-xs pt-1 text-foreground/85">
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
                          <CalendarDays className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                          Valid Until
                        </span>
                        <span className="font-bold">
                          {format(expiryDate, "dd/MM/yyyy")}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <div className="rounded-xl border border-border/70 bg-muted/40 p-3.5 flex items-start gap-2.5 text-xs text-muted-foreground leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 text-[#5A7224] dark:text-[#ABC270] shrink-0 mt-0.5" />
                  <span>
                    {madrassa.isSetupComplete === false
                      ? "Next step: Complete your institution details, academic year, classes, subjects, and fee setup to unlock your full dashboard."
                      : "Your institution workspace is ready to use."}
                  </span>
                </div>
              </div>

              <DialogFooter className="px-6 py-4 bg-muted/20 border-t border-border/60">
                <Button
                  type="button"
                  onClick={closeWelcomePopup}
                  className="w-full sm:w-auto rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold px-6 h-10"
                >
                  {madrassa.isSetupComplete === false ? "Continue to Setup" : "Get Started"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 1. Active Notice Popup */}
      <Dialog
        open={isNoticeOpen && !!currentNotice}
        onOpenChange={(open) => {
          if (!open) closeNoticePopup();
        }}
      >
        <DialogContent className="sm:max-w-[540px] rounded-2xl p-0 overflow-hidden border-border">
          {currentNotice && (
            <>
              <div className="bg-[#FEC868]/20 dark:bg-[#FEC868]/10 px-6 py-4 border-b border-[#FEC868]/30 flex items-center justify-between gap-3 pr-12">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#FEC868] text-[#473C33] flex items-center justify-center shrink-0 shadow-xs">
                    <Megaphone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <DialogTitle className="text-base font-bold text-foreground">
                        Active Notice
                      </DialogTitle>
                      {currentNotice.pinned && (
                        <Badge className="bg-[#FEC868] text-[#473C33] border-0 text-[10px] font-bold px-2 py-0.5 gap-1">
                          <Pin className="h-3 w-3 fill-current" /> Pinned
                        </Badge>
                      )}
                    </div>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      Important announcement from your institution
                    </DialogDescription>
                  </div>
                </div>

                {activeNotices.length > 1 && (
                  <Badge variant="outline" className="text-xs font-semibold shrink-0 bg-background">
                    {noticeIndex + 1} / {activeNotices.length}
                  </Badge>
                )}
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-foreground leading-snug">
                    {currentNotice.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#ABC270]" />
                      Published:{" "}
                      {currentNotice.publishedAt?.toDate
                        ? format(currentNotice.publishedAt.toDate(), "dd/MM/yyyy")
                        : currentNotice.createdAt?.toDate
                          ? format(currentNotice.createdAt.toDate(), "dd/MM/yyyy")
                          : "Recent"}
                    </span>
                    {currentNotice.expiryDate?.toDate && (
                      <span>
                        · Valid until {format(currentNotice.expiryDate.toDate(), "dd/MM/yyyy")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="max-h-[240px] overflow-y-auto rounded-xl bg-muted/40 border border-border/70 p-4">
                  <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed">
                    {currentNotice.description}
                  </p>
                </div>

                {currentNotice.attachments && currentNotice.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Paperclip className="h-3.5 w-3.5" /> Attachments
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {currentNotice.attachments.map((file, i) => (
                        <a
                          key={i}
                          href={file.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs bg-muted/60 hover:bg-[#ABC270]/20 text-foreground px-3 py-1.5 rounded-xl border border-border hover:border-[#ABC270]/60 max-w-[220px] transition-colors font-medium"
                        >
                          <ExternalLink className="h-3 w-3 shrink-0" />
                          <span className="truncate">{file.fileName}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="px-6 py-4 bg-muted/20 border-t border-border/60 flex-col sm:flex-row sm:justify-between gap-2">
                {activeNotices.length > 1 ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={noticeIndex === 0}
                      onClick={() => setNoticeIndex((i) => Math.max(0, i - 1))}
                      className="h-9 rounded-xl text-xs font-semibold"
                    >
                      <ChevronLeft className="h-4 w-4 mr-1" /> Prev
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={noticeIndex === activeNotices.length - 1}
                      onClick={() =>
                        setNoticeIndex((i) => Math.min(activeNotices.length - 1, i + 1))
                      }
                      className="h-9 rounded-xl text-xs font-semibold"
                    >
                      Next <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleViewNoticeBoard}
                    className="h-9 rounded-xl text-xs font-semibold"
                  >
                    {userData?.role === "MANAGEMENT" || userData?.role === "PRINCIPAL"
                      ? "Notice Board"
                      : "All Notices"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={closeNoticePopup}
                    className="h-9 px-4 rounded-xl text-xs font-bold bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33]"
                  >
                    Got it
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 2. Role Action Required Popup (Management, Principal, Teacher) */}
      <Dialog
        open={isActionOpen && actionAlerts.length > 0}
        onOpenChange={(open) => {
          if (!open) closeActionPopup();
        }}
      >
        <DialogContent className="sm:max-w-[540px] rounded-2xl p-0 overflow-hidden border-border">
          <div className="bg-[#FDA769]/15 dark:bg-[#FDA769]/10 px-6 py-4 border-b border-[#FDA769]/30 flex items-center gap-3 pr-12">
            <div className="w-10 h-10 rounded-xl bg-[#FDA769] text-white flex items-center justify-center shrink-0 shadow-xs">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base font-bold text-foreground">
                  Action Required
                </DialogTitle>
                <Badge className="bg-[#FDA769] text-white border-0 text-[10px] font-bold px-2 py-0.5">
                  {actionAlerts.length} Pending
                </Badge>
              </div>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Tasks that need your attention right now
              </DialogDescription>
            </div>
          </div>

          <div className="p-5 max-h-[360px] overflow-y-auto space-y-3">
            {actionAlerts.map((alert) => {
              const Icon = categoryIconMap[alert.category] || AlertTriangle;
              const isHigh = alert.severity === "HIGH";

              return (
                <div
                  key={alert.id}
                  className={cn(
                    "p-4 rounded-xl border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
                    isHigh
                      ? "border-[#FDA769]/60 bg-[#FDA769]/5"
                      : "border-border hover:border-[#FEC868]/70"
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5",
                        isHigh
                          ? "bg-[#FDA769]/20 text-[#C85A17] dark:text-[#FDA769]"
                          : "bg-[#FEC868]/25 text-[#855B00] dark:text-[#FEC868]"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-foreground leading-snug">
                        {alert.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                        {alert.description}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleActionNavigate(alert.href)}
                    className="h-8 px-3 rounded-xl text-xs font-bold shrink-0 bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] self-end sm:self-center cursor-pointer"
                  >
                    {alert.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Button>
                </div>
              );
            })}
          </div>

          <DialogFooter className="px-6 py-3.5 bg-muted/20 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeActionPopup}
              className="h-9 px-4 rounded-xl text-xs font-semibold"
            >
              Remind Me Later
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
