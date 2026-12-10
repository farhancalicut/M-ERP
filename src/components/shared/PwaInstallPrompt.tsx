"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Download, MoreVertical, Share, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = "hikma_pwa_install_dismissed_at";
const DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

function isIosSafariBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isWebKit = /WebKit/.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isWebKit && !isOtherIosBrowser;
}

function isRunningStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function wasRecentlyDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

export function PwaInstallPrompt() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [standalone, setStandalone] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    setMounted(true);
    const inStandalone = isRunningStandalone();
    setStandalone(inStandalone);
    if (inStandalone) return;

    const ios = isIosSafariBrowser();
    setIsIos(ios);

    const dismissed = wasRecentlyDismissed();
    if (ios && !dismissed) {
      setShowBanner(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      setDeferredPrompt(promptEvent);
      if (!wasRecentlyDismissed()) {
        setShowBanner(true);
      }
    };

    const handleAppInstalled = () => {
      setStandalone(true);
      setDeferredPrompt(null);
      setShowBanner(false);
      setShowGuideModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!mounted || standalone) {
    return null;
  }

  const handleDismissBanner = () => {
    setShowBanner(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage failures in private browsing
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        setInstalling(true);
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setShowBanner(false);
          setShowGuideModal(false);
        }
        setDeferredPrompt(null);
      } catch {
        setShowGuideModal(true);
      } finally {
        setInstalling(false);
      }
      return;
    }

    setShowGuideModal(true);
  };

  const isLoginRoute = pathname === "/login";

  return (
    <>
      {showBanner && (
        <div
          role="dialog"
          aria-label="Install Hikma ERP App"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 sm:max-w-sm rounded-2xl border border-[#e7dfd7] bg-white p-4 shadow-xl"
        >
          <div className="flex items-start gap-3">
            <Image
              src="/icon-192x192.png"
              alt="Hikma ERP"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-[#ece6df] bg-white object-contain p-1"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#473C33]">
                    Install Hikma ERP
                  </p>
                  <p className="mt-0.5 text-xs text-[#6f6257]">
                    {isIos
                      ? "Add to your iPhone/iPad home screen for quick app access."
                      : "Install the app on your device for faster, full-screen access."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDismissBanner}
                  aria-label="Close install prompt"
                  className="rounded-lg p-1 text-[#8a7c70] transition hover:bg-[#f5f1ec] hover:text-[#473C33]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIos ? (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#faf7f4] px-3 py-2 text-xs text-[#473C33]">
                  <span className="flex items-center gap-1.5">
                    Tap <Share className="h-3.5 w-3.5 text-[#109384]" /> then{" "}
                    <strong className="font-semibold">Add to Home Screen</strong>
                  </span>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInstallClick}
                    disabled={installing}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#ABC270] px-3.5 py-2 text-xs font-semibold text-[#473C33] transition hover:bg-[#9bb35e] disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {installing ? "Opening..." : "Install App"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissBanner}
                    className="rounded-xl border border-[#e7dfd7] px-3 py-2 text-xs font-medium text-[#6f6257] transition hover:bg-[#faf7f4]"
                  >
                    Not now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!showBanner && isLoginRoute && (
        <button
          type="button"
          onClick={handleInstallClick}
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full border border-[#e3d9cf] bg-white px-4 py-2 text-xs font-semibold text-[#473C33] shadow-md transition hover:border-[#ABC270] hover:bg-[#faf8f4]"
        >
          <Smartphone className="h-4 w-4 text-[#8aa44d]" />
          Install App
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="How to Install Hikma ERP"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#e7dfd7] bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Image
                  src="/icon-192x192.png"
                  alt="Hikma ERP"
                  width={40}
                  height={40}
                  className="h-10 w-10 rounded-xl border border-[#ece6df] bg-white p-0.5"
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#473C33]">
                    Install Hikma ERP App
                  </h3>
                  <p className="text-xs text-[#6f6257]">
                    Add to your home screen in 2 quick steps
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close instructions"
                className="rounded-lg p-1 text-[#8a7c70] hover:bg-[#f5f1ec] hover:text-[#473C33]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <ol className="mt-4 space-y-2.5 text-xs text-[#473C33]">
                <li className="flex items-start gap-2.5 rounded-xl bg-[#faf7f4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ABC270] text-[11px] font-bold text-[#473C33]">
                    1
                  </span>
                  <span>
                    Tap the <strong>Share</strong> icon{" "}
                    <Share className="inline h-3.5 w-3.5 text-[#109384]" /> in
                    Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[#faf7f4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ABC270] text-[11px] font-bold text-[#473C33]">
                    2
                  </span>
                  <span>
                    Scroll down, tap <strong>Add to Home Screen</strong>, and
                    then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-xs text-[#473C33]">
                <li className="flex items-start gap-2.5 rounded-xl bg-[#faf7f4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ABC270] text-[11px] font-bold text-[#473C33]">
                    1
                  </span>
                  <span>
                    Open your browser menu{" "}
                    <MoreVertical className="inline h-3.5 w-3.5 text-[#473C33]" />{" "}
                    in the top-right corner of Chrome or Edge.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[#faf7f4] p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ABC270] text-[11px] font-bold text-[#473C33]">
                    2
                  </span>
                  <span>
                    Tap <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong> and confirm.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full rounded-xl bg-[#473C33] py-2.5 text-xs font-semibold text-white transition hover:bg-[#382f28]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
