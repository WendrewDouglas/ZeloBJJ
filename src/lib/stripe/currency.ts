export type SupportedCurrency = "brl" | "usd" | "eur";

const EUR_COUNTRIES = new Set([
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR",
  "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK",
]);

export function getCurrencyForCountry(countryCode: string | null): SupportedCurrency {
  if (!countryCode) return "usd";
  const cc = countryCode.toUpperCase();
  if (cc === "BR") return "brl";
  if (EUR_COUNTRIES.has(cc)) return "eur";
  return "usd";
}

export interface PriceInfo {
  currency: SupportedCurrency;
  amountCents: number;
  symbol: string;
  whole: string;
  fraction: string;
  separator: string;
  formatted: string;
  installmentsNote: string | null;
  /** Preço cheio formatado quando há campanha ativa para a moeda (para exibir "de/por"). */
  originalFormatted: string | null;
  /** Desconto em % (arredondado) quando há campanha ativa. */
  discountPercent: number | null;
}

const PRICES: Record<SupportedCurrency, { amountCents: number; symbol: string }> = {
  brl: { amountCents: 6990, symbol: "R$" },
  usd: { amountCents: 1499, symbol: "$" },
  eur: { amountCents: 1399, symbol: "€" },
};

/**
 * Campanha promocional. Fonte única de verdade: o /api/checkout cobra via
 * getAmountCents() e a landing exibe via getPriceInfo(), então tela e cobrança
 * nunca divergem. Ao passar de `endsAt`, o preço volta sozinho para PRICES.
 */
export const CAMPAIGN = {
  name: "Black November",
  // 30/11/2026 23:59:59 em Brasília (UTC-3) = 01/12/2026 03:00 UTC
  endsAt: new Date("2026-12-01T03:00:00Z"),
  prices: { brl: 3990 } as Partial<Record<SupportedCurrency, number>>,
};

function getCampaignCents(currency: SupportedCurrency, now: Date): number | null {
  if (now >= CAMPAIGN.endsAt) return null;
  return CAMPAIGN.prices[currency] ?? null;
}

export function isCampaignActive(currency: SupportedCurrency, now: Date = new Date()): boolean {
  return getCampaignCents(currency, now) !== null;
}

function formatCents(currency: SupportedCurrency, amountCents: number) {
  const { symbol } = PRICES[currency];
  const separator = currency === "brl" ? "," : ".";
  const whole = Math.floor(amountCents / 100).toString();
  const fraction = String(amountCents % 100).padStart(2, "0");
  return { symbol, separator, whole, fraction, formatted: `${symbol} ${whole}${separator}${fraction}` };
}

export function getPriceInfo(currency: SupportedCurrency, now: Date = new Date()): PriceInfo {
  const regularCents = PRICES[currency].amountCents;
  const campaignCents = getCampaignCents(currency, now);
  const amountCents = campaignCents ?? regularCents;
  const f = formatCents(currency, amountCents);

  return {
    currency,
    amountCents,
    symbol: f.symbol,
    whole: f.whole,
    fraction: f.fraction,
    separator: f.separator,
    formatted: f.formatted,
    installmentsNote: currency === "brl" ? "18x" : null,
    originalFormatted: campaignCents !== null ? formatCents(currency, regularCents).formatted : null,
    discountPercent:
      campaignCents !== null ? Math.round((1 - campaignCents / regularCents) * 100) : null,
  };
}

export function getAmountCents(currency: SupportedCurrency, now: Date = new Date()): number {
  return getCampaignCents(currency, now) ?? PRICES[currency].amountCents;
}
