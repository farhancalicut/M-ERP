"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { Loader2, AlertCircle, ArrowRight, Save, Camera } from "lucide-react";
import { generalSettingsService } from "../services/generalSettingsService";
import { madrassaService } from "@/features/super-admin/services/madrassaService";
import { useAuthStore } from "@/stores/authStore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const generalSettingsSchema = z.object({
  madrassaName: z.string().min(1, "Name is required"),
  shortName: z.string().min(1, "Short name is required"),
  addressLine1: z.string().min(1, "Address is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  pincode: z.string().min(4, "Pincode is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email("Invalid email"),
});

type GeneralSettingsFormData = z.infer<typeof generalSettingsSchema>;

export function GeneralSettingsForm() {
  const { userData, madrassa, setMadrassa } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isSetupIncomplete = madrassa?.isSetupComplete === false;

  const form = useForm<GeneralSettingsFormData>({
    resolver: zodResolver(generalSettingsSchema),
    defaultValues: {
      madrassaName: "",
      shortName: "",
      addressLine1: "",
      city: "",
      state: "",
      pincode: "",
      phone: "",
      email: "",
    }
  });

  useEffect(() => {
    async function loadData() {
      if (userData?.madrassaId && madrassa) {
        try {
          const settings = await generalSettingsService.getGeneralSettings(userData.madrassaId);
          if (settings) {
            form.reset({
              madrassaName: settings.madrassaName || "",
              shortName: settings.shortName || "",
              addressLine1: settings.addressLine1 || "",
              city: settings.city || "",
              state: settings.state || "",
              pincode: settings.pincode || "",
              phone: settings.phone || "",
              email: settings.email || "",
            });
          } else {
            // Auto-fill from super-admin inputs during onboarding
            form.reset({
              madrassaName: madrassa.name || "",
              shortName: madrassa.code || "",
              addressLine1: (madrassa as any).addressLine1 || "",
              city: (madrassa as any).city || "",
              state: (madrassa as any).state || "",
              pincode: (madrassa as any).pincode || "",
              phone: madrassa.contactNumber || "",
              email: madrassa.email || "",
            });
          }
        } catch (error) {
          toast.error("Failed to load settings");
        } finally {
          setInitialLoading(false);
        }
      }
    }
    loadData();
  }, [userData?.madrassaId, madrassa, form]);

  const onSubmit = async (data: GeneralSettingsFormData) => {
    const userId = userData?.id || userData?.uid;
    if (!userData?.madrassaId || !userId) return;
    
    let isNavigating = false;
    setLoading(true);
    try {
      await Promise.all([
        generalSettingsService.updateGeneralSettings(userData.madrassaId, data, userId),
        madrassaService.updateMadrassa(userData.madrassaId, { name: data.madrassaName })
      ]);
      
      if (setMadrassa && madrassa) {
        setMadrassa({ ...madrassa, name: data.madrassaName });
      }

      toast.success("General settings saved successfully");
      
      if (isSetupIncomplete) {
        isNavigating = true;
        router.push("/settings/academic");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to update settings");
    } finally {
      if (!isNavigating) {
        setLoading(false);
      }
    }
  };

  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !madrassa?.code) return;

    setUploading(true);
    try {
      const url = await madrassaService.uploadLogo(madrassa.code, file);
      if (setMadrassa) {
        setMadrassa({ ...madrassa, logoUrl: url });
      }
      toast.success("Madrassa logo updated");
    } catch (error: any) {
      toast.error(error.message || "Failed to upload logo");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (initialLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isSetupIncomplete && (
        <Alert variant="default" className="bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800">
          <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <AlertTitle className="font-semibold text-blue-800 dark:text-blue-300">Welcome to M-ERP!</AlertTitle>
          <AlertDescription className="text-blue-700 dark:text-blue-300">
            Please complete your general settings to initialize the system. Some details have been pre-filled for you.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
          <CardDescription>Update your institution&apos;s core details.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 pb-6 border-b">
            <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-4 sm:gap-6">
              <Avatar className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 shadow-xs">
                <AvatarImage src={madrassa?.logoUrl} />
                <AvatarFallback className="text-2xl">{madrassa?.name?.charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="space-y-1.5">
                <Button 
                  type="button"
                  variant="outline" 
                  size="sm" 
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto"
                >
                  {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                  Change Logo
                </Button>
                <input 
                  type="file" 
                  className="hidden" 
                  ref={fileInputRef} 
                  accept="image/*"
                  onChange={handleLogoChange}
                />
                <p className="text-xs text-muted-foreground">JPG, GIF or PNG. Max size 2MB.</p>
              </div>
            </div>
          </div>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Institution Name</Label>
                <Input {...form.register("madrassaName")} />
                {form.formState.errors.madrassaName && <p className="text-sm text-red-500">{form.formState.errors.madrassaName.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Madrassa ID</Label>
                <Input {...form.register("shortName")} readOnly disabled className="bg-muted font-mono" />
                {form.formState.errors.shortName && <p className="text-sm text-red-500">{form.formState.errors.shortName.message}</p>}
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>Address Line 1</Label>
                <Input {...form.register("addressLine1")} placeholder="Street, Building name..." />
                {form.formState.errors.addressLine1 && <p className="text-sm text-red-500">{form.formState.errors.addressLine1.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>City</Label>
                <Input {...form.register("city")} />
                {form.formState.errors.city && <p className="text-sm text-red-500">{form.formState.errors.city.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>State</Label>
                <Input {...form.register("state")} placeholder="e.g. Kerala" />
                {form.formState.errors.state && <p className="text-sm text-red-500">{form.formState.errors.state.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Pincode</Label>
                <Input {...form.register("pincode")} />
                {form.formState.errors.pincode && <p className="text-sm text-red-500">{form.formState.errors.pincode.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Phone</Label>
                <Input {...form.register("phone")} />
                {form.formState.errors.phone && <p className="text-sm text-red-500">{form.formState.errors.phone.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Email</Label>
                <Input {...form.register("email")} />
                {form.formState.errors.email && <p className="text-sm text-red-500">{form.formState.errors.email.message}</p>}
              </div>

            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-4">
              {!isSetupIncomplete && (
                <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => { setLoading(true); router.push("/settings/academic"); }}>
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              )}
              <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSetupIncomplete ? (
                  <>Save & Continue <ArrowRight className="ml-2 h-4 w-4" /></>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> Save Settings</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
