import type { Metadata, Viewport } from "next";
import { Inter, Nunito } from "next/font/google";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdf7f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0a1f" },
  ],
  colorScheme: "light dark",
};

/**
 * Applies the saved theme before first paint so there is never a light flash
 * in dark mode. Defaults to the system preference.
 */
const themeScript = `(function(){try{var s=localStorage.getItem("bitewise-theme");var dark=s==="dark"||((!s||s==="system")&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(dark)document.documentElement.classList.add("dark");}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${nunito.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">
        {children}
        <InstallPrompt />
      </body>
    </html>
  );
}
