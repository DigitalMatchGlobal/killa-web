/** Formato de números del panel comercial (sirve en servidor y en cliente). */
const nf = new Intl.NumberFormat("es-AR");
export const fmtNum = (n: number) => nf.format(Math.round(n));
export const fmtCompact = (n: number) =>
  n >= 10_000 ? `${(n / 1000).toFixed(n >= 100_000 ? 0 : 1).replace(".", ",")} mil` : fmtNum(n);
export const fmtPct = (n: number, digits = 1) => `${(n * 100).toFixed(digits).replace(".", ",")} %`;
