import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { ThemeScript } from "@/components/layout/theme-script";
import { gaId } from "@/lib/analytics";
import { publicSiteUrl } from "@/lib/public-url";
import { site } from "@/lib/site";
import "./globals.css";

/**
 * Sora para títulos (geométrica, aperturas cerradas, aguanta tamaños grandes),
 * Inter para lectura y JetBrains Mono para las etiquetas técnicas: los nombres
 * de localidad del mapa, los eyebrows y los datos de red.
 *
 * Las tres van GUARDADAS en el repo (`app/fonts`, subconjunto latino, versión
 * variable) y no con `next/font/google`: esa opción las baja de Google en cada
 * build, y Google a veces responde una URL sin extensión que Next no sabe leer
 * ("Cannot read properties of null (reading '1')" en `loader.js`). Eso rompió
 * el deploy de producción del 2026-12-05. Origen y licencia en app/fonts/README.md.
 */
const sora = localFont({
  src: "./fonts/sora-latin-var.woff2",
  variable: "--font-sora",
  weight: "100 800",
  display: "swap",
});

const inter = localFont({
  src: "./fonts/inter-latin-var.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const mono = localFont({
  src: "./fonts/jetbrains-mono-latin-var.woff2",
  variable: "--font-mono-brand",
  weight: "100 800",
  display: "swap",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

const title = "Killa Comunicaciones — Internet, tecnología y medios en el norte";
const description =
  "Más de 18 años conectando el norte argentino. Internet para hogares, soluciones de telecomunicaciones, producción audiovisual y Killa TV.";

/**
 * En Vercel las URLs de Open Graph deben apuntar al deployment que realmente
 * sirve la imagen. Al pasar a killa.com.ar, NEXT_PUBLIC_SITE_URL permite fijar
 * el dominio definitivo sin volver a tocar el código.
 */
export const metadata: Metadata = {
  metadataBase: new URL(publicSiteUrl()),
  title: { default: title, template: "%s · Killa" },
  description,
  applicationName: site.legalName,
  keywords: [
    "internet Cafayate",
    "internet Cachi",
    "internet Valles Calchaquíes",
    "proveedor de internet Salta",
    "internet Yuto Jujuy",
    "Killa Internet",
    "Killa TV",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "/",
    siteName: site.legalName,
    title,
    description,
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "Killa Comunicaciones — Conectamos el norte que transforma" }],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#040A16",
  colorScheme: "light dark",
};

const themeScript = `
  (function () {
    try {
      var saved = localStorage.getItem('killa-color-theme');
      var theme = saved === 'light' || saved === 'dark'
        ? saved
        : 'dark';
      document.documentElement.dataset.theme = theme;
      document.documentElement.style.colorScheme = theme;
    } catch (_) {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.style.colorScheme = 'dark';
    }
  })();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const ga = gaId();
  return (
    <html
      lang="es-AR"
      suppressHydrationWarning
      className={`${sora.variable} ${inter.variable} ${mono.variable}`}
    >
      <head>
        {/* Se ejecuta antes del primer render para evitar un destello del tema incorrecto. */}
        <ThemeScript code={themeScript} />
        {/*
          Sin JavaScript no corre el IntersectionObserver que revela las
          secciones, así que el contenido quedaría invisible. Esto lo devuelve
          a su estado final.
        */}
        <noscript>
          <style
            dangerouslySetInnerHTML={{
              __html: ".reveal{opacity:1 !important;transform:none !important}",
            }}
          />
        </noscript>
      </head>
      <body>
        {children}
        {ga ? <GoogleAnalytics id={ga} /> : null}
      </body>
    </html>
  );
}
