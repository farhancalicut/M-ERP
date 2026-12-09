"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/types/schema";
import { noticeService } from "../services/noticeService";
import { NoticeCard } from "./NoticeCard";
import { Skeleton } from "@/components/ui/skeleton";

export function NoticeBoardWidget({
  madrassaId,
  role,
  classId,
}: {
  madrassaId: string;
  role?: string;
  classId?: string;
}) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function loadNotices() {
      setLoading(true);
      try {
        const activeNotices = await noticeService.getActiveNotices(madrassaId, role);
        const filtered = classId
          ? activeNotices.filter(
              (n) => !n.targetClasses || n.targetClasses.length === 0 || n.targetClasses.includes(classId)
            )
          : activeNotices;
        if (!cancelled) {
          setNotices(filtered.slice(0, 5));
        }
      } catch (err) {
        console.error("Failed to load notice board notices:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadNotices();
    return () => {
      cancelled = true;
    };
  }, [madrassaId, role, classId]);

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 w-full rounded-2xl" />
        ))}
      </div>
    );
  }

  if (notices.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-muted-foreground rounded-xl border border-dashed border-border/80">
        No active notices at this time.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {notices.map((notice) => (
        <NoticeCard key={notice.id} notice={notice} />
      ))}
    </div>
  );
}
