import type { AudiencePeriod, AudienceReport, AudienceTotals, ChannelKey } from "./types";

/**
 * Datos INVENTADOS para ver la pantalla en local antes de conectar Google
 * Analytics. Nunca se muestran en producción (ver `getAudience`).
 *
 * Órdenes de magnitud de un medio regional chico: unas 6–7 mil personas por mes,
 * casi todas desde el celular y llegando por WhatsApp y Facebook. Son
 * deterministas (misma semilla, mismos números) para que las capturas no
 * cambien entre recargas.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const dayIso = (offset: number) => {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
};

function totalsFor(daily: { users: number; views: number }[]): AudienceTotals {
  const sumUsers = daily.reduce((s, d) => s + d.users, 0);
  const views = daily.reduce((s, d) => s + d.views, 0);
  // Las personas distintas del período son menos que la suma diaria (vuelven).
  const users = Math.round(sumUsers * (daily.length > 10 ? 0.62 : 0.78));
  return { users, newUsers: Math.round(users * 0.71), sessions: Math.round(sumUsers * 1.12), views, secondsPerUser: 74 + daily.length / 4 };
}

export function demoAudience(days: AudiencePeriod, titles: { path: string; title: string }[]): AudienceReport {
  const rand = rng(20261205 + days);
  const series = (count: number, base: number) =>
    Array.from({ length: count }, (_, i) => {
      const offset = count - i; // hasta ayer
      const date = new Date(`${dayIso(offset)}T12:00:00Z`);
      const weekday = date.getUTCDay();
      const weekend = weekday === 0 || weekday === 6 ? 0.82 : 1;
      const growth = 0.85 + (i / count) * 0.3; // el sitio nuevo crece de a poco
      const spike = rand() > 0.93 ? 1.9 + rand() : 1; // una nota que explotó en WhatsApp
      const users = Math.round(base * weekend * growth * spike * (0.85 + rand() * 0.3));
      return { day: dayIso(offset), users, views: Math.round(users * (1.55 + rand() * 0.35)) };
    });

  const daily = series(days, 290);
  const previousDaily = series(days, 240);

  const totals = totalsFor(daily);
  const sessions = totals.sessions;
  const share: [ChannelKey, number][] = [
    ["whatsapp", 0.37],
    ["facebook", 0.26],
    ["google", 0.17],
    ["directo", 0.13],
    ["instagram", 0.05],
    ["otros", 0.02],
  ];

  const fallbackTitles = [
    "Cafayate: arrancó la temporada de verano con récord de visitantes",
    "Corte programado de energía en San Carlos este jueves",
    "Copa Killa: así quedaron las semifinales",
    "Serenata a Cafayate 2027: confirmaron la grilla completa",
    "Cachi celebra sus fiestas patronales",
    "Nueva conexión de fibra óptica llega a Animaná",
    "Ruta 40: estado de los caminos tras las lluvias",
    "Feria de artesanos en la plaza de Santa María",
  ].map((title, i) => ({ path: `/tv/noticias/demo-${i}`, title }));
  const pool = (titles.length >= 5 ? titles : fallbackTitles).slice(0, 8);
  let remaining = totals.views * 0.58;
  const articles = pool.map((t, i) => {
    const views = Math.round(remaining * (i === 0 ? 0.24 : 0.17 - i * 0.012));
    remaining -= views;
    return { ...t, views, users: Math.round(views * 0.72) };
  });

  const cityShare: [string, number][] = [
    ["Cafayate", 0.31],
    ["Salta", 0.19],
    ["San Carlos", 0.09],
    ["Cachi", 0.07],
    ["Santa María", 0.06],
    ["San Miguel de Tucumán", 0.05],
    ["Buenos Aires", 0.04],
    ["Molinos", 0.02],
  ];

  return {
    source: "demo",
    days,
    totals,
    previous: totalsFor(previousDaily),
    daily,
    articles,
    channels: share.map(([key, s]) => ({ key, sessions: Math.round(sessions * s) })),
    cities: cityShare.map(([city, s]) => ({ city, users: Math.round(totals.users * s) })),
    devices: { mobile: Math.round(totals.users * 0.86), desktop: Math.round(totals.users * 0.14) },
    realtime: 7,
    generatedAt: new Date().toISOString(),
  };
}
