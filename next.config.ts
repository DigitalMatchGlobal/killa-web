import type { NextConfig } from "next";

/**
 * Las imágenes destacadas de las noticias se sirven desde el bucket público de
 * Supabase, así que `next/image` necesita tenerlo autorizado. El host se
 * deriva de la misma variable que usa la app: si mañana cambia el proyecto, no
 * hay una segunda constante que se pueda olvidar de actualizar.
 */
const supabaseHost = (() => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  // Permite probar el servidor de desarrollo desde el iPhone en la misma red.
  // Para mostrarle la propuesta al cliente usamos igualmente el build de producción.
  allowedDevOrigins: ["192.168.1.187", "192.168.1.215", "192.168.1.234", "localhost", "127.0.0.1"],
  experimental: {
    serverActions: {
      /**
       * La subida de la imagen destacada viaja por una Server Action, y el
       * tope por defecto de Next para el body de una action es **1 MB**.
       * El panel acepta imágenes de hasta 3 MB (y el bucket también), así que
       * cualquier foto de entre 1 y 3 MB moría con un 500 del framework antes
       * de llegar a nuestro código: ni validación ni mensaje de error, la
       * pantalla "This page couldn't load".
       *
       * 4 MB deja lugar para lo que agrega el multipart (límites de parte,
       * cabeceras y metadatos: la guía de Next sugiere contar 10–20 KB) sobre
       * los 3 MB reales, y queda por debajo del techo de 4.5 MB que Vercel
       * impone al body de una función.
       *
       * Si algún día el límite editorial sube de ~4 MB, esto ya no alcanza:
       * habría que subir al bucket directo desde el navegador con una URL
       * firmada, en vez de pasar el archivo por la Server Action.
       */
      bodySizeLimit: "4mb",
    },
  },
  /**
   * URLs del WordPress anterior (relevadas de su sitemap el 2026-10-07).
   * Se redirigen en 301 para no perder los links que ya circulan por Google y
   * WhatsApp. Las páginas institucionales caen en su sección de la landing; las
   * novedades y las notas viejas, en el portal Killa TV.
   */
  async redirects() {
    return [
      // El panel de publicidad vive en /tv/panel/comercial: los bloqueadores de
      // anuncios bloquean las URLs con "publicidad". Esto rescata la dirección vieja.
      { source: "/tv/panel/publicidad", destination: "/tv/panel/comercial", permanent: false },
      { source: "/tv/panel/publicidad/:path*", destination: "/tv/panel/comercial/:path*", permanent: false },
      { source: "/internet-en-tu-casa", destination: "/?seccion=hogar", permanent: true },
      { source: "/servicios-empresariales", destination: "/?seccion=empresas", permanent: true },
      { source: "/quienes-somos", destination: "/?seccion=empresa", permanent: true },
      { source: "/ampliamos-nuestra-zona-de-cobertura", destination: "/?seccion=cobertura", permanent: true },
      { source: "/novedades", destination: "/tv", permanent: true },
      { source: "/renovamos-nuestro-hardware", destination: "/tv", permanent: true },
      { source: "/category/:path*", destination: "/tv", permanent: true },
    ];
  },
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: supabaseHost === "127.0.0.1" || supabaseHost === "localhost" ? "http" : "https",
            hostname: supabaseHost,
            pathname: "/storage/v1/object/public/killa-news/**",
          },
        ]
      : [],
    // Sólo cuando la app apunta al Supabase LOCAL (127.0.0.1): Next 16 bloquea
    // por defecto optimizar imágenes de IPs privadas. En producción el host es
    // el de Supabase y esto queda en `false`.
    dangerouslyAllowLocalIP: supabaseHost === "127.0.0.1" || supabaseHost === "localhost",
  },
};

export default nextConfig;
