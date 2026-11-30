export interface MetalRates {
  gold24k10g: number;
  gold22k10g: number;
  silver1kg: number;
  session: "AM" | "PM";
  source: "IBJA";
  /** IBJA publication date (YYYY-MM-DD) when the page exposes it. */
  rateDate: string | null;
  updatedAt: string;
}

const IBJA_PAGE_URL = "https://ibjarates.com/";

function parseSpan(html: string, id: string): number | null {
  const match = html.match(
    new RegExp(`<span[^>]*\\bid=["']${id}["'][^>]*>([\\d,\\.\\s]*)</span>`, "i"),
  );
  if (!match?.[1]) return null;
  const cleaned = match[1].replace(/[,\s]/g, "").trim();
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function parseRateDate(html: string): string | null {
  const match = html.match(
    /UploadedFiles\/30DaysPdf\/Pdf_\d+_(\d{4})(\d{2})(\d{2})\d+_/i,
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const iso = `${match[1]}-${match[2]}-${match[3]}`;
  const time = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(time)) return null;
  const check = new Date(time);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return iso;
}

function pickSessionRate(
  html: string,
  baseId: string,
): { value: number; session: "AM" | "PM" } | null {
  const pm = parseSpan(html, `${baseId}_PM`);
  if (pm != null) return { value: pm, session: "PM" };
  const am = parseSpan(html, `${baseId}_AM`);
  if (am != null) return { value: am, session: "AM" };
  return null;
}

export function parseIbjaHtml(html: string): MetalRates {
  const gold24 = pickSessionRate(html, "lblGold999");
  const gold22 = pickSessionRate(html, "lblGold916");
  const silver = pickSessionRate(html, "lblSilver999");

  if (!gold24 || !gold22 || !silver) {
    throw new Error("Could not parse IBJA metal rates from page HTML");
  }

  return {
    gold24k10g: gold24.value,
    gold22k10g: gold22.value,
    silver1kg: silver.value,
    session: gold24.session,
    source: "IBJA",
    rateDate: parseRateDate(html),
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchIbjaRates(): Promise<MetalRates> {
  const response = await fetch(IBJA_PAGE_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; LumenMetalRates/1.0; +https://localhost)",
      Accept: "text/html",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`IBJA fetch failed with status ${response.status}`);
  }

  const html = await response.text();
  return parseIbjaHtml(html);
}

export function formatRateDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Date and time of the last successful fetch, in India Standard Time. */
export function formatUpdatedAt(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (!Number.isFinite(date.getTime())) return isoDateTime;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}
