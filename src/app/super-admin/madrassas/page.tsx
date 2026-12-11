"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Search,
  Eye,
  Edit2,
  ShieldAlert,
  Loader2,
  Copy,
  Check,
  KeyRound,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/table/DataTable";
import Link from "next/link";
import {
  madrassaService,
  ManagerCredentialSummary,
} from "@/features/super-admin/services/madrassaService";
import { Madrassa } from "@/types/schema";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuthStore } from "@/stores/authStore";
import { toast } from "sonner";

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
  const { userData } = useAuthStore();
  const [madrassas, setMadrassas] = useState<Madrassa[]>([]);
  const [credMap, setCredMap] = useState<Record<string, ManagerCredentialSummary>>({});
  const [revealedTempPasswords, setRevealedTempPasswords] = useState<Record<string, string>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("All");
  const [deleteTarget, setDeleteTarget] = useState<Madrassa | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadMadrassas = async () => {
    try {
      const [data, creds] = await Promise.all([
        madrassaService.getAllMadrassas(),
        madrassaService.getManagementCredentialsMap().catch(() => ({})),
      ]);
      setMadrassas(data);
      setCredMap(creds);
    } catch (error) {
      console.error("Failed to fetch madrassas", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMadrassas();
  }, []);

  const handleConfirmDeleteMadrassa = async () => {
    if (!deleteTarget) return;
    const mId = deleteTarget.id || deleteTarget.code;
    if (!mId) return;
    setDeleting(true);
    try {
      await madrassaService.deleteMadrassaAccount(mId);
      toast.success(`${deleteTarget.name} and its login accounts deleted`);
      setDeleteTarget(null);
      await loadMadrassas();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete madrassa account");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopy = async (key: string, text: string, label = "Value") => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied: ${text}`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleGenerateTempPassword = async (mId: string, cred: ManagerCredentialSummary) => {
    const actorUid = userData?.uid || userData?.id || "SUPER_ADMIN";
    setBusyRowId(mId);
    try {
      const tempPass = await madrassaService.regeneratePendingManagerPassword(
        cred.docId,
        actorUid
      );
      setRevealedTempPasswords((prev) => ({ ...prev, [mId]: tempPass }));
      toast.success("New temporary password generated. Click Copy to share it.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate password");
    } finally {
      setBusyRowId(null);
    }
  };

  const filteredMadrassas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return madrassas.filter((m) => {
      const computed = computeStatus(m);
      const matchesFilter = filter === "All" || computed === filter;
      const cred = credMap[m.code || m.id || ""];
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        (cred?.loginEmail || "").toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [madrassas, credMap, filter, searchQuery]);

  const columns: ColumnDef<Madrassa>[] = [
    {
      accessorKey: "name",
      header: "Madrassa Name",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-[#473C33] dark:text-[#F5F3EF]">
            {row.original.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.original.code} {row.original.city ? `• ${row.original.city}` : ""}
          </p>
        </div>
      ),
    },
    {
      id: "loginEmail",
      header: "Login Email",
      cell: ({ row }) => {
        const mId = row.original.code || row.original.id || "";
        const cred = credMap[mId];
        const loginEmail = cred?.loginEmail || "";
        if (!loginEmail) {
          return <span className="text-xs text-muted-foreground">Not linked</span>;
        }
        return (
          <div className="flex items-center gap-1.5 max-w-[230px]">
            <span className="font-mono text-xs bg-muted/60 border border-border/60 rounded-md px-2 py-1 truncate">
              {loginEmail}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={() => handleCopy(`email-${mId}`, loginEmail, "Login Email")}
              title="Copy Login Email"
            >
              {copiedKey === `email-${mId}` ? (
                <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        );
      },
    },
    {
      id: "passwordAccess",
      header: "Password / Access",
      cell: ({ row }) => {
        const mId = row.original.code || row.original.id || "";
        const cred = credMap[mId];
        if (!cred) {
          return <span className="text-xs text-muted-foreground">-</span>;
        }

        const isBusy = busyRowId === mId;
        const tempPass = revealedTempPasswords[mId];

        if (cred.isPending) {
          if (tempPass) {
            return (
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/40 rounded-md px-2 py-1">
                  {tempPass}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() =>
                    handleCopy(
                      `creds-${mId}`,
                      `Email: ${cred.loginEmail}\nTemp Password: ${tempPass}`,
                      "Login & Password"
                    )
                  }
                  title="Copy Email & Temp Password"
                >
                  {copiedKey === `creds-${mId}` ? (
                    <Check className="h-3.5 w-3.5 text-[#5A7224] dark:text-[#ABC270]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            );
          }

          return (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => handleGenerateTempPassword(mId, cred)}
              className="h-7 px-2.5 rounded-lg text-xs font-semibold"
              title="Generate & display a new temporary password for first login"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 mr-1 text-amber-600" />
              )}
              New Temp Pass
            </Button>
          );
        }

        return (
          <span className="inline-flex items-center rounded-md bg-[#ABC270]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#473C33] dark:text-[#ABC270]">
            Activated
          </span>
        );
      },
    },
    {
      accessorKey: "subscriptionPlan",
      header: "Subscription Plan",
      cell: ({ row }) => (
        <span className="text-sm font-medium capitalize">
          {row.original.subscriptionPlan.toLowerCase()}
        </span>
      ),
    },
    {
      accessorKey: "subscriptionExpiry",
      header: "Expiry Date",
      cell: ({ row }) => {
        const date = row.original.subscriptionExpiry?.toDate();
        return date ? (
          <span className="text-sm font-medium">{format(date, "dd MMM yyyy")}</span>
        ) : (
          <span className="text-sm text-muted-foreground">N/A</span>
        );
      },
    },
    {
      id: "statusBadge",
      header: "Status",
      cell: ({ row }) => {
        const status = computeStatus(row.original);
        let colorClass = "bg-muted text-muted-foreground";

        if (status === "Active")
          colorClass =
            "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30";
        else if (status === "Grace")
          colorClass =
            "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/40";
        else if (status === "Suspended")
          colorClass =
            "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-900/40";

        return (
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${colorClass}`}>
            {status}
          </span>
        );
      },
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
                <Link
                  href={`/super-admin/madrassas/${madrassa.id}`}
                  className="cursor-pointer"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  View
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link
                  href={`/super-admin/subscriptions/${madrassa.id}`}
                  className="cursor-pointer"
                >
                  <ShieldAlert className="w-4 h-4 mr-2" />
                  Edit Subscription
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link
                  href={`/super-admin/madrassas/${madrassa.id}/edit`}
                  className="cursor-pointer"
                >
                  <Edit2 className="w-4 h-4 mr-2" />
                  Edit Details
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteTarget(madrassa)}
                className="cursor-pointer text-destructive focus:text-destructive"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete Account
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-6 pb-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#473C33] dark:text-[#F5F3EF]">
            Madrassas
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            View and manage all registered madrassas and their manager login details.
          </p>
        </div>
        <Button
          className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs self-start sm:self-auto"
          asChild
        >
          <Link href="/super-admin/madrassas/new">
            <Plus className="w-4 h-4 mr-2" />
            Add New Madrassa
          </Link>
        </Button>
      </div>

      <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-muted/20">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {(["All", "Active", "Grace", "Suspended"] as FilterStatus[]).map((f) => (
              <Button
                key={f}
                variant={filter === f ? "default" : "ghost"}
                size="sm"
                onClick={() => setFilter(f)}
                className={`rounded-xl text-xs font-semibold transition-all ${filter === f
                  ? "bg-[#ABC270] text-[#473C33] shadow-xs hover:bg-[#ABC270]/90"
                  : "text-muted-foreground hover:bg-[#ABC270]/15 hover:text-[#473C33]"
                  }`}
              >
                {f}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, code, or email..."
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
              const mId = m.code || m.id || "";
              const status = computeStatus(m);
              const expiry = m.subscriptionExpiry?.toDate();
              const cred = credMap[mId];
              const tempPass = revealedTempPasswords[mId];
              const isBusy = busyRowId === mId;

              return (
                <div
                  key={m.id}
                  className="p-4 rounded-xl border border-[#E3DED4] dark:border-border/60 bg-card shadow-2xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">
                        {m.name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {m.code} {m.city ? `• ${m.city}` : ""}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${status === "Active"
                        ? "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30"
                        : status === "Grace"
                          ? "bg-[#FEC868]/25 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/40"
                          : "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200"
                        }`}
                    >
                      {status}
                    </span>
                  </div>

                  {cred && (
                    <div className="rounded-lg bg-muted/40 border border-border/50 p-2.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground shrink-0">Login Email:</span>
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-mono truncate font-medium">
                            {cred.loginEmail}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(`m-email-${mId}`, cred.loginEmail, "Login Email")
                            }
                            className="p-1 rounded hover:bg-muted shrink-0"
                            title="Copy Email"
                          >
                            {copiedKey === `m-email-${mId}` ? (
                              <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground shrink-0">Password:</span>
                        {cred.isPending ? (
                          tempPass ? (
                            <div className="flex items-center gap-1">
                              <span className="font-mono font-bold text-[#5A7224] dark:text-[#ABC270]">
                                {tempPass}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    `m-creds-${mId}`,
                                    `Email: ${cred.loginEmail}\nTemp Password: ${tempPass}`,
                                    "Login & Password"
                                  )
                                }
                                className="p-1 rounded hover:bg-muted"
                              >
                                {copiedKey === `m-creds-${mId}` ? (
                                  <Check className="h-3.5 w-3.5 text-[#ABC270]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleGenerateTempPassword(mId, cred)}
                              className="h-7 px-2 text-[11px]"
                            >
                              New Temp Pass
                            </Button>
                          )
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-[#ABC270]/15 px-2 py-0.5 text-[11px] font-semibold text-[#473C33] dark:text-[#ABC270]">
                            Activated
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs py-1 border-t border-border/40 text-muted-foreground">
                    <span>
                      Plan:{" "}
                      <strong className="text-foreground capitalize">
                        {m.subscriptionPlan}
                      </strong>
                    </span>
                    <span>
                      Expires:{" "}
                      <strong className="text-foreground">
                        {expiry ? format(expiry, "dd MMM yyyy") : "N/A"}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-border/40">
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="flex-1 h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]"
                    >
                      <Link href={`/super-admin/madrassas/${m.id}`}>
                        <Eye className="w-3.5 h-3.5 mr-1" /> View
                      </Link>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="flex-1 h-8 rounded-lg text-xs font-semibold hover:bg-[#ABC270]/15 hover:text-[#473C33]"
                    >
                      <Link href={`/super-admin/subscriptions/${m.id}`}>
                        <ShieldAlert className="w-3.5 h-3.5 mr-1" /> Plan
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      className="h-8 px-2.5 rounded-lg text-xs"
                    >
                      <Link href={`/super-admin/madrassas/${m.id}/edit`}>
                        <Edit2 className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(m)}
                      className="h-8 px-2.5 rounded-lg text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
                      title="Delete Madrassa Account"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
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

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Madrassa & Accounts?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete <strong>{deleteTarget?.name}</strong> ({deleteTarget?.code}) along with all its pending and user profile records in Firestore.
              {deleteTarget?.studentCount && deleteTarget.studentCount > 0
                ? ` Warning: This madrassa currently has ${deleteTarget.studentCount} active student(s).`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirmDeleteMadrassa();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete Account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
