"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/types/schema";
import { noticeService } from "@/features/notifications/services/noticeService";
import { NoticeTable } from "@/features/notifications/components/NoticeTable";
import { PageHeader } from "@/components/layouts/PageHeader";
import { NoticeFormClient } from "@/features/notifications/components/NoticeFormClient";
import { useAuth } from "@/hooks/useAuth";

export default function NoticesPage() {
  const { userData } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  useEffect(() => {
    async function loadNotices() {
      if (!userData) return;
      setLoading(true);
      try {
        const res = await noticeService.getNotices(userData.madrassaId, {}, 100);
        setNotices(res.notices);
      } catch (error) {
        console.error("Failed to load notices", error);
      } finally {
        setLoading(false);
      }
    }
    loadNotices();
  }, [userData, refreshKey]);

  const handleDelete = async (id: string) => {
    if (!userData) return;
    const userId = (userData as any).id || userData.uid || "SYSTEM";
    await noticeService.archiveNotice(id, userId);
    setNotices(notices.map(n => n.id === id ? { ...n, status: "ARCHIVED" } : n));
  };

  const canCreate = userData?.role === 'SUPER_ADMIN' || userData?.role === 'MANAGEMENT' || userData?.role === 'PRINCIPAL' || userData?.role === 'TEACHER';

  return (
    <div className="space-y-5 pb-10 max-w-7xl mx-auto">
      <PageHeader
        title="Notice Board"
        description="Create and manage announcements for teachers, parents, and students."
        action={
          canCreate ? (
            <NoticeFormClient onSuccess={refresh} />
          ) : undefined
        }
      />
      <NoticeTable
        data={notices}
        isLoading={loading}
        baseRoute="/notices"
        onDelete={handleDelete}
        onRefresh={refresh}
      />
    </div>
  );
}

