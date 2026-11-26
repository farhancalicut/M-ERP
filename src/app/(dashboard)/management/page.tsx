"use client";

import { useEffect, useState } from "react";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { RoleGuard } from "@/features/auth/components/RoleGuard";
import { StatCard } from "@/components/dashboard/StatCard";
import { dashboardService } from "@/features/reports/services/dashboardService";
import { useAuthStore } from "@/stores/authStore";
import { Users, UserCheck, Users2, BookOpen, UserPlus, CalendarCheck, CreditCard, BellRing, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { QuickActionCard } from "@/components/dashboard/QuickActionCard";
import { PendingLeavesWidget } from "@/features/leave/components/PendingLeavesWidget";
import { NoticeBoardWidget } from "@/features/notifications/components/NoticeBoardWidget";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ManagementDashboard() {
  const { userData } = useAuthStore();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const loadStats = async (force = false) => {
    if (userData?.madrassaId) {
      setLoading(true);
      try {
        const data = await dashboardService.getManagementDashboardStats(userData.madrassaId, force);
        setStats(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadStats();
  }, [userData?.madrassaId]);

  return (
    <RoleGuard allowedRoles={['SUPER_ADMIN', 'MANAGEMENT']}>
      <div className="space-y-8 pb-10 max-w-7xl mx-auto">
        {/* Compact Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-card px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-border shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-foreground">
                Welcome back, {userData?.displayName || 'Admin'}
              </h1>
              <Badge variant="outline" className="hidden sm:inline-flex bg-primary/10 text-primary border-primary/20 px-2 py-0 text-[11px] font-semibold">
                Management
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              {format(new Date(), 'EEEE, MMMM d, yyyy')} • Institution overview
            </p>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => loadStats(true)} 
            disabled={loading}
            className="border-border hover:bg-muted text-foreground transition-all gap-1.5 self-stretch sm:self-auto justify-center rounded-lg h-8 px-3 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        </div>

        {/* Quick Actions */}
        <QuickActionCard 
          title="Quick Actions"
          actions={[
            {
              label: "Add Student",
              icon: UserPlus,
              onClick: () => router.push("/students/new")
            },
            {
              label: "Collect Fees",
              icon: CreditCard,
              onClick: () => router.push("/finance")
            },
            {
              label: "Send Notice",
              icon: BellRing,
              onClick: () => router.push("/notices")
            }
          ]}
        />
        
        {/* Top Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard 
            title="TOTAL STUDENTS" 
            value={loading ? "..." : stats?.totalStudents || 0} 
            icon={Users} 
            colorTheme="teal"
            trend={{ label: "Active Enrolled" }}
          />
          <StatCard 
            title="TOTAL PARENTS" 
            value={loading ? "..." : stats?.totalParents || 0} 
            icon={Users2} 
            colorTheme="tan"
            trend={{ label: "Registered Accounts" }}
          />
          <StatCard 
            title="TOTAL TEACHERS" 
            value={loading ? "..." : stats?.totalTeachers || 0} 
            icon={UserCheck} 
            colorTheme="mint"
            trend={{ label: "Staff Members" }}
          />
          <StatCard 
            title="TOTAL CLASSES" 
            value={loading ? "..." : stats?.totalClasses || 0} 
            icon={BookOpen} 
            colorTheme="gray"
            trend={{ label: "Active Batches" }}
          />
        </div>

        {/* Bottom Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Action Required: Pending Leaves */}
          <div className="w-full">
            <PendingLeavesWidget />
          </div>
          
          {/* Notice Board */}
          <div className="w-full">
            {userData?.madrassaId && (
              <NoticeBoardWidget 
                madrassaId={userData.madrassaId} 
                role={userData.role} 
              />
            )}
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}
