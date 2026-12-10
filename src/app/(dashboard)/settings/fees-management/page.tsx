"use client";

import { useEffect, useState } from "react";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { FeeCategoryClient } from "@/features/fees/components/FeeCategoryClient";
import { Button } from "@/components/ui/button";
import { Plus, CheckCircle2, Loader2 } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { generalSettingsService } from "@/features/settings/services/generalSettingsService";
import { useRouter } from "next/navigation";
import { FeeCategory } from "@/types/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { FeeCategoryFormClient } from "@/features/fees/components/FeeCategoryFormClient";
import { toast } from "sonner";
import { FeeCategoryFormValues } from "@/features/fees/schemas/feeSchemas";

export default function FeeManagementPage() {
  const { userData, madrassa, setMadrassa } = useAuthStore();
  const router = useRouter();
  const [categories, setCategories] = useState<FeeCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [navigatingNext, setNavigatingNext] = useState(false);
  
  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<FeeCategory | undefined>();

  useEffect(() => {
    if (userData?.madrassaId) {
      loadCategories();
    }
  }, [userData?.madrassaId]);

  const loadCategories = () => {
    if (!userData?.madrassaId) return;
    feeCategoryService.getFeeCategories(userData.madrassaId, {}, 100).then(res => {
      setCategories(res.categories);
      setLoading(false);
    });
  };

  const handleAction = async (data: FeeCategoryFormValues) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    if (editingCategory) {
      // updateFeeCategory signature: (id, data, updatedBy)
      await feeCategoryService.updateFeeCategory(editingCategory.id as string, data as any, userId);
    } else {
      // createFeeCategory signature: (madrassaId, data, createdBy)
      await feeCategoryService.createFeeCategory(userData.madrassaId, data as any, userId);
    }
    setIsDialogOpen(false);
    loadCategories(); // Refresh list
  };

  const handleOpenAdd = () => {
    setEditingCategory(undefined);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (category: FeeCategory) => {
    setEditingCategory(category);
    setIsDialogOpen(true);
  };

  if (loading) {
    return (
      <div className="py-16 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">Loading fee categories...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Fee Management</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Manage tuition, admission, and custom fee categories.
          </p>
        </div>
        
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={handleOpenAdd} className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" /> Add Fees
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingCategory ? "Edit Fee Category" : "Add Fee Category"}</DialogTitle>
              <DialogDescription>
                {editingCategory ? "Update the fee structure settings." : "Configure a new fee category for students."}
              </DialogDescription>
            </DialogHeader>
            <FeeCategoryFormClient 
               {...(editingCategory ? { initialData: editingCategory } : {})}
               action={handleAction} 
               onSuccess={() => setIsDialogOpen(false)} 
            />
          </DialogContent>
        </Dialog>

      </div>

      <FeeCategoryClient 
        categories={categories} 
        onEdit={handleOpenEdit}
        deleteAction={async (id) => {
          await feeCategoryService.deleteFeeCategory(id);
          setCategories(prev => prev.filter(c => c.id !== id));
        }} 
      />
      
      {madrassa?.isSetupComplete === false && (
        <div className="flex justify-end mt-8 pt-4 border-t">
          <Button
            type="button"
            onClick={async () => {
              const userId = userData?.id || userData?.uid;
              if (!userData?.madrassaId || !userId) return;
              setNavigatingNext(true);
              try {
                const general = await generalSettingsService.getGeneralSettings(userData.madrassaId);
                if (!general || !general.madrassaName || !general.addressLine1 || !general.city || !general.state || !general.pincode || !general.phone || !general.email) {
                  toast.error("Please fill and save all required General Settings first.");
                  router.push("/settings/general");
                  return;
                }
                await madrassaService.completeSetup(userData.madrassaId, userId);
                if (setMadrassa && madrassa) {
                  setMadrassa({ ...madrassa, isSetupComplete: true });
                }
                toast.success("Setup completed! Welcome to M-ERP.");
                router.push("/management");
              } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : "Failed to finish setup. Please try again.";
                toast.error(msg);
                setNavigatingNext(false);
              }
            }}
            disabled={navigatingNext}
            className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold"
          >
            {navigatingNext ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="mr-2 h-4 w-4" />
            )}
            {navigatingNext ? "Completing Setup..." : "Complete Setup & Open Dashboard"}
          </Button>
        </div>
      )}
    </div>
  );
}
