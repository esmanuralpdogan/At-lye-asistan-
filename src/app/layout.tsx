import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

function resolveMetadataBase(): URL {
  const raw = process.env.APP_URL?.trim();
  if (raw) {
    try {
      return new URL(raw);
    } catch {
      // Geçersiz değerde güvenli varsayılan kullanılır
    }
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  applicationName: "Atölye Asistanı",
  title: {
    default: "Atölye Asistanı",
    template: "%s | Atölye Asistanı",
  },
  description:
    "KOBİ'ler için yapay zekâ destekli bakım, makine envanteri, QR kod ve arıza takip platformu.",
  keywords: [
    "atölye bakım takibi",
    "arıza bildirimi",
    "makine envanteri",
    "periyodik bakım",
    "KOBİ bakım yönetimi",
    "QR makine takibi",
  ],
  openGraph: {
    type: "website",
    locale: "tr_TR",
    siteName: "Atölye Asistanı",
    title: "Atölye Asistanı — Bakım ve Arıza Takip Platformu",
    description:
      "Küçük ve orta ölçekli atölyeler için QR kodlu hızlı arıza bildirimi, yapay zekâ ön analizi ve periyodik bakım takibi.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-surface text-foreground">
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
