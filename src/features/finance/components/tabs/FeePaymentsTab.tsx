"use client";

import { useEffect, useState, useMemo } from "react";
import { QueryDocumentSnapshot } from "firebase/firestore";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { paymentService } from "@/features/fees/services/paymentService";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { DataTable } from "@/components/table/DataTable";
import { ColumnDef } from "@tanstack/react-table";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/stores/authStore";
import { FeePayment } from "@/types/schema";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreHorizontal, Ban, DollarSign, Activity, AlertCircle, Download, Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import dynamic from "next/dynamic";
import { formatCurrency } from "@/utils/format";
import { exportUtils } from "@/lib/exportUtils";

const ReceiptModal = dynamic(
  () => import("@/features/fees/components/ReceiptModal").then(m => ({ default: m.ReceiptModal })),
  { ssr: false }
);

export function FeePaymentsTab() {
  const { userData, currentAcademicYear } = useAuthStore();
  const PAYMENTS_PAGE_SIZE = 100;
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [categoriesMap, setCategoriesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterType, setFilterType] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);

  useEffect(() => {
    if (userData?.madrassaId && currentAcademicYear?.id) {
      fetchData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userData?.madrassaId, currentAcademicYear?.id]);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      paymentService.getPayments(userData!.madrassaId, {}, PAYMENTS_PAGE_SIZE),
      feeCategoryService.getFeeCategories(userData!.madrassaId, {}, 200)
    ]).then(([paymentsRes, categoriesRes]) => {
      const catMap: Record<string, string> = {
        "ADMISSION_FEE_GEN": "Admission Fee",
        "EXPENSE": "Expense",
        "DONATION": "Donation",
      };
      categoriesRes.categories.forEach(c => {
        catMap[c.id!] = c.name;
      });
      setCategoriesMap(catMap);
      setPayments(paymentsRes.payments);
      setLastDoc(paymentsRes.lastDoc);
      setHasMore(paymentsRes.payments.length === PAYMENTS_PAGE_SIZE);
      setLoading(false);
    });
  };

  const handleLoadMore = async () => {
    if (!userData?.madrassaId || !lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await paymentService.getPayments(
        userData.madrassaId,
        {},
        PAYMENTS_PAGE_SIZE,
        lastDoc
      );
      setPayments((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...res.payments.filter((p) => !seen.has(p.id))];
      });
      setLastDoc(res.lastDoc);
      setHasMore(res.payments.length === PAYMENTS_PAGE_SIZE);
    } catch {
      toast.error("Failed to load more payments");
    } finally {
      setLoadingMore(false);
    }
  };

  const handleVoidPayment = async (paymentId: string) => {
    if (!confirm("Are you sure you want to VOID this payment? This will roll back the student's fee balances.")) return;
    try {
      await paymentService.deletePayment(paymentId);
      toast.success("Payment voided successfully");
      fetchData();
    } catch (error: any) {
      toast.error(error.message || "Failed to void payment");
    }
  };

  const columns: ColumnDef<any>[] = [
    {
      id: "transactionType",
      header: "Type",
      cell: ({ row }) => {
        const type = (row.original as any).transactionType || "FEE";
        const color = type === "EXPENSE" ? "destructive" : type === "DONATION" ? "rose" : "default";
        const label = type === "EXPENSE" ? "Expense" : type === "DONATION" ? "Donation" : "Fee";
        return <Badge variant={color as any} className={type === "DONATION" ? "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-400" : ""}>{label}</Badge>;
      }
    },
    {
      accessorKey: "paymentNo",
      header: "Receipt No",
      cell: ({ row }) => <div className="font-medium">{row.getValue("paymentNo")}</div>
    },
    {
      accessorKey: "paymentDate",
      header: "Date",
      cell: ({ row }) => {
        const date: any = row.getValue("paymentDate");
        return <div>{date ? format((date as any).toDate(), "dd MMM yyyy") : "-"}</div>;
      }
    },
    {
      accessorKey: "studentId",
      header: "Student ID",
    },
    {
      accessorKey: "feeCategoryId",
      header: "Category / Description",
      cell: ({ row }) => {
        const type = (row.original as any).transactionType;
        if (type === "EXPENSE" || type === "DONATION") {
          return <div className="text-muted-foreground text-sm">{(row.original as any).remarks || "-"}</div>;
        }
        const feeName = (row.original as any).feeName;
        const categoryName = categoriesMap[row.getValue("feeCategoryId") as string] || "Unknown";
        return (
          <div>
            <div className="font-medium text-sm">{feeName || categoryName}</div>
            {feeName && categoryName !== feeName && (
              <div className="text-xs text-muted-foreground">{categoryName}</div>
            )}
          </div>
        );
      }
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => <div className="text-green-600 font-medium">₹{row.getValue("amount")}</div>
    },
    {
      accessorKey: "paymentMethod",
      header: "Method",
      cell: ({ row }) => <Badge variant="outline">{row.getValue("paymentMethod")}</Badge>
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const status = row.getValue("status") as string;
        return (
          <Badge variant={(status === "ACTIVE" ? "success" : "destructive") as any}>
            {status}
          </Badge>
        );
      }
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const payment = row.original;
        const isVoided = payment.status === "VOID" || payment.status === "REJECTED";
        const isNonFee = (payment as any).transactionType === "EXPENSE" || (payment as any).transactionType === "DONATION";
        
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setSelectedReceipt(payment)}>
                <Printer className="mr-2 h-4 w-4" /> View Receipt
              </DropdownMenuItem>
              {!isNonFee && (
                <DropdownMenuItem 
                  onClick={() => handleVoidPayment(payment.id)}
                  disabled={isVoided}
                  className="text-red-600 focus:text-red-700"
                >
                  <Ban className="mr-2 h-4 w-4" />
                  Void Payment
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      }
    }
  ];

  const handleExport = async () => {
    const data = filteredPayments.map(p => ({
      "Receipt No": p.paymentNo,
      "Date": typeof (p.paymentDate as any)?.toDate === 'function' ? format((p.paymentDate as any).toDate(), "dd MMM yyyy") : "-",
      "Type": (p as any).transactionType || "FEE",
      "Student ID": p.studentId,
      "Fee / Month": (p as any).feeName || categoriesMap[p.feeCategoryId] || p.feeCategoryId,
      "Category": categoriesMap[p.feeCategoryId] || p.feeCategoryId,
      "Amount": p.amount,
      "Method": p.paymentMethod,
      "Status": p.status,
      "Remarks": p.remarks || "",
    }));
    await exportUtils.exportToCSV(data, "payment_history");
    toast.success("Payment history exported");
  };

  const filteredPayments = useMemo(() => {
    return payments.filter(p => {
      const matchStatus = filterStatus === "ALL" || p.status === filterStatus;
      const pType = (p as any).transactionType || "FEE";
      const matchType = filterType === "ALL" || pType === filterType;
      const matchSearch = searchTerm === "" || p.paymentNo.toLowerCase().includes(searchTerm.toLowerCase());
      return matchStatus && matchType && matchSearch;
    });
  }, [payments, filterStatus, filterType, searchTerm]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
        <span className="text-sm font-medium">Loading payment history...</span>
      </div>
    );
  }

  const feePayments = payments.filter(p => !((p as any).transactionType) || (p as any).transactionType === "FEE");
  const recentCollected = feePayments.filter(p => p.status === "ACTIVE").reduce((sum, p) => sum + p.amount, 0);
  const recentVoided = feePayments.filter(p => p.status === "VOID" || p.status === "REJECTED").length;

  return (
    <>
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 mt-6">
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="shadow-md hover:shadow-lg transition-all border border-border/50 rounded-xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border/50 bg-muted/20">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Recent Collected</CardTitle>
            <div className="p-2 bg-emerald-500/10 text-emerald-500 rounded-full shadow-sm ring-1 ring-emerald-500/20">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="text-3xl font-black text-foreground">{formatCurrency(recentCollected)}</div>
            <p className="text-sm text-muted-foreground mt-2 font-medium">Sum of active payments</p>
          </CardContent>
        </Card>
        
        <Card className="shadow-md hover:shadow-lg transition-all border border-border/50 rounded-xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border/50 bg-muted/20">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Recent Transactions</CardTitle>
            <div className="p-2 bg-blue-500/10 text-blue-500 rounded-full shadow-sm ring-1 ring-blue-500/20">
              <Activity className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="text-3xl font-black text-foreground">{payments.length}</div>
            <p className="text-sm text-muted-foreground mt-2 font-medium">Total receipts generated</p>
          </CardContent>
        </Card>

        <Card className="shadow-md hover:shadow-lg transition-all border border-border/50 rounded-xl overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between pb-4 border-b border-border/50 bg-muted/20">
            <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Recent Voided</CardTitle>
            <div className="p-2 bg-red-500/10 text-red-500 rounded-full shadow-sm ring-1 ring-red-500/20">
              <AlertCircle className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="text-3xl font-black text-foreground">{recentVoided}</div>
            <p className="text-sm text-muted-foreground mt-2 font-medium">Transactions marked as void</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border-0 shadow-md">
        <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
          <CardTitle className="text-xl font-bold text-[#473C33] dark:text-[#F5F3EF]">Payment History</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Input 
                placeholder="Search receipt or student..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-3 h-10 rounded-xl border-[#E3DED4] dark:border-border/60 focus-visible:ring-[#ABC270]"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[140px] h-10 rounded-xl border-[#E3DED4] dark:border-border/60">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="FEE">Fee Payments</SelectItem>
                <SelectItem value="EXPENSE">Expenses</SelectItem>
                <SelectItem value="DONATION">Donations</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[130px] h-10 rounded-xl border-[#E3DED4] dark:border-border/60">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="VOID">Void</SelectItem>
              </SelectContent>
            </Select>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleExport} 
              disabled={filteredPayments.length === 0}
              className="h-10 rounded-xl border-[#E3DED4] dark:border-border/60 font-medium hover:bg-[#ABC270]/10 hover:text-[#473C33] dark:hover:text-[#ABC270]"
            >
              <Download className="h-4 w-4 mr-2" /> Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Mobile Payment Cards */}
          <div className="space-y-3 sm:hidden">
            {filteredPayments.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground border border-dashed border-[#E3DED4] rounded-2xl p-6">
                No payments found matching your criteria.
              </div>
            ) : (
              filteredPayments.map((p) => {
                const type = (p as any).transactionType || "FEE";
                const isExpense = type === "EXPENSE";
                const isDonation = type === "DONATION";
                const feeName = (p as any).feeName;
                const categoryName = categoriesMap[p.feeCategoryId] || "Fee";
                const isVoided = p.status === "VOID" || p.status === "REJECTED";
                const dateVal: any = p.paymentDate;

                return (
                  <div 
                    key={p.id}
                    className="p-4 rounded-2xl border border-[#E3DED4] dark:border-border/60 bg-card shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">
                            {p.paymentNo}
                          </span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            isExpense 
                              ? "bg-[#FDA769]/20 text-[#FDA769] border border-[#FDA769]/30" 
                              : isDonation 
                              ? "bg-[#FEC868]/20 text-[#473C33] dark:text-[#FEC868] border border-[#FEC868]/30" 
                              : "bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] border border-[#ABC270]/30"
                          }`}>
                            {isExpense ? "Expense" : isDonation ? "Donation" : "Fee"}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {dateVal ? format(typeof dateVal.toDate === "function" ? dateVal.toDate() : new Date(dateVal), "dd MMM yyyy") : "-"}
                          {p.studentId && ` • ID: ${p.studentId}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-bold text-[#473C33] dark:text-[#ABC270]">
                          ₹{p.amount?.toLocaleString()}
                        </div>
                        <span className={`text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${
                          p.status === "ACTIVE" 
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400" 
                            : "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400"
                        }`}>
                          {p.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-border/40">
                      <div className="truncate max-w-[200px] text-muted-foreground">
                        {isExpense || isDonation 
                          ? ((p as any).remarks || "-") 
                          : (feeName || categoryName)}
                        {p.paymentMethod && <span className="ml-1 opacity-75">({p.paymentMethod})</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => setSelectedReceipt(p)}
                          className="h-8 px-2.5 text-xs rounded-lg text-[#473C33] dark:text-[#ABC270] hover:bg-[#ABC270]/15"
                        >
                          <Printer className="h-3.5 w-3.5 mr-1" /> Receipt
                        </Button>
                        {!isExpense && !isDonation && !isVoided && p.id && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleVoidPayment(p.id!)}
                            className="h-8 px-2 text-xs rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View */}
          <div className="hidden sm:block">
            <DataTable columns={columns} data={filteredPayments} />
          </div>

          {hasMore && (
            <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-border/60 text-xs text-muted-foreground">
              <span>Showing latest {payments.length} payments</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="h-8 rounded-xl text-xs font-semibold"
              >
                {loadingMore && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Load More Payments
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>

    <ReceiptModal
      payment={selectedReceipt}
      onClose={() => setSelectedReceipt(null)}
    />
  </>);
}
