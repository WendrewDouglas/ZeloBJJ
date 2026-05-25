"use client";

import { ArrowRight } from "lucide-react";
import { useCurrency } from "@/components/public/pricing-display";
import { getPriceInfo } from "@/lib/stripe/currency";

export function HeroCta() {
  const currency = useCurrency();
  const price = getPriceInfo(currency);

  const label =
    currency === "brl"
      ? `Garantir meu acesso · ${price.formatted}`
      : `Get my access · ${price.formatted}`;

  return (
    <a
      href="#oferta"
      className="group relative inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold px-8 py-4 text-base font-bold text-dark shadow-xl shadow-gold/20 transition-all hover:bg-gold-light md:text-lg"
    >
      {label}
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </a>
  );
}
