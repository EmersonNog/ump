import type { Metadata, Viewport } from "next";
import { RegistrarServiceWorker } from "@/components/registrar-sw";
import { SincronizarTema } from "@/components/tema";
import { SCRIPT_TEMA } from "@/lib/tema";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "UMP Jóquei", template: "%s · UMP Jóquei" },
  description: "Informe mensalidades e pagamentos de eventos da UMP Jóquei.",
  applicationName: "UMP Jóquei",
  appleWebApp: { capable: true, title: "UMP Jóquei", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f4f5fb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      data-tema="claro"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        {/* Aplica o tema salvo antes da primeira pintura. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-full font-sans">
        {children}
        <RegistrarServiceWorker />
        <SincronizarTema />
      </body>
    </html>
  );
}
