"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

async function clearBrowserCachesAndReload() {
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore SW errors
  }

  try {
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore cache errors
  }

  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // ignore storage errors
  }

  window.location.reload();
}

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const msg = error?.message || "";
    const isChunkError =
      msg.includes("ChunkLoadError") ||
      msg.includes("Loading chunk") ||
      msg.includes("Failed to fetch dynamically imported module");

    if (isChunkError && typeof window !== "undefined") {
      try {
        const retryKey = "hikma_chunk_reload_attempted";
        if (!window.sessionStorage.getItem(retryKey)) {
          window.sessionStorage.setItem(retryKey, "1");
          clearBrowserCachesAndReload();
        }
      } catch {
        // ignore
      }
    }
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F5F3EF] dark:bg-background p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E3DED4] dark:border-border bg-card p-6 shadow-sm space-y-4 text-center">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-foreground">Something went wrong</h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            This usually happens after an app update or if browser cache/storage is restricted.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <Button
            type="button"
            onClick={() => reset()}
            className="flex-1 rounded-xl bg-[#ABC270] hover:bg-[#97ad5e] text-[#473C33] font-bold h-10"
          >
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Try Again
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={clearBrowserCachesAndReload}
            className="flex-1 rounded-xl h-10"
          >
            <Trash2 className="w-4 h-4 mr-1.5" />
            Clear Cache &amp; Reload
          </Button>
        </div>

        {error?.message && (
          <div className="pt-2 text-left">
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="text-[11px] font-medium text-muted-foreground underline"
            >
              {showDetails ? "Hide technical details" : "Show technical details"}
            </button>
            {showDetails && (
              <pre className="mt-2 p-2.5 rounded-lg bg-muted text-[11px] text-foreground overflow-x-auto whitespace-pre-wrap break-words">
                {error.message}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
