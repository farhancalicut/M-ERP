import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { Poppins, Roboto } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeWrapper } from "@/components/theme/ThemeWrapper";
import { Toaster } from "sonner";
import NextTopLoader from 'nextjs-toploader';
import { PwaInstallPrompt } from "@/components/shared/PwaInstallPrompt";
import { PwaUpdateHandler } from "@/components/shared/PwaUpdateHandler";

// [DEMO] Remove this block to disable demo floating banner
const IS_DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const DemoBanner = IS_DEMO_MODE
  ? dynamic(() => import("@/demo/components/DemoBanner").then((m) => m.DemoBanner), { ssr: false })
  : null;

// Primary WhatsApp / modern app sans font: Poppins
const poppins = Poppins({ 
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: 'swap',
  variable: '--font-poppins',
});

// Secondary clean sans font: Roboto
const roboto = Roboto({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: 'swap',
  variable: '--font-roboto',
});

const APP_NAME = "Hikma ERP";
const APP_DEFAULT_TITLE = "Hikma ERP | An Integrated ERP Solution for Educational Institutions";
const APP_TITLE_TEMPLATE = "%s - Hikma ERP";
const APP_DESCRIPTION = "HikmaERP: An Integrated ERP Solution for Educational Institutions.";

export const metadata: Metadata = {
  applicationName: APP_NAME,
  title: {
    default: APP_DEFAULT_TITLE,
    template: APP_TITLE_TEMPLATE,
  },
  description: APP_DESCRIPTION,
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/icon-192x192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512x512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${poppins.variable} ${roboto.variable}`}>
      <body className={poppins.className}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          disableTransitionOnChange
        >
          <Providers>
            <Suspense fallback={null}>
              <NextTopLoader color="hsl(var(--primary))" showSpinner={false} />
            </Suspense>
            <ThemeWrapper>
              {children}
              {/* [DEMO] Remove DemoBanner to remove demo switcher */}
              {DemoBanner && <DemoBanner />}
            </ThemeWrapper>
          </Providers>
          <Toaster position="top-right" richColors closeButton />
          <PwaUpdateHandler />
          <PwaInstallPrompt />
        </ThemeProvider>
      </body>
    </html>
  );
}
