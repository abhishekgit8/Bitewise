import type { Metadata, Viewport } from "next";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BiteWise",
    template: "%s · BiteWise",
  },
  description:
    "Personal health, nutrition and food-safety companion. Track meals, workouts and supplements, and check food against your medications and allergies.",
  applicationName: "BiteWise",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "BiteWise",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#059669",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}
