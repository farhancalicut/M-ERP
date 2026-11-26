"use client";

/**
 * PageSkeleton — reusable skeleton screen shown by Next.js route-level loading.tsx files.
 * Gives instant visual feedback when navigating between pages, making the app feel fast
 * even before data loads.
 */

export function PageSkeleton({ variant = "dashboard" }: { variant?: "dashboard" | "list" | "form" | "simple" }) {
  if (variant === "list") {
    return (
      <div className="space-y-6 p-4 md:p-6 animate-pulse">
        {/* Page title bar */}
        <div className="flex justify-between items-center">
          <div className="h-8 w-48 rounded-lg bg-[#E3DED4]" />
          <div className="h-9 w-28 rounded-lg bg-[#E3DED4]" />
        </div>
        {/* Search / filter bar */}
        <div className="h-10 w-full rounded-xl bg-[#E3DED4]" />
        {/* Table rows */}
        <div className="rounded-xl border border-[#E3DED4] bg-white overflow-hidden">
          <div className="h-11 bg-[#F5F3EF] border-b border-[#E3DED4]" />
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-[#E3DED4]/60 last:border-0">
              <div className="h-9 w-9 rounded-full bg-[#E3DED4] shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-4 w-40 rounded bg-[#E3DED4]" />
                <div className="h-3 w-24 rounded bg-[#E3DED4]/70" />
              </div>
              <div className="h-4 w-20 rounded bg-[#E3DED4]" />
              <div className="h-4 w-16 rounded bg-[#E3DED4]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className="space-y-6 p-4 md:p-6 animate-pulse max-w-2xl">
        <div className="h-8 w-48 rounded-lg bg-[#E3DED4]" />
        <div className="rounded-2xl border border-[#E3DED4] bg-white p-6 space-y-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-24 rounded bg-[#E3DED4]" />
              <div className="h-10 w-full rounded-xl bg-[#E3DED4]" />
            </div>
          ))}
          <div className="pt-2 flex justify-end gap-3">
            <div className="h-10 w-24 rounded-xl bg-[#E3DED4]" />
            <div className="h-10 w-28 rounded-xl bg-[#ABC270]/40" />
          </div>
        </div>
      </div>
    );
  }

  if (variant === "simple") {
    return (
      <div className="space-y-4 p-4 md:p-6 animate-pulse">
        <div className="h-8 w-48 rounded-lg bg-[#E3DED4]" />
        <div className="rounded-2xl border border-[#E3DED4] bg-white p-6 space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 w-full rounded-xl bg-[#E3DED4]" />
          ))}
        </div>
      </div>
    );
  }

  // default: "dashboard" variant
  return (
    <div className="space-y-6 p-4 md:p-6 animate-pulse">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-[#E3DED4]" />
          <div className="h-4 w-40 rounded bg-[#E3DED4]/70" />
        </div>
        <div className="h-9 w-24 rounded-lg bg-[#E3DED4]" />
      </div>
      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl border border-[#E3DED4] bg-white p-5 space-y-3">
            <div className="flex justify-between">
              <div className="h-4 w-20 rounded bg-[#E3DED4]" />
              <div className="h-9 w-9 rounded-xl bg-[#E3DED4]" />
            </div>
            <div className="h-7 w-16 rounded bg-[#E3DED4]" />
            <div className="h-3 w-24 rounded bg-[#E3DED4]/60" />
          </div>
        ))}
      </div>
      {/* Main content area */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#E3DED4] bg-white p-5 space-y-4">
          <div className="h-5 w-32 rounded bg-[#E3DED4]" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 items-center">
              <div className="h-10 w-10 rounded-full bg-[#E3DED4] shrink-0" />
              <div className="flex-1 space-y-1.5">
                <div className="h-4 w-3/4 rounded bg-[#E3DED4]" />
                <div className="h-3 w-1/2 rounded bg-[#E3DED4]/60" />
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[#E3DED4] bg-white p-5 space-y-4">
          <div className="h-5 w-28 rounded bg-[#E3DED4]" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-[#E3DED4]" />
          ))}
        </div>
      </div>
    </div>
  );
}
