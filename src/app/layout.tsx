import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/roboto/600.css";
import "@fontsource/roboto/700.css";
import "./globals.css";
import { RouteAnnouncerGuard } from "@/components/RouteAnnouncerGuard";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { OfflineGuard } from "@/components/OfflineGuard";

const ROOT_TOKENS = {
  "--hl-desktop-ground": "#ffffff",
  "--hl-desktop-panel": "#f9f9fb",
  "--hl-desktop-ink": "#1e163c",
  "--hl-desktop-line": "#e0dfe5",
  "--hl-desktop-control": "#f3f2fb",
  "--hl-desktop-accent": "#3d1cba",
  "--hl-desktop-shift": "#d2f8d9",
  "--hl-desktop-published": "#1f9d3a",
  "--hl-desktop-requested": "#ba4993",
  "--hl-desktop-alert": "#af1105",
  "--hl-desktop-radius": "8px",
  "--hl-mobile-ground": "#f3f2f7",
  "--hl-mobile-surface": "#ffffff",
  "--hl-mobile-ink": "#1e163b",
  "--hl-mobile-accent": "#3e1cb9",
  "--hl-mobile-accent-soft": "#ece3ff",
  "--hl-mobile-action": "#d8eddc",
  "--hl-mobile-action-ink": "#0c8527",
  "--hl-mobile-approved": "#31a46d",
  "--hl-mobile-approved-bg": "#f4faf6",
  "--hl-mobile-pending": "#d6aa41",
  "--hl-mobile-pending-bg": "#fffaea",
  "--hl-mobile-radius": "16px",
} as CSSProperties;

export const metadata: Metadata = {
  title: {
    default: "harbourline",
    template: "%s · harbourline",
  },
  description: "harbourline — rostering, timesheets and payroll for Kestrel Pavilion.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#3d1cba",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={ROOT_TOKENS}>
      <body>
        {children}
        <RouteAnnouncerGuard />
        <ServiceWorkerRegister />
        <OfflineGuard />
      </body>
    </html>
  );
}
