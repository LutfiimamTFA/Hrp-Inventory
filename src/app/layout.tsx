import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

// Every page is auth-gated and Firebase-backed; nothing here is static.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Inventory Portal",
  description: "Scan, pinjam, dan kembalikan barang inventaris perusahaan.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
