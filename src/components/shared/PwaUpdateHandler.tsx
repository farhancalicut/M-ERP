"use client";

import { useEffect, useRef } from "react";

const LAST_UPDATE_RELOAD_KEY = "hikma_sw_last_reload_at";
const UPDATE_CHECK_THROTTLE_MS = 60_000;
const RELOAD_COOLDOWN_MS = 30_000;

/**
 * Ensures installed PWAs (especially iOS Home Screen Web Apps) detect newly
 * deployed Service Worker updates on resume and reload to avoid running stale
 * JS bundles against updated Firestore schemas/rules.
 */
export function PwaUpdateHandler() {
  const lastCheckRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const hadController = Boolean(navigator.serviceWorker.controller);
    let isReloading = false;

    const checkForUpdates = async () => {
      const now = Date.now();
      if (now - lastCheckRef.current < UPDATE_CHECK_THROTTLE_MS) return;
      lastCheckRef.current = now;

      try {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
      } catch {
        // Ignore transient offline update errors
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkForUpdates();
      }
    };

    const handleControllerChange = () => {
      if (!hadController || isReloading) return;

      try {
        const lastReload = Number(window.sessionStorage.getItem(LAST_UPDATE_RELOAD_KEY) || "0");
        if (Number.isFinite(lastReload) && Date.now() - lastReload < RELOAD_COOLDOWN_MS) {
          return;
        }
        window.sessionStorage.setItem(LAST_UPDATE_RELOAD_KEY, String(Date.now()));
      } catch {
        // Ignore storage restriction errors
      }

      isReloading = true;
      window.location.reload();
    };

    void checkForUpdates();
    window.addEventListener("focus", checkForUpdates);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    return () => {
      window.removeEventListener("focus", checkForUpdates);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
    };
  }, []);

  return null;
}
