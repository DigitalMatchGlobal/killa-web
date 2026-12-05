/**
 * Herramientas de diseño en local, nunca en producción:
 * - `ADS_DEMO=1`    muestra la botonera "Maqueta" (ver sin publicidad / marcar espacios).
 * - `ADS_DEMO=guia` además escribe debajo de cada espacio su letra y medida.
 */
export type AdsDemoMode = "off" | "on" | "guia";

export function adsDemoMode(): AdsDemoMode {
  const value = process.env.ADS_DEMO;
  if (value === "guia") return "guia";
  if (value === "1" || value === "true") return "on";
  return "off";
}
