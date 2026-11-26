"use client";

import { useTranslations } from "next-intl";
import { SubscribeButton } from "@/components/public/subscribe-button";
import { useCurrency } from "@/components/public/pricing-display";
import { CtaPrice } from "@/components/public/campaign";

interface Props {
  planName: string;
}

export function OfferSubscribeButton({ planName }: Props) {
  const currency = useCurrency();
  const prefix = useTranslations("hero")("ctaPrimary");

  return (
    <SubscribeButton
      planSlug="curso_digital"
      planName={planName}
      currency={currency}
      featured
      size="lg"
      label={
        <span>
          {prefix} · <CtaPrice />
        </span>
      }
    />
  );
}
