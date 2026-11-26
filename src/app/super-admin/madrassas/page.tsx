"use client";

import { useState, useEffect, useMemo } from "react";
import { Plus, Search, Eye, Edit2, ShieldAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/table/DataTable";
import Link from "next/link";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { Madrassa } from "@/types/schema";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";

type FilterStatus = "All" | "Active" | "Grace" | "Suspended";

const computeStatus = (madrassa: Madrassa): FilterStatus => {
  if (madrassa.status === "SUSPENDED") return "Suspended";
  if (madrassa.subscriptionExpiry) {
    const expiry = madrassa.subscriptionExpiry.toDate();
    const now = new Date();
    const diffDays = (now.getTime() - expiry.getTime()) / (1000 * 3600 * 24);

    if (diffDays > 0 && diffDays <= 7) return "Grace";
    if (diffDays > 7) return "Suspended";
  }
  return "Active";
};

export default function MadrassasPage() {
  const [madrassas, setMadrassas] = useState<Madrassa[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("All");

  useEffect(() => {
    const fetchMadrassas = async () => {
      try {
        const data = await madrassaService.getAllMadrassas();
        setMadrassas(data);
      } catch (error) {
        console.error("Failed to fetch madrassas", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMadrassas();
  }, []);

  const filteredMadrassas = useMemo(() => {
    return madrassas.filter(m => {
      const computed = computeStatus(m);
      const matchesFilter = filter === "All" || computed === filter;
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.code.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [madrassas, filter, searchQuery]);

  const columns: ColumnDef<Madrassa>[] = [
    {
      accessorKey: "name",
      header: "Madrassa Name",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-[#473C33] dark:text-[#F5F3EF]">{row.original.name}</p>
          <p className="text-xs text-muted-foreground">{row.original.code} {row.original.city ? `• ${row.original.city}` : ""}</p>
        </div>
      ),
    },
    {
      accessorKey: "subscriptionPlan",
      header: "Subscription Plan",
      cell: ({ row }) => <span className="text-sm font-medium capitalize">{row.original.subscriptionPlan.toLowerCase()}</span>,
    },
    {
      accessorKey: "subscriptionExpiry",
      header: "Expiry Date",
      cell: ({ row }) => {
        const date = row.original.subscriptionExpiry?.toDate();
        return date ? <span className="text-sm font-medium">{format(date, 'dd MMM yyyy')}</span> : <span className="text-sm text-muted-foreground">N/A</span>;
      }
    },
    {
      id: "statusBadge",
      header: "Status",
      cell: ({ row }) => {
        const status = computeStatus(row.original);
        let colorClass = "bg-muted text-muted-foreground";

        if (status === "Active") colorClass = "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30";
        else if (status === "Grace") colorClass = "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/40";
        else if (status === "Suspended") colorClass = "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900/40";

        return (
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${colorClass}`}>
            {status}
          </span>
        );
      }
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const madrassa = row.original;

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link href={`/super-admin/madrassas/${madrassa.id}`} className="cursor-pointer">
                  <Eye className="w-4 h-4 mr-2" />
                  View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/super-admin/subscriptions/${madrassa.id}`} className="cursor-pointer">
                  <ShieldAlert className="w-4 h-4 mr-2" />
                  Edit Subscription
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={`/super-admin/madrassas/${madrassa.id}/edit`} className="cursor-pointer">
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Details
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      }
    }
  ];

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">Madrassas</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            View and manage all registered madrassas.
          </p>
        </div>
        <Button className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs self-start sm:self-auto" asChild>
          <Link href="/super-admin/madrassas/new">
            <Plus className="w-4 h-4 mr-2" />
            Add New Madrassa
          </Link>
        </Button>
      </div>

      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-muted/20">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(["All", "Active", "Grace", "Suspended"] as FilterStatus[]).map(f => (
              <Button
                key={f}
                variant={filter === f ? "default" : "ghost"}
                size="sm"
                onClick={() => setFilter(f)}
                className={`rounded-xl text-xs font-semibold transition-all ${
                  filter === f 
                    ? 'bg-[#ABC270] text-[#473C33] shadow-xs hover:bg-[#ABC270]/90' 
                    : 'text-muted-foreground hover:bg-[#ABC270]/15 hover:text-[#473C33]'
                }`}
              >
                {f}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-xl border-[#E3DED4] dark:border-border/60 text-sm focus-visible:ring-[#ABC270]"
            />
          </div>
        </div>

        {/* Mobile Madrassa Cards */}
        <div className="p-4 space-y-3 sm:hidden">
          {isLoading ? (
            <div className="py-12 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#ABC270] mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Loading madrassas...</p>
            </div>
          ) : filteredMadrassas.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">
              No madrassas found matching your filters.
            </div>
          ) : (
            filteredMadrassas.map((m) => {
              const status = computeStatus(m);
              const expiry = m.subscriptionExpiry?.toDate();

              return (
                <div 
                  key={m.id}
                  className="p-4 rounded-xl border border-[#E3DED4] dark:border-border/60 bg-card shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">{m.name}</h3>
                      <p className="text-xs text-muted-foreground">{m.code} {m.city ? `• ${m.city}` : ""}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      status === "Active" 
                        ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30" 
                        : status === "Grace" 
                        ? "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/40" 
                        : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200"
                    }`}>
                      {status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs py-1 border-t border-border/40 text-muted-foreground">
                    <span>Plan: <strong className="text-foreground capitalize">{m.subscriptionPlan}</strong></span>
                    <span>Expires: <strong className="text-foreground">{expiry ? format(expiry, 'dd MMM yyyy') : 'N/A'}</strong></span>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-border/40">
                    <Button variant="outline" size="sm" asChild className="flex-1 h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]">
                      <Link href={`/super-admin/madrassas/${m.id}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild className="flex-1 h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]">
                      <Link href={`/super-admin/subscriptions/${m.id}`}>
                        <ShieldAlert className="w-3.5 h-3.5 mr-1" /> Plan
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 rounded-lg text-xs">
                      <Link href={`/super-admin/madrassas/${m.id}/edit`}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden sm:block p-0">
          {isLoading ? (
            <div className="py-16 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#ABC270] mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Loading madrassas...</p>
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredMadrassas}
              searchKey="name"
            />
          )}
        </div>
      </div>
    </div>
  );
}
