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
}

const PRICES: Record<SupportedCurrency, { amountCents: number; symbol: string }> = {
  brl: { amountCents: 6990, symbol: "R$" },
  usd: { amountCents: 1499, symbol: "$" },
  eur: { amountCents: 1399, symbol: "€" },
};

export function getPriceInfo(currency: SupportedCurrency): PriceInfo {
  const { amountCents, symbol } = PRICES[currency];
  const amount = amountCents / 100;

  const useComma = currency === "brl";
  const separator = useComma ? "," : ".";
  const whole = Math.floor(amount).toString();
  const fraction = String(amountCents % 100).padStart(2, "0");
  const formatted = `${symbol} ${whole}${separator}${fraction}`;

  return {
    currency,
    amountCents,
    symbol,
    whole,
    fraction,
    separator,
    formatted,
    installmentsNote: currency === "brl" ? "18x" : null,
  };
}

export function getAmountCents(currency: SupportedCurrency): number {
  return PRICES[currency].amountCents;
}
