"use client";

import { SubscribeButton } from "@/components/public/subscribe-button";
import { useCurrency } from "@/components/public/pricing-display";
import { getPriceInfo } from "@/lib/stripe/currency";

interface Props {
  planName: string;
}

export function OfferSubscribeButton({ planName }: Props) {
  const currency = useCurrency();
  const price = getPriceInfo(currency);

  const label =
    currency === "brl"
      ? `Garantir meu acesso · ${price.formatted}`
      : `Get my access · ${price.formatted}`;

  return (
    <SubscribeButton
      planSlug="curso_digital"
      planName={planName}
      currency={currency}
      featured
      size="lg"
      label={label}
    />
  );
}
