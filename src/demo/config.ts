export const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export const DEMO_STORAGE_KEY = "hikma_erp_demo_db_v1";
export const DEMO_AUTH_KEY = "hikma_erp_demo_auth_uid_v1";

export interface DemoPersona {
  uid: string;
  email: string;
  role: "MANAGEMENT" | "PRINCIPAL" | "TEACHER" | "PARENT" | "ALUMNI" | "SUPER_ADMIN";
  label: string;
  subtitle: string;
  displayName: string;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    uid: "demo-mgmt-1",
    email: "management@hikma-demo.local",
    role: "MANAGEMENT",
    label: "Management",
    subtitle: "Full school overview, finance, staff & settings",
    displayName: "Abdulrahman K.",
  },
  {
    uid: "demo-prin-1",
    email: "principal@hikma-demo.local",
    role: "PRINCIPAL",
    label: "Principal",
    subtitle: "Academics, exams, attendance & promotions",
    displayName: "Ustad Yusuf Ali",
  },
  {
    uid: "demo-teach-1",
    email: "teacher@hikma-demo.local",
    role: "TEACHER",
    label: "Teacher",
    subtitle: "Class attendance, homework & marks entry",
    displayName: "Ustad Hassan Malik",
  },
  {
    uid: "demo-parent-1",
    email: "parent@hikma-demo.local",
    role: "PARENT",
    label: "Parent",
    subtitle: "Child progress, fees, routines & results",
    displayName: "Ibrahim Hassan",
  },
  {
    uid: "demo-alumni-1",
    email: "alumni@hikma-demo.local",
    role: "ALUMNI",
    label: "Alumni",
    subtitle: "Alumni portal, news & donation pledges",
    displayName: "Salman Farisi",
  },
  {
    uid: "demo-super-1",
    email: "superadmin@hikma-demo.local",
    role: "SUPER_ADMIN",
    label: "Super Admin",
    subtitle: "Multi-tenant SaaS platform console",
    displayName: "Platform Admin",
  },
];
