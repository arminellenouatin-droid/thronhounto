import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Plus_Jakarta_Sans, Lora } from "next/font/google";
import "./globals.css";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { LocaleCurrencyProvider } from "@/lib/localeCurrency";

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

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://thron.site").replace(/\/$/, "");
const RAW_GA_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
  process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ||
  ""
).trim();
const GA_MEASUREMENT_ID = /^G-[A-Z0-9]+$/i.test(RAW_GA_ID) ? RAW_GA_ID : "";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  applicationName: "THRON HOUNTO",
  title: {
    default: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    template: "%s | THRON HOUNTO",
  },
  description:
    "Plateforme officielle des 3 courants Thron (Thron Kpéto Déka Alafia, Thron kpétové, Thron gokaodja kpéto déka) : annuaire des lignées et temples, généalogie spirituelle, réseau Togoun thronton, vidéos Tognon, médiathèque Nouyin thronton et marketplace Thronhi.",
  keywords: [
    "THRON HOUNTO",
    "thron.site",
    "Thron Kpéto Déka Alafia",
    "Thron kpétové",
    "Thron gokaodja kpéto déka",
    "Lignée Mantinkpon ò",
    "Temples Thron Bénin",
    "Abomey",
    "Savalou",
    "Togoun thronton",
    "Tognon",
    "Nouyin thronton",
    "Thronhi",
  ],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "THRON HOUNTO",
  },
  alternates: {
    canonical: APP_URL,
    languages: {
      "fr-BJ": APP_URL,
      fr: APP_URL,
      "x-default": APP_URL,
    },
  },
  verification: {
    google: "eseW8Ep2HhZrbScc5kCkHe2fhGVfaGAlSkdQoh54cr0",
  },
  robots: {
    index: process.env.VERCEL_ENV !== "preview",
    follow: process.env.VERCEL_ENV !== "preview",
    googleBot: {
      index: process.env.VERCEL_ENV !== "preview",
      follow: process.env.VERCEL_ENV !== "preview",
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    description:
      "Annuaire officiel des lignées et temples Thron, généalogie spirituelle, réseau social Togoun thronton, vidéos Tognon, médiathèque Nouyin thronton et marketplace Thronhi.",
    url: APP_URL,
    siteName: "THRON HOUNTO",
    locale: "fr_FR",
    type: "website",
    images: [
      {
        url: `${APP_URL}/opengraph-image`,
        width: 1200,
        height: 630,
        alt: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "THRON HOUNTO — Communauté Mondiale des Lignées et Temples Thron",
    description:
      "Plateforme officielle de la communauté Thron (Thron Kpéto Déka Alafia, Thron kpétové, Thron gokaodja kpéto déka) : lignées, temples, Togoun thronton, Tognon et Nouyin thronton.",
    images: [`${APP_URL}/opengraph-image`],
  },
};

export const viewport: Viewport = {
  themeColor: "#0A1628",
  width: "device-width",
  initialScale: 1,
};

const JSON_LD_GRAPH = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${APP_URL}/#organization`,
      name: "THRON HOUNTO",
      url: APP_URL,
      logo: `${APP_URL}/icons/icon-512x512.png`,
      description:
        "Plateforme communautaire officielle des trois courants Thron (Thron Kpéto Déka Alafia, Thron kpétové, Thron gokaodja kpéto déka), de leurs lignées et de leurs temples.",
      areaServed: ["BJ", "TG", "FR", "CI", "US"],
    },
    {
      "@type": "WebSite",
      "@id": `${APP_URL}/#website`,
      url: APP_URL,
      name: "THRON HOUNTO",
      inLanguage: "fr",
      publisher: { "@id": `${APP_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${APP_URL}/?tab=lignee&q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "WebApplication",
      "@id": `${APP_URL}/#webapp`,
      name: "THRON HOUNTO",
      url: APP_URL,
      applicationCategory: "SocialNetworkingApplication",
      operatingSystem: "Android, iOS, Windows, macOS",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "XOF",
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${APP_URL}/#faq`,
      mainEntity: [
        {
          "@type": "Question",
          name: "Quels sont les trois courants officiels présents sur THRON HOUNTO ?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "THRON HOUNTO réunit les trois courants spirituels officiels : Thron Kpéto Déka Alafia (Courant 1), Thron kpétové (Courant 2) et Thron gokaodja kpéto déka (Courant 3).",
          },
        },
        {
          "@type": "Question",
          name: "Comment trouver un temple ou une lignée Thron sur thron.site ?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "L'annuaire accessible sur https://thron.site/?tab=lignee permet de rechercher un temple, une lignée ou une communauté par nom, lignée, ville, commune, pays ou courant spirituel.",
          },
        },
        {
          "@type": "Question",
          name: "Peut-on installer THRON HOUNTO comme application sur téléphone ?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Oui, THRON HOUNTO est une application Web progressive (PWA) installable directement sur Android, iPhone, iPad et ordinateur depuis https://thron.site.",
          },
        },
      ],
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
          {JSON.stringify(JSON_LD_GRAPH)}
        </script>
        <LocaleCurrencyProvider>
          {children}
          <PwaInstallPrompt />
        </LocaleCurrencyProvider>
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics-ga4" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}', { page_path: window.location.pathname + window.location.search });`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
