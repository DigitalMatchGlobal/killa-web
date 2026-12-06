import "server-only";

import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

import { channelOf, type AudiencePeriod, type AudienceReport, type AudienceTotals, type ChannelKey } from "./types";

/**
 * Cliente mínimo de la API de datos de Google Analytics 4 (v1beta), sin
 * dependencias: firma el JWT de la cuenta de servicio con `node:crypto` y pide
 * los informes por REST.
 *
 * Variables (sólo servidor, nunca `NEXT_PUBLIC_`):
 * - `GA_PROPERTY_ID`: el número de la propiedad (Administrar → Detalles de la
 *   propiedad), NO el `G-…` del flujo.
 * - `GA_CLIENT_EMAIL`: correo de la cuenta de servicio de Google Cloud.
 * - `GA_PRIVATE_KEY`: su clave privada (el campo `private_key` del JSON; los
 *   `\n` literales se convierten a saltos de línea).
 *
 * En local, en vez de las dos últimas se puede usar `GA_KEY_FILE`: la ruta al
 * JSON de la llave (vive en `~/.dmg-ops/`, fuera del repo).
 *
 * La cuenta de servicio se agrega en Analytics con rol **Lector**: sólo puede
 * leer informes.
 */

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const API = "https://analyticsdata.googleapis.com/v1beta";

type Credentials = { propertyId: string; clientEmail: string; privateKey: string };

export function gaCredentials(): Credentials | null {
  const propertyId = process.env.GA_PROPERTY_ID?.trim();
  let clientEmail = process.env.GA_CLIENT_EMAIL?.trim();
  let privateKey = process.env.GA_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  const keyFile = process.env.GA_KEY_FILE?.trim();
  if (keyFile && (!clientEmail || !privateKey)) {
    try {
      const json = JSON.parse(readFileSync(keyFile, "utf8")) as { client_email?: string; private_key?: string };
      clientEmail = json.client_email;
      privateKey = json.private_key;
    } catch {
      return null;
    }
  }
  if (!propertyId || !/^\d+$/.test(propertyId) || !clientEmail || !privateKey) return null;
  return { propertyId, clientEmail, privateKey };
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString("base64url");

async function accessToken(c: Credentials): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: c.clientEmail, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const signature = createSign("RSA-SHA256").update(`${header}.${claims}`).sign(c.privateKey).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${header}.${claims}.${signature}` }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GA token ${res.status}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

type Row = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
type Report = { rows?: Row[] };

async function call<T>(token: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GA ${path.split(":")[1]} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

const dim = (r: Row, i = 0) => r.dimensionValues?.[i]?.value ?? "";
const met = (r: Row, i = 0) => Number(r.metricValues?.[i]?.value ?? 0);

const TOTAL_METRICS = ["activeUsers", "newUsers", "sessions", "screenPageViews", "userEngagementDuration"].map((name) => ({ name }));

function totalsFrom(row: Row | undefined, offset = 0): AudienceTotals {
  if (!row) return { users: 0, newUsers: 0, sessions: 0, views: 0, secondsPerUser: 0 };
  const users = met(row, offset);
  return {
    users,
    newUsers: met(row, offset + 1),
    sessions: met(row, offset + 2),
    views: met(row, offset + 3),
    secondsPerUser: users ? met(row, offset + 4) / users : 0,
  };
}

/** `20261205` → `2026-12-05`. */
const isoDay = (yyyymmdd: string) => `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;

export async function fetchGaAudience(c: Credentials, days: AudiencePeriod): Promise<AudienceReport> {
  const token = await accessToken(c);
  const current = { startDate: `${days}daysAgo`, endDate: "yesterday" };
  const previous = { startDate: `${days * 2}daysAgo`, endDate: `${days + 1}daysAgo` };
  const property = `properties/${c.propertyId}`;

  const [batch, realtime] = await Promise.all([
    call<{ reports: Report[] }>(token, `${property}:batchRunReports`, {
      requests: [
        // 0 · totales del período y del anterior (sin dimensión: una fila por rango)
        { dateRanges: [current, previous], metrics: TOTAL_METRICS },
        // 1 · por día
        { dateRanges: [current], dimensions: [{ name: "date" }], metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }], orderBys: [{ dimension: { dimensionName: "date" } }], limit: 400 },
        // 2 · notas más leídas
        {
          dateRanges: [current],
          dimensions: [{ name: "pagePath" }, { name: "pageTitle" }],
          metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
          dimensionFilter: { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/tv/noticias/" } } },
          orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
          limit: 10,
        },
        // 3 · de dónde llegan
        { dateRanges: [current], dimensions: [{ name: "sessionSource" }, { name: "sessionMedium" }], metrics: [{ name: "sessions" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 100 },
        // 4 · ciudades y dispositivo en un solo pedido no se puede (dimensiones distintas): ciudades acá
        { dateRanges: [current], dimensions: [{ name: "city" }], metrics: [{ name: "activeUsers" }], orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }], limit: 12 },
      ],
    }),
    call<Report>(token, `${property}:runRealtimeReport`, { metrics: [{ name: "activeUsers" }] }).catch(() => null),
  ]);

  const devicesReport = await call<Report>(token, `${property}:runReport`, {
    dateRanges: [current],
    dimensions: [{ name: "deviceCategory" }],
    metrics: [{ name: "activeUsers" }],
  });

  const [totalsR, dailyR, pagesR, sourcesR, citiesR] = batch.reports;

  // Con dos rangos y sin dimensiones, GA agrega la dimensión `dateRange`
  // ("date_range_0" / "date_range_1").
  const rangeRow = (name: string) => totalsR.rows?.find((r) => dim(r) === name) ?? (name === "date_range_0" ? totalsR.rows?.[0] : undefined);

  const channels = new Map<ChannelKey, number>();
  for (const r of sourcesR.rows ?? []) {
    const key = channelOf(dim(r, 0), dim(r, 1));
    channels.set(key, (channels.get(key) ?? 0) + met(r));
  }

  let mobile = 0;
  let desktop = 0;
  for (const r of devicesReport.rows ?? []) {
    if (dim(r) === "desktop") desktop += met(r);
    else mobile += met(r); // mobile + tablet
  }

  const previousTotals = rangeRow("date_range_1");

  return {
    source: "ga",
    days,
    totals: totalsFrom(rangeRow("date_range_0")),
    previous: previousTotals ? totalsFrom(previousTotals) : null,
    daily: (dailyR.rows ?? []).map((r) => ({ day: isoDay(dim(r)), users: met(r, 0), views: met(r, 1) })),
    articles: (pagesR.rows ?? []).map((r) => ({
      path: dim(r, 0),
      title: dim(r, 1).replace(/\s*·\s*Killa TV\s*$/i, ""),
      views: met(r, 0),
      users: met(r, 1),
    })),
    channels: [...channels.entries()].map(([key, sessions]) => ({ key, sessions })).sort((a, b) => b.sessions - a.sessions),
    cities: (citiesR.rows ?? [])
      .filter((r) => dim(r) && dim(r) !== "(not set)")
      .slice(0, 8)
      .map((r) => ({ city: dim(r), users: met(r) })),
    devices: { mobile, desktop },
    realtime: realtime ? met(realtime.rows?.[0] ?? {}) : null,
    generatedAt: new Date().toISOString(),
  };
}
