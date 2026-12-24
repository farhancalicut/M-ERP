"use client";

import { useEffect, useMemo, useState } from "react";
import { Class, Notice } from "@/types/schema";
import { noticeService } from "@/features/notifications/services/noticeService";
import { classService } from "@/features/academic/services/classService";
import { NoticeTable } from "@/features/notifications/components/NoticeTable";
import { PageHeader } from "@/components/layouts/PageHeader";
import { NoticeFormClient } from "@/features/notifications/components/NoticeFormClient";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { useAuth } from "@/hooks/useAuth";

export default function NoticesPage() {
  const { userData } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);
  const isTeacher = userData?.role === "TEACHER";
  const myUid = userData?.uid || (userData as { id?: string } | null)?.id || "";

  useEffect(() => {
    async function loadNotices() {
      if (!userData?.madrassaId) return;
      setLoading(true);
      try {
        const [res, classesRes] = await Promise.all([
          noticeService.getNotices(userData.madrassaId, {}, 100),
          classService.getClasses(userData.madrassaId, "ACTIVE", undefined, 200),
        ]);
        setNotices(res.notices);
        setClasses(classesRes.classes || []);
      } catch (error) {
        console.error("Failed to load notices", error);
      } finally {
        setLoading(false);
      }
    }
    loadNotices();
  }, [userData, refreshKey]);

  const teacherAssignedIds = useMemo(() => {
    const set = new Set<string>(userData?.assignedClassIds || []);
    if (isTeacher && myUid) {
      classes.forEach((c) => {
        if (c.id && c.classTeacherId === myUid) set.add(c.id);
      });
    }
    return set;
  }, [classes, isTeacher, myUid, userData?.assignedClassIds]);

  const visibleNotices = useMemo(() => {
    if (!isTeacher) return notices;
    return notices.filter((n) => {
      if (n.createdBy && n.createdBy === myUid) return true;
      if (n.status !== "PUBLISHED") return false;
      const roles = n.targetRoles || [];
      const targetsTeacher =
        roles.length === 0 ||
        roles.includes("ALL" as Notice["targetRoles"][number]) ||
        roles.includes("TEACHER" as Notice["targetRoles"][number]);
      if (!targetsTeacher) return false;
      if (n.targetClasses && n.targetClasses.length > 0) {
        return n.targetClasses.some((cid) => teacherAssignedIds.has(cid));
      }
      return true;
    });
  }, [isTeacher, myUid, notices, teacherAssignedIds]);

  const handleDelete = async (id: string) => {
    if (!userData) return;
    const userId = myUid || "SYSTEM";
    await noticeService.archiveNotice(id, userId);
    setNotices(notices.map(n => n.id === id ? { ...n, status: "ARCHIVED" } : n));
  };

  const canCreate = userData?.role === 'SUPER_ADMIN' || userData?.role === 'MANAGEMENT' || userData?.role === 'PRINCIPAL' || userData?.role === 'TEACHER';

  const canManageNotice = (notice: Notice) => {
    if (!isTeacher) return true;
    return Boolean(myUid) && notice.createdBy === myUid;
  };

  return (
    <RoleGuard allowedRoles={["SUPER_ADMIN", "MANAGEMENT", "PRINCIPAL", "TEACHER"]}>
      <div className="space-y-5 pb-10 max-w-7xl mx-auto">
        <PageHeader
          title="Notice Board"
          description={
            isTeacher
              ? "Post class notices for your assigned class(es) and view announcements."
              : "Create and manage announcements for teachers, parents, and students."
          }
          action={
            canCreate ? (
              <NoticeFormClient classes={classes} onSuccess={refresh} />
            ) : undefined
          }
        />
        <NoticeTable
          data={visibleNotices}
          classes={classes}
          isLoading={loading}
          baseRoute="/notices"
          canManageNotice={canManageNotice}
          onDelete={handleDelete}
          onRefresh={refresh}
        />
      </div>
    </RoleGuard>
  );
}

