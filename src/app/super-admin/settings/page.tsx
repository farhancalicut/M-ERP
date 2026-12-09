"use client";

import { useEffect, useState } from "react";
import { Plus, Edit2, CreditCard, Settings, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { PlatformSubscriptionPlan, PlatformBoard } from "@/types/schema";
import { settingsService } from "@/features/super-admin/services/settingsService";
import { platformSettingsService } from "@/features/super-admin/services/platformSettingsService";
import { useAuthStore } from "@/stores/authStore";

const planSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  amount: z.coerce.number().min(0, "Amount must be 0 or greater"),
  studentLimit: z.string().min(1, "Student limit is required"),
  isTrial: z.boolean().default(false),
  trialDays: z.coerce.number().optional(),
});

const boardSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  code: z.string().min(2, "Code must be at least 2 characters"),
});

type PlanFormValues = z.infer<typeof planSchema>;
type BoardFormValues = z.infer<typeof boardSchema>;

export default function SettingsPage() {
  const { userData } = useAuthStore();

  const [plans, setPlans] = useState<PlatformSubscriptionPlan[]>([]);
  const [boards, setBoards] = useState<PlatformBoard[]>([]);

  const [isLoadingPlans, setIsLoadingPlans] = useState(true);
  const [isLoadingBoards, setIsLoadingBoards] = useState(true);

  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false);
  const [isBoardDialogOpen, setIsBoardDialogOpen] = useState(false);

  const [editingPlan, setEditingPlan] = useState<PlatformSubscriptionPlan | null>(null);
  const [editingBoard, setEditingBoard] = useState<PlatformBoard | null>(null);

  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [isSavingBoard, setIsSavingBoard] = useState(false);

  const [platformName, setPlatformName] = useState("HikmaERP");
  const [supportEmail, setSupportEmail] = useState("support@m-erp.com");
  const [gracePeriod, setGracePeriod] = useState("7");
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [isLoadingGeneral, setIsLoadingGeneral] = useState(true);
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);

  const fetchGeneralSettings = async () => {
    setIsLoadingGeneral(true);
    try {
      const settings = await platformSettingsService.getSettings();
      setPlatformName(settings.platformName || "HikmaERP");
      setSupportEmail(settings.supportEmail || "");
      setGracePeriod(String(settings.gracePeriodDays ?? 7));
      setMaintenanceMode(Boolean(settings.maintenanceMode));
      setBroadcastMsg(settings.broadcastMessage || "");
    } catch {
      toast.error("Failed to fetch platform settings");
    } finally {
      setIsLoadingGeneral(false);
    }
  };

  const handleSaveGeneral = async () => {
    const parsedGrace = Number.parseInt(gracePeriod, 10);
    if (Number.isNaN(parsedGrace) || parsedGrace < 0) {
      toast.error("Grace period must be a valid non-negative number");
      return;
    }

    setIsSavingGeneral(true);
    try {
      const updatedBy = userData?.uid || userData?.id || "SUPER_ADMIN";
      await platformSettingsService.updateSettings(
        {
          platformName: platformName.trim() || "HikmaERP",
          supportEmail: supportEmail.trim(),
          gracePeriodDays: parsedGrace,
          maintenanceMode,
          broadcastMessage: broadcastMsg.trim(),
        },
        updatedBy
      );
      toast.success("General platform settings saved successfully");
    } catch {
      toast.error("Failed to save platform settings");
    } finally {
      setIsSavingGeneral(false);
    }
  };

  const planForm = useForm<PlanFormValues>({
    resolver: zodResolver(planSchema) as any,
    defaultValues: { name: "", amount: 0, studentLimit: "100", isTrial: false, trialDays: undefined },
  });

  const boardForm = useForm<BoardFormValues>({
    resolver: zodResolver(boardSchema),
    defaultValues: { name: "", code: "" },
  });

  const fetchPlans = async () => {
    setIsLoadingPlans(true);
    try {
      const fetchedPlans = await settingsService.getSubscriptionPlans();
      setPlans(fetchedPlans);
    } catch (error) {
      toast.error("Failed to fetch subscription plans");
    } finally {
      setIsLoadingPlans(false);
    }
  };

  const fetchBoards = async () => {
    setIsLoadingBoards(true);
    try {
      const fetchedBoards = await settingsService.getBoards();
      setBoards(fetchedBoards);
    } catch (error) {
      toast.error("Failed to fetch boards");
    } finally {
      setIsLoadingBoards(false);
    }
  };

  useEffect(() => {
    fetchGeneralSettings();
    fetchPlans();
    fetchBoards();
  }, []);

  const handleOpenPlanDialog = (plan?: PlatformSubscriptionPlan) => {
    if (plan) {
      setEditingPlan(plan);
      planForm.reset({
        name: plan.name,
        amount: plan.amount,
        studentLimit: plan.studentLimit.toString(),
        isTrial: plan.isTrial,
        trialDays: plan.trialDays || 30,
      });
    } else {
      setEditingPlan(null);
      planForm.reset({ name: "", amount: 0, studentLimit: "100", isTrial: false, trialDays: 30 });
    }
    setIsPlanDialogOpen(true);
  };

  const handleOpenBoardDialog = (board?: PlatformBoard) => {
    if (board) {
      setEditingBoard(board);
      boardForm.reset({ name: board.name, code: board.code });
    } else {
      setEditingBoard(null);
      boardForm.reset({ name: "", code: "" });
    }
    setIsBoardDialogOpen(true);
  };

  const onPlanSubmit = async (data: PlanFormValues) => {
    setIsSavingPlan(true);
    try {
      const formattedData = {
        ...data,
        studentLimit: data.studentLimit === "Unlimited" || data.studentLimit.toLowerCase() === "unlimited"
          ? "Unlimited"
          : parseInt(data.studentLimit, 10),
      };

      await settingsService.saveSubscriptionPlan(formattedData as any, editingPlan?.id);
      toast.success(`Plan ${editingPlan ? 'updated' : 'added'} successfully`);
      setIsPlanDialogOpen(false);
      fetchPlans();
    } catch (error) {
      toast.error("Failed to save plan");
    } finally {
      setIsSavingPlan(false);
    }
  };

  const onBoardSubmit = async (data: BoardFormValues) => {
    setIsSavingBoard(true);
    try {
      await settingsService.saveBoard(data as any, editingBoard?.id);
      toast.success(`Board ${editingBoard ? 'updated' : 'added'} successfully`);
      setIsBoardDialogOpen(false);
      fetchBoards();
    } catch (error) {
      toast.error("Failed to save board");
    } finally {
      setIsSavingBoard(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-800 dark:text-slate-100">Settings</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Manage platform configurations, subscription tiers, and academic boards.
        </p>
      </div>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="mb-4 bg-muted/40 p-1 rounded-2xl h-11 border border-[#E3DED4] dark:border-border/60">
          <TabsTrigger value="general" className="flex items-center gap-2 rounded-xl text-xs font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:shadow-xs">
            <Settings className="w-3.5 h-3.5" /> General
          </TabsTrigger>
          <TabsTrigger value="subscriptions" className="flex items-center gap-2 rounded-xl text-xs font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:shadow-xs">
            <CreditCard className="w-3.5 h-3.5" /> Subscriptions
          </TabsTrigger>
          <TabsTrigger value="boards" className="flex items-center gap-2 rounded-xl text-xs font-semibold data-[state=active]:bg-[#ABC270] data-[state=active]:text-[#473C33] data-[state=active]:shadow-xs">
            <BookOpen className="w-3.5 h-3.5" /> Boards
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general" className="space-y-6">
          <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-[#E3DED4] dark:border-border/60 bg-muted/20 flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">System Settings</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Platform name, support email, and login settings.</p>
              </div>
              <Button onClick={handleSaveGeneral} disabled={isLoadingGeneral || isSavingGeneral} className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs">
                {isSavingGeneral ? "Saving..." : "Save Settings"}
              </Button>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* Platform Identity */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">App Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="platformName" className="text-xs font-semibold text-[#473C33] dark:text-[#F5F3EF]">App Name</Label>
                    <Input id="platformName" value={platformName} onChange={(e) => setPlatformName(e.target.value)} className="h-10 rounded-xl border-[#E3DED4] dark:border-border/60 focus-visible:ring-[#ABC270]" />
                    <p className="text-[11px] text-muted-foreground">The name shown on the header for all users.</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="supportEmail" className="text-xs font-semibold text-[#473C33] dark:text-[#F5F3EF]">Support Email</Label>
                    <Input id="supportEmail" type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} className="h-10 rounded-xl border-[#E3DED4] dark:border-border/60 focus-visible:ring-[#ABC270]" />
                    <p className="text-[11px] text-muted-foreground">Help email shown to madrassa admins.</p>
                  </div>
                </div>
              </div>

              <div className="h-px bg-border/40 w-full"></div>

              {/* Onboarding Defaults */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Expiry Rules</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="gracePeriod" className="text-xs font-semibold text-[#473C33] dark:text-[#F5F3EF]">Grace Period (Days)</Label>
                    <Input id="gracePeriod" type="number" value={gracePeriod} onChange={(e) => setGracePeriod(e.target.value)} className="h-10 rounded-xl border-[#E3DED4] dark:border-border/60 focus-visible:ring-[#ABC270]" />
                    <p className="text-[11px] text-muted-foreground">Extra days a madrassa can view data after subscription ends.</p>
                  </div>
                </div>
              </div>

              <div className="h-px bg-border/40 w-full"></div>

              {/* System Maintenance */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">System Maintenance</h3>

                <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl border border-[#E3DED4] dark:border-border/60">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-bold text-[#473C33] dark:text-[#F5F3EF]">Maintenance Mode</Label>
                    <p className="text-xs text-muted-foreground">
                      Prevent all non-Super Admin users from logging in.
                    </p>
                  </div>
                  <Switch checked={maintenanceMode} onCheckedChange={setMaintenanceMode} />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="broadcastMsg" className="text-xs font-semibold text-[#473C33] dark:text-[#F5F3EF]">Global Broadcast Message</Label>
                  <Textarea
                    id="broadcastMsg"
                    placeholder="E.g., System maintenance scheduled for Friday at midnight..."
                    value={broadcastMsg}
                    onChange={(e) => setBroadcastMsg(e.target.value)}
                    className="rounded-xl border-[#E3DED4] dark:border-border/60 resize-none h-24 focus-visible:ring-[#ABC270]"
                  />
                  <p className="text-[11px] text-muted-foreground">This message will be displayed as an alert banner across all Madrassa dashboards.</p>
                </div>
              </div>

            </div>
          </div>
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-4">
          <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
              <div>
                <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">Subscription Plans</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Manage the plans available for Madrassas to subscribe to.</p>
              </div>
              <Button onClick={() => handleOpenPlanDialog()} className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs self-start sm:self-auto">
                <Plus className="w-4 h-4 mr-2" />
                Add New Plan
              </Button>
            </div>

            <div className="p-5 sm:p-6">
              {isLoadingPlans ? (
                <div className="flex justify-center py-8">
                  <div className="w-6 h-6 border-2 border-[#ABC270] border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : plans.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-[#E3DED4] dark:border-border/60 rounded-2xl p-6">
                  <CreditCard className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-[#473C33] dark:text-[#F5F3EF]">No plans found</h3>
                  <p className="text-xs text-muted-foreground mb-4 mt-1">Get started by creating your first subscription plan.</p>
                  <Button onClick={() => handleOpenPlanDialog()} variant="outline" className="rounded-xl border-[#E3DED4] font-semibold text-xs">
                    Create Plan
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {plans.map(plan => (
                    <div key={plan.id} className="border border-[#E3DED4] dark:border-border/60 rounded-2xl p-5 relative flex flex-col hover:shadow-xs transition-shadow bg-card">
                      <div className="absolute top-4 right-4">
                        <Button variant="ghost" size="icon" onClick={() => handleOpenPlanDialog(plan)} className="h-8 w-8 text-muted-foreground hover:bg-[#ABC270]/15 hover:text-[#473C33]">
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                      <div className="mb-4">
                        <h3 className="text-base font-bold text-[#473C33] dark:text-[#F5F3EF] flex items-center gap-2">
                          {plan.name}
                          {plan.isTrial && <span className="bg-[#ABC270]/20 text-[#473C33] dark:text-[#ABC270] text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold border border-[#ABC270]/30">Trial</span>}
                        </h3>
                        <div className="text-3xl font-black text-[#473C33] dark:text-[#F5F3EF] mt-2">
                          ₹{plan.amount.toLocaleString()}
                          <span className="text-xs font-normal text-muted-foreground"> / year</span>
                        </div>
                      </div>

                      <div className="space-y-2 py-3 border-y border-border/40 text-xs text-muted-foreground">
                        <p>Student limit: <strong className="text-foreground">{plan.studentLimit}</strong></p>
                        {plan.isTrial && <p>Trial period: <strong className="text-foreground">{plan.trialDays} days</strong></p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="boards" className="space-y-4">
          <div className="bg-card border border-[#E3DED4] dark:border-border/60 rounded-2xl shadow-xs overflow-hidden">
            <div className="p-5 sm:p-6 border-b border-[#E3DED4] dark:border-border/60 flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-muted/20">
              <div>
                <h2 className="text-lg font-bold text-[#473C33] dark:text-[#F5F3EF]">Educational Boards</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Define Islamic education boards (e.g. Samastha, Kanthapuram, SSF) for exams and syllabus.</p>
              </div>
              <Button onClick={() => handleOpenBoardDialog()} className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-semibold rounded-xl h-10 shadow-xs self-start sm:self-auto">
                <Plus className="w-4 h-4 mr-2" />
                Add Board
              </Button>
            </div>

            <div className="p-5 sm:p-6">
              {isLoadingBoards ? (
                <div className="flex justify-center py-8">
                  <div className="w-6 h-6 border-2 border-[#ABC270] border-t-transparent rounded-full animate-spin"></div>
                </div>
              ) : boards.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-[#E3DED4] dark:border-border/60 rounded-2xl p-6">
                  <BookOpen className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-[#473C33] dark:text-[#F5F3EF]">No educational boards found</h3>
                  <p className="text-xs text-muted-foreground mb-4 mt-1">Add your first board to classify question papers and madrasa syllabi.</p>
                  <Button onClick={() => handleOpenBoardDialog()} variant="outline" className="rounded-xl border-[#E3DED4] font-semibold text-xs">
                    Add Board
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {boards.map(board => (
                    <div key={board.id} className="border border-[#E3DED4] dark:border-border/60 rounded-2xl p-4 flex items-center justify-between hover:shadow-xs transition-shadow bg-card">
                      <div>
                        <h4 className="font-bold text-sm text-[#473C33] dark:text-[#F5F3EF]">{board.name}</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">Code: <span className="font-mono">{board.code}</span></p>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleOpenBoardDialog(board)} className="h-8 w-8 text-muted-foreground hover:bg-[#ABC270]/15 hover:text-[#473C33]">
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Plan Dialog */}
      <Dialog open={isPlanDialogOpen} onOpenChange={setIsPlanDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingPlan ? 'Edit Plan' : 'Create New Plan'}</DialogTitle>
          </DialogHeader>
          <Form {...planForm}>
            <form onSubmit={planForm.handleSubmit(onPlanSubmit)} className="space-y-4">
              <FormField
                control={planForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plan Name</FormLabel>
                    <FormControl><Input placeholder="e.g. Basic, Pro" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={planForm.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Yearly Amount (₹)</FormLabel>
                    <FormControl><Input type="number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={planForm.control}
                name="studentLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Student Limit</FormLabel>
                    <FormControl><Input placeholder="Number or 'Unlimited'" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={planForm.control}
                name="isTrial"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Trial Plan</FormLabel>
                      <div className="text-sm text-muted-foreground">
                        Is this a free trial plan?
                      </div>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              {planForm.watch("isTrial") && (
                <FormField
                  control={planForm.control}
                  name="trialDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trial Duration (Days)</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsPlanDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingPlan}>
                  {isSavingPlan ? "Saving..." : "Save Plan"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Board Dialog */}
      <Dialog open={isBoardDialogOpen} onOpenChange={setIsBoardDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingBoard ? 'Edit Board' : 'Add New Board'}</DialogTitle>
          </DialogHeader>
          <Form {...boardForm}>
            <form onSubmit={boardForm.handleSubmit(onBoardSubmit)} className="space-y-4">
              <FormField
                control={boardForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Board Name</FormLabel>
                    <FormControl><Input placeholder="e.g. AP Samastha" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={boardForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Board Code (Internal)</FormLabel>
                    <FormControl><Input placeholder="e.g. AP_SAMASTHA" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsBoardDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingBoard}>
                  {isSavingBoard ? "Saving..." : "Save Board"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
