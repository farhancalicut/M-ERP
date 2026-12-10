"use client";

import { useEffect, useState } from "react";

async function clearCachesAndReload() {
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // ignore
  }
  try {
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore
  }
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch {
    // ignore
  }
  window.location.reload();
}

export default function GlobalError({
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
        const retryKey = "hikma_global_chunk_reload";
        if (!window.sessionStorage.getItem(retryKey)) {
          window.sessionStorage.setItem(retryKey, "1");
          clearCachesAndReload();
        }
      } catch {
        // ignore
      }
    }
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, sans-serif", background: "#F5F3EF", color: "#272320" }}>
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ width: "100%", maxWidth: "420px", background: "#FFFFFF", border: "1px solid #E3DED4", borderRadius: "16px", padding: "24px", textAlign: "center" }}>
            <h2 style={{ margin: "0 0 8px", fontSize: "18px", fontWeight: 700 }}>
              Unable to load HikmaERP
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#666", lineHeight: 1.5 }}>
              A browser cache or storage issue interrupted loading. Tap below to refresh cleanly.
            </p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => reset()}
                style={{ flex: 1, minWidth: "130px", padding: "10px 14px", borderRadius: "10px", border: "none", background: "#ABC270", color: "#473C33", fontWeight: 700, fontSize: "13px", cursor: "pointer" }}
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={clearCachesAndReload}
                style={{ flex: 1, minWidth: "150px", padding: "10px 14px", borderRadius: "10px", border: "1px solid #D5CFC4", background: "#FFFFFF", color: "#272320", fontWeight: 600, fontSize: "13px", cursor: "pointer" }}
              >
                Clear Cache &amp; Reload
              </button>
            </div>
            {error?.message && (
              <div style={{ marginTop: "14px", textAlign: "left" }}>
                <button
                  type="button"
                  onClick={() => setShowDetails((v) => !v)}
                  style={{ background: "none", border: "none", padding: 0, fontSize: "11px", color: "#666", textDecoration: "underline", cursor: "pointer" }}
                >
                  {showDetails ? "Hide technical details" : "Show technical details"}
                </button>
                {showDetails && (
                  <pre style={{ marginTop: "8px", padding: "10px", background: "#F5F3EF", borderRadius: "8px", fontSize: "11px", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {error.message}
                  </pre>
                )}
              </div>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
