"use client";

import { useEffect, useState } from "react";
import { feeCategoryService } from "@/features/fees/services/feeCategoryService";
import { FeeCategoryClient } from "@/features/fees/components/FeeCategoryClient";
import { Button } from "@/components/ui/button";
import { Plus, ArrowRight, Loader2 } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useRouter } from "next/navigation";
import { FeeCategory } from "@/types/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { FeeCategoryFormClient } from "@/features/fees/components/FeeCategoryFormClient";
import { toast } from "sonner";
import { FeeCategoryFormValues } from "@/features/fees/schemas/feeSchemas";

export default function FeeManagementPage() {
  const { userData } = useAuthStore();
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
      
      {useAuthStore.getState().madrassa?.isSetupComplete === false && (
        <div className="flex justify-end mt-8 pt-4 border-t">
          <Button type="button" onClick={() => { setNavigatingNext(true); router.push("/settings/appearance"); }} disabled={navigatingNext}>
            {navigatingNext ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {navigatingNext ? "Loading..." : "Save & Continue"} {!navigatingNext && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </div>
      )}
    </div>
  );
}
