"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/stores/authStore";
import { expenseService } from "@/features/finance/services/expenseService";
import { donationService } from "@/features/finance/services/donationService";
import { Expense, Donation } from "@/types/schema";
import { exportUtils } from "@/lib/exportUtils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2, Wallet, Heart, Download } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

type Section = "EXPENSES" | "DONATIONS";

export function RecordsTab() {
  const { userData } = useAuthStore();
  const [section, setSection] = useState<Section>("EXPENSES");

  // ---- Expenses ----
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expLoading, setExpLoading] = useState(true);
  const [expDialogOpen, setExpDialogOpen] = useState(false);
  const [expSubmitting, setExpSubmitting] = useState(false);
  const [expAmount, setExpAmount] = useState("");
  const [expDesc, setExpDesc] = useState("");

  const loadExpenses = async () => {
    if (!userData?.madrassaId) return;
    setExpLoading(true);
    try { setExpenses(await expenseService.getExpensesByMadrassa(userData.madrassaId)); }
    catch { toast.error("Failed to load expenses"); }
    finally { setExpLoading(false); }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expAmount || !expDesc) { toast.error("Please fill all fields"); return; }
    try {
      setExpSubmitting(true);
      const recordedBy = userData?.id || userData?.uid || "SYSTEM";
      await expenseService.createExpense(userData!.madrassaId, parseFloat(expAmount), expDesc, recordedBy);
      toast.success("Expense recorded");
      setExpAmount(""); setExpDesc(""); setExpDialogOpen(false);
      loadExpenses();
    } catch { toast.error("Failed to record expense"); }
    finally { setExpSubmitting(false); }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    try { await expenseService.deleteExpense(id); toast.success("Deleted"); loadExpenses(); }
    catch { toast.error("Failed to delete expense"); }
  };

  // ---- Donations ----
  const [donations, setDonations] = useState<Donation[]>([]);
  const [donLoading, setDonLoading] = useState(true);
  const [donDialogOpen, setDonDialogOpen] = useState(false);
  const [donSubmitting, setDonSubmitting] = useState(false);
  const [donorName, setDonorName] = useState("");
  const [donorContact, setDonorContact] = useState("");
  const [purpose, setPurpose] = useState("");
  const [donAmount, setDonAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "BANK" | "UPI" | "OTHER">("CASH");

  const loadDonations = async () => {
    if (!userData?.madrassaId) return;
    setDonLoading(true);
    try { setDonations(await donationService.getDonationsByMadrassa(userData.madrassaId)); }
    catch { toast.error("Failed to load donations"); }
    finally { setDonLoading(false); }
  };

  const handleAddDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorName || !donAmount) { toast.error("Donor name and amount are required"); return; }
    try {
      setDonSubmitting(true);
      const recordedBy = userData?.id || userData?.uid || "SYSTEM";
      await donationService.createDonation(userData!.madrassaId, donorName, parseFloat(donAmount), paymentMethod, recordedBy, donorContact, purpose);
      toast.success("Donation recorded");
      setDonorName(""); setDonorContact(""); setPurpose(""); setDonAmount(""); setPaymentMethod("CASH");
      setDonDialogOpen(false);
      loadDonations();
    } catch { toast.error("Failed to record donation"); }
    finally { setDonSubmitting(false); }
  };

  const handleDeleteDonation = async (id: string) => {
    if (!confirm("Delete this donation record?")) return;
    try { await donationService.deleteDonation(id); toast.success("Deleted"); loadDonations(); }
    catch { toast.error("Failed to delete"); }
  };

  useEffect(() => {
    loadExpenses();
    loadDonations();
  }, [userData?.madrassaId]);

  const expTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const donTotal = donations.reduce((s, d) => s + d.amount, 0);

  return (
    <div className="space-y-5">
      {/* Section Toggle */}
      <div className="inline-flex items-center gap-1.5 p-1.5 bg-muted/60 rounded-2xl border border-border w-full sm:w-auto">
        <button
          onClick={() => setSection("EXPENSES")}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex-1 sm:flex-initial cursor-pointer ${
            section === "EXPENSES" ? "bg-[#ABC270] text-[#473C33] font-bold shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Wallet className="h-4 w-4" />
          <span>Expenses</span>
          <span className="bg-muted text-muted-foreground text-[11px] px-2 py-0.5 rounded-full font-bold ml-1">
            {expenses.length}
          </span>
        </button>
        <button
          onClick={() => setSection("DONATIONS")}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex-1 sm:flex-initial cursor-pointer ${
            section === "DONATIONS" ? "bg-[#ABC270] text-[#473C33] font-bold shadow-xs" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Heart className="h-4 w-4" />
          <span>Donations</span>
          <span className="bg-muted text-muted-foreground text-[11px] px-2 py-0.5 rounded-full font-bold ml-1">
            {donations.length}
          </span>
        </button>
      </div>

      {/* ====== EXPENSES ====== */}
      {section === "EXPENSES" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-bold text-lg text-foreground">Institution Expenses</h3>
              <p className="text-sm text-muted-foreground mt-0.5 font-medium">
                Total: <span className="font-bold text-[#FDA769]">Rs.{expTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={expenses.length === 0} 
                className="rounded-xl border-border h-9 px-3.5 text-xs font-semibold hover:bg-muted"
                onClick={async () => {
                  await exportUtils.exportToCSV(expenses.map(e => ({ 
                    "Date": (e.date as any)?.toDate ? format((e.date as any).toDate(), "dd MMM yyyy") : "-", 
                    "Description": e.description, 
                    "Amount": e.amount 
                  })), "expenses");
                  toast.success("Exported");
                }}
              >
                <Download className="h-4 w-4 mr-1.5" /> Export
              </Button>
              <Dialog open={expDialogOpen} onOpenChange={setExpDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs h-9 px-4 text-xs gap-1.5 flex-1 sm:flex-none">
                    <Plus className="h-4 w-4" /> Add Expense
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md rounded-2xl">
                  <DialogHeader><DialogTitle className="text-lg font-bold">Record Expense</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddExpense} className="space-y-4 mt-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amount (Rs.) *</Label>
                      <Input type="number" step="0.01" value={expAmount} onChange={e => setExpAmount(e.target.value)} placeholder="e.g. 500" required className="h-10 rounded-xl border-border text-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description *</Label>
                      <Input value={expDesc} onChange={e => setExpDesc(e.target.value)} placeholder="e.g. Electric bill, books, repair..." required className="h-10 rounded-xl border-border text-sm" />
                    </div>
                    <Button type="submit" className="w-full rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold h-10 shadow-xs" disabled={expSubmitting}>
                      {expSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Save Expense
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {expLoading ? (
            <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" /></div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="grid grid-cols-1 gap-3 sm:hidden">
                {expenses.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
                    <p className="font-bold text-base text-foreground">No expenses recorded yet</p>
                  </div>
                ) : (
                  expenses.map(e => (
                    <div key={e.id} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-base text-foreground leading-snug">{e.description}</p>
                          <p className="text-xs text-muted-foreground font-medium mt-0.5">
                            {(e.date as any)?.toDate ? format((e.date as any).toDate(), "dd MMM yyyy") : "—"}
                          </p>
                        </div>
                        <span className="font-black text-sm text-[#FDA769]">Rs.{e.amount.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="pt-2 border-t border-border/60 flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteExpense(e.id as string)} className="h-8 text-xs text-destructive hover:bg-destructive/10 rounded-xl">
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden hidden sm:block">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-b border-border/80 bg-muted/30">
                          <TableHead className="pl-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Date</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Description</TableHead>
                          <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Amount</TableHead>
                          <TableHead className="w-16 text-right pr-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-border">
                        {expenses.length === 0 ? (
                          <TableRow><TableCell colSpan={4} className="text-center p-8 text-muted-foreground">No expenses recorded yet.</TableCell></TableRow>
                        ) : (
                          expenses.map(e => (
                            <TableRow key={e.id} className="hover:bg-muted/20 transition-colors">
                              <TableCell className="pl-6 text-sm text-muted-foreground font-medium">
                                {(e.date as any)?.toDate ? format((e.date as any).toDate(), "dd MMM yyyy") : "-"}
                              </TableCell>
                              <TableCell className="font-bold text-sm text-foreground">{e.description}</TableCell>
                              <TableCell className="text-right font-black text-sm text-[#FDA769]">
                                -Rs.{e.amount.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right pr-6">
                                <Button variant="ghost" size="icon" onClick={() => handleDeleteExpense(e.id as string)} className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-lg">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                      {expenses.length > 0 && (
                        <tfoot>
                          <TableRow className="bg-muted/40 border-t border-border font-semibold">
                            <TableCell colSpan={2} className="pl-6 text-sm font-bold text-foreground">Total</TableCell>
                            <TableCell className="text-right text-[#FDA769] font-black text-base">
                              -Rs.{expTotal.toFixed(2)}
                            </TableCell>
                            <TableCell />
                          </TableRow>
                        </tfoot>
                      )}
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ====== DONATIONS ====== */}
      {section === "DONATIONS" && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-bold text-lg text-foreground">Donations Received</h3>
              <p className="text-sm text-muted-foreground mt-0.5 font-medium">
                Total received: <span className="font-bold text-[#473C33] dark:text-[#ABC270]">Rs.{donTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button 
                variant="outline" 
                size="sm" 
                disabled={donations.length === 0} 
                className="rounded-xl border-border h-9 px-3.5 text-xs font-semibold hover:bg-muted"
                onClick={async () => {
                  await exportUtils.exportToCSV(donations.map(d => ({ 
                    "Date": (d.date as any)?.toDate ? format((d.date as any).toDate(), "dd MMM yyyy") : "-", 
                    "Donor": d.donorName || "-", 
                    "Purpose": d.purpose || "-", 
                    "Amount": d.amount, 
                    "Method": d.paymentMethod 
                  })), "donations");
                  toast.success("Exported");
                }}
              >
                <Download className="h-4 w-4 mr-1.5" /> Export
              </Button>
              <Dialog open={donDialogOpen} onOpenChange={setDonDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold shadow-xs h-9 px-4 text-xs gap-1.5 flex-1 sm:flex-none">
                    <Plus className="h-4 w-4" /> Record Donation
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md rounded-2xl">
                  <DialogHeader><DialogTitle className="text-lg font-bold">Record Donation</DialogTitle></DialogHeader>
                  <form onSubmit={handleAddDonation} className="space-y-3.5 mt-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Donor Name *</Label>
                        <Input value={donorName} onChange={e => setDonorName(e.target.value)} placeholder="Full name" required className="h-10 rounded-xl border-border text-sm" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contact</Label>
                        <Input value={donorContact} onChange={e => setDonorContact(e.target.value)} placeholder="Phone" className="h-10 rounded-xl border-border text-sm" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Purpose / Notes</Label>
                      <Input value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="e.g. Building fund, Ramadan aid" className="h-10 rounded-xl border-border text-sm" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amount (Rs.) *</Label>
                        <Input type="number" step="0.01" value={donAmount} onChange={e => setDonAmount(e.target.value)} placeholder="0.00" required className="h-10 rounded-xl border-border text-sm" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment Method</Label>
                        <Select value={paymentMethod} onValueChange={v => setPaymentMethod(v as any)}>
                          <SelectTrigger className="h-10 rounded-xl border-border text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-border">
                            <SelectItem value="CASH">Cash</SelectItem>
                            <SelectItem value="BANK">Bank Transfer</SelectItem>
                            <SelectItem value="UPI">UPI</SelectItem>
                            <SelectItem value="OTHER">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <Button type="submit" className="w-full rounded-xl bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold h-10 shadow-xs" disabled={donSubmitting}>
                      {donSubmitting && <Loader2 className="h-4 w-4 animate-spin mr-2" />} Save Donation
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {donLoading ? (
            <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-[#ABC270]" /></div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="grid grid-cols-1 gap-3 sm:hidden">
                {donations.length === 0 ? (
                  <div className="p-8 text-center text-muted-foreground bg-card rounded-2xl border border-dashed border-border/80">
                    <p className="font-bold text-base text-foreground">No donations recorded yet</p>
                  </div>
                ) : (
                  donations.map(d => (
                    <div key={d.id} className="p-4 rounded-2xl border border-border bg-card shadow-2xs space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-base text-foreground leading-snug">{d.donorName || "Anonymous"}</p>
                            <span className="text-[10px] font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] px-2 py-0.5 rounded-lg">
                              {d.paymentMethod}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground font-medium mt-0.5">
                            {(d.date as any)?.toDate ? format((d.date as any).toDate(), "dd MMM yyyy") : "—"} {d.purpose ? `· ${d.purpose}` : ""}
                          </p>
                        </div>
                        <span className="font-black text-sm text-[#473C33] dark:text-[#ABC270]">Rs.{d.amount.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="pt-2 border-t border-border/60 flex justify-end">
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteDonation(d.id as string)} className="h-8 text-xs text-destructive hover:bg-destructive/10 rounded-xl">
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <Card className="rounded-2xl border-border bg-card shadow-xs overflow-hidden hidden sm:block">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="border-b border-border/80 bg-muted/30">
                          <TableHead className="pl-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Date</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Donor</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Purpose</TableHead>
                          <TableHead className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Method</TableHead>
                          <TableHead className="text-right font-semibold text-xs uppercase tracking-wider text-muted-foreground">Amount</TableHead>
                          <TableHead className="w-16 text-right pr-6 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody className="divide-y divide-border">
                        {donations.length === 0 ? (
                          <TableRow><TableCell colSpan={6} className="text-center p-8 text-muted-foreground">No donations recorded yet.</TableCell></TableRow>
                        ) : (
                          donations.map(d => (
                            <TableRow key={d.id} className="hover:bg-muted/20 transition-colors">
                              <TableCell className="pl-6 text-sm text-muted-foreground font-medium">
                                {(d.date as any)?.toDate ? format((d.date as any).toDate(), "dd MMM yyyy") : "-"}
                              </TableCell>
                              <TableCell className="font-bold text-sm text-foreground">{d.donorName || "-"}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{(d as any).purpose || "-"}</TableCell>
                              <TableCell>
                                <span className="text-xs font-bold bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] px-2.5 py-1 rounded-lg">
                                  {d.paymentMethod}
                                </span>
                              </TableCell>
                              <TableCell className="text-right font-black text-sm text-[#473C33] dark:text-[#ABC270]">
                                Rs.{d.amount.toFixed(2)}
                              </TableCell>
                              <TableCell className="text-right pr-6">
                                <Button variant="ghost" size="icon" onClick={() => handleDeleteDonation(d.id as string)} className="h-8 w-8 text-destructive hover:bg-destructive/10 rounded-lg">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                      {donations.length > 0 && (
                        <tfoot>
                          <TableRow className="bg-muted/40 border-t border-border font-semibold">
                            <TableCell colSpan={4} className="pl-6 text-sm font-bold text-foreground">Total Received</TableCell>
                            <TableCell className="text-right text-[#473C33] dark:text-[#ABC270] font-black text-base">
                              Rs.{donTotal.toFixed(2)}
                            </TableCell>
                            <TableCell />
                          </TableRow>
                        </tfoot>
                      )}
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}