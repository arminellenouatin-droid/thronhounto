import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Lora } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://thronhounto.bj";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    template: "%s | THRON HOUNTO",
  },
  description:
    "Plateforme communautaire des trois courants Thron (Alafia, Gokawodja, Vé) : arbres généalogiques spirituels, réseau Togoun thronton, vidéos Tognon, médiathèque Nouyin thronton, tontines et marketplace Thronhi.",
  manifest: "/manifest.json",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: process.env.VERCEL_ENV !== "preview",
    follow: process.env.VERCEL_ENV !== "preview",
  },
  openGraph: {
    title: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    description:
      "Espace communautaire dédié aux courants Thron : généalogie des lignées, publications Togoun thronton, directs cérémoniels, médiathèque Nouyin thronton et tontines.",
    url: APP_URL,
    siteName: "THRON HOUNTO",
    locale: "fr_FR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    description:
      "Réseau Togoun thronton, vidéos Tognon, médiathèque Nouyin thronton, marketplace Thronhi et gestion des lignées Thron.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A1628",
  width: "device-width",
  initialScale: 1,
};

const JSON_LD_ORG = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${APP_URL}/#organization`,
      name: "THRON HOUNTO",
      url: APP_URL,
      description:
        "Plateforme communautaire des Courants, Lignées et Temples Thron (Alafia, Gokawodja, Vé).",
      areaServed: ["BJ", "TG", "FR"],
    },
    {
      "@type": "WebSite",
      "@id": `${APP_URL}/#website`,
      url: APP_URL,
      name: "THRON HOUNTO",
      inLanguage: "fr",
      publisher: { "@id": `${APP_URL}/#organization` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${plusJakarta.variable} ${lora.variable} scroll-smooth`}>
      <body className="font-sans antialiased min-h-screen bg-[#F8FAFC] text-[#090A0F] selection:bg-blue-600/20 selection:text-[#0A1628]">
        <script
          type="application/ld+json"
          suppressHydrationWarning
        >
          {JSON.stringify(JSON_LD_ORG)}
        </script>
        {children}
      </body>
    </html>
  );
}
