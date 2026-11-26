"use client";

import { useMemo } from "react";
import {
  type SupportedCurrency,
  getPriceInfo,
  isCampaignActive,
} from "@/lib/stripe/currency";

function readCurrencyCookie(): SupportedCurrency {
  if (typeof document === "undefined") return "brl";
  const match = document.cookie.match(/(?:^|;\s*)currency=(\w+)/);
  const val = match?.[1]?.toLowerCase();
  if (val === "usd" || val === "eur") return val;
  return "brl";
}

export function useCurrency(): SupportedCurrency {
  return useMemo(() => readCurrencyCookie(), []);
}

interface PricingDisplayProps {
  showInstallments?: boolean;
}

export function PricingDisplay({ showInstallments = true }: PricingDisplayProps) {
  const currency = useCurrency();
  const price = getPriceInfo(currency);

  return (
    <>
      {price.originalFormatted && (
        <div className="mb-1 flex items-center justify-center gap-2">
          <span className="text-lg text-gray-text line-through decoration-red-500/80">
            {price.originalFormatted}
          </span>
          <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
            -{price.discountPercent}%
          </span>
        </div>
      )}
      <div className="flex items-baseline justify-center gap-1">
        <span className="text-xl text-gray-text">{price.symbol}</span>
        <span className="text-6xl font-extrabold text-gold md:text-7xl">
          {price.whole}
        </span>
        <span className="text-2xl font-bold text-gold">
          {price.separator}{price.fraction}
        </span>
      </div>
      {showInstallments && (
        <p className="mt-2 text-sm text-gray-text">
          {currency === "brl" ? (
            <>
              à vista · em até <strong className="text-white">18x</strong> no
              cartão
            </>
          ) : (
            <>one-time payment</>
          )}
        </p>
      )}
    </>
  );
}

export function PricingCtaLabel() {
  const currency = useCurrency();
  const price = getPriceInfo(currency);

  const labels: Record<SupportedCurrency, string> = {
    brl: `Garantir meu acesso · ${price.formatted}`,
    usd: `Get my access · ${price.formatted}`,
    eur: `Get my access · ${price.formatted}`,
  };

  return labels[currency];
}

/** Selo da seção de oferta: nome da campanha enquanto ativa para a moeda do visitante. */
export function OfferEyebrow({ regular, campaign }: { regular: string; campaign: string }) {
  const currency = useCurrency();
  return <>{isCampaignActive(currency) ? campaign : regular}</>;
}

/** Rótulo de CTA com o preço vigente anexado: "Comprar agora · R$ 39,90". */
export function PriceCtaLabel({ prefix }: { prefix: string }) {
  const currency = useCurrency();
  return <>{`${prefix} · ${getPriceInfo(currency).formatted}`}</>;
}

export function PricingSecureBadge() {
  const currency = useCurrency();
  if (currency === "brl") return <>Pagamento seguro via Stripe</>;
  return <>Secure payment via Stripe</>;
}
