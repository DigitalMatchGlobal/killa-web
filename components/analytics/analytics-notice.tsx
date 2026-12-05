import { gaId } from "@/lib/analytics";

/**
 * Aviso del pie. Sólo aparece si Google Analytics está encendido, y dice lo
 * que de verdad pasa: GA guarda cookies propias para contar visitas y las
 * señales para publicidad están apagadas (`gaConfig` en lib/analytics).
 */
export function AnalyticsNotice({ className }: { className?: string }) {
  if (!gaId()) return null;
  return (
    <p className={className}>
      Usamos Google Analytics para contar las visitas al sitio. No usamos esos datos para publicidad.
    </p>
  );
}
