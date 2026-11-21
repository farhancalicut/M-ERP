import { Metadata } from "next";
import { SettingsTabs } from "@/features/settings/components/SettingsTabs";

export const metadata: Metadata = {
  title: "Settings | M-ERP",
  description: "Manage system configurations and personal settings."
};

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5 pb-10 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Manage your system preferences and account settings.
        </p>
      </div>
      <SettingsTabs />
      <div>
        {children}
      </div>
    </div>
  );
}
