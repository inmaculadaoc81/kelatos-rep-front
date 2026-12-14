import type { Metadata, Viewport } from "next";

// App móvil de compras: se instala en la pantalla de inicio desde Safari (iPhone) o Chrome (Android).
export const metadata: Metadata = {
  title: "Kelatos Compras",
  description: "Subir compras desde el móvil",
  manifest: "/logos/movil.webmanifest",
  appleWebApp: { capable: true, title: "Compras", statusBarStyle: "default" },
  icons: { apple: "/logos/movil-apple.png" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4a86f0" };

export default function MovilLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-muted/30">{children}</div>;
}
