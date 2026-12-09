import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster as Sonner } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Meu Desfralde — Acompanhamento de trocas com carinho",
  description:
    "Ferramenta clínica para acompanhamento de levantamento de trocas (5–10 dias) de crianças pequenas, com registro diário feito pelo responsável pelo celular.",
  keywords: [
    "desfralde",
    "terapeuta ocupacional",
    "levantamento de trocas",
    "fraldas",
    "TO",
    "meu desfralde",
    "responsável",
    "clínica",
  ],
  authors: [{ name: "Meu Desfralde" }],
  applicationName: "Meu Desfralde",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "Meu Desfralde",
    statusBarStyle: "default",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F08916" },
    { media: "(prefers-color-scheme: dark)", color: "#F08916" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* PWA / iOS meta tags */}
        <meta name="theme-color" content="#F08916" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta
          name="apple-mobile-web-app-status-bar-style"
          content="default"
        />
        <meta name="apple-mobile-web-app-title" content="Meu Desfralde" />
        <meta name="application-name" content="Meu Desfralde" />
        <meta name="format-detection" content="telephone=no" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/* Google Fonts — Nunito (body) + Quicksand (headings) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="style"
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800&family=Quicksand:wght@500;600;700&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800&family=Quicksand:wght@500;600;700&display=swap"
        />
      </head>
      <body className="font-sans antialiased bg-[#FBF3E9] text-foreground min-h-screen">
        {children}
        <Sonner position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
