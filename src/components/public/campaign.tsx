"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Flame } from "lucide-react";
import { useCurrency } from "@/components/public/pricing-display";
import { CAMPAIGN, getPriceInfo, isCampaignActive } from "@/lib/stripe/currency";

/**
 * Componentes de divulgação da campanha (CAMPAIGN em lib/stripe/currency.ts).
 * Todos somem sozinhos quando a campanha termina ou quando a moeda do visitante
 * não tem preço promocional.
 */

/** Relógio que só começa a contar após montar (evita mismatch de hidratação). */
function useNow(intervalMs = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, intervalMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}

export function useCampaign() {
  const currency = useCurrency();
  const now = useNow();
  const active = isCampaignActive(currency, now ?? undefined);
  const price = getPriceInfo(currency, now ?? undefined);
  return { active, price, now };
}

function formatRemaining(now: Date | null): string {
  if (!now) return "--:--:--";
  const ms = Math.max(0, CAMPAIGN.endsAt.getTime() - now.getTime());
  const total = Math.floor(ms / 1000);
  const d = Math.floor(total / 86400);
  const pad = (n: number) => String(n).padStart(2, "0");
  const hms = `${pad(Math.floor((total % 86400) / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return d > 0 ? `${d}d ${hms}` : hms;
}

function Countdown({ now }: { now: Date | null }) {
  return (
    <span className="font-mono tabular-nums" suppressHydrationWarning>
      {formatRemaining(now)}
    </span>
  );
}

/** "De R$ 69,90 por R$ 39,90" */
function FromTo({ className = "" }: { className?: string }) {
  const t = useTranslations("campaign");
  const { price } = useCampaign();
  return (
    <span className={className}>
      {t("from")}{" "}
      <s className="decoration-red-500/80 opacity-70">{price.originalFormatted}</s>{" "}
      {t("to")} <strong className="font-extrabold">{price.formatted}</strong>
    </span>
  );
}

/** Item 1 — faixa fixa no topo com contagem regressiva. */
export function CampaignTopBanner() {
  const t = useTranslations("campaign");
  const { active, now, price } = useCampaign();
  if (!active) return null;

  return (
    <a
      href="#oferta"
      className="fixed inset-x-0 top-0 z-[60] flex h-10 items-center justify-center gap-2 border-b border-gold/40 bg-black px-3 text-xs text-white transition-colors hover:bg-dark-lighter md:gap-4 md:text-sm"
    >
      <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-widest text-gold">
        <Flame className="h-4 w-4 text-red-500" />
        {CAMPAIGN.name}
      </span>
      <FromTo className="hidden sm:inline" />
      <strong className="font-extrabold sm:hidden">{price.formatted}</strong>
      <span className="rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold md:text-xs">
        <span className="hidden md:inline">{t("endsIn")} </span>
        <Countdown now={now} />
      </span>
      <ArrowRight className="hidden h-4 w-4 text-gold md:block" />
    </a>
  );
}

/** Espaço extra no topo do hero quando a faixa está visível. */
export function CampaignTopSpacer() {
  const { active } = useCampaign();
  return active ? <div className="h-10" aria-hidden /> : null;
}

/** Item 2 — selo do hero: troca o selo regular pelo da campanha. */
export function HeroBadgeText({ regular }: { regular: string }) {
  const t = useTranslations("campaign");
  const { active, price } = useCampaign();
  if (!active) return <>{regular}</>;
  return <>{t("heroBadge", { name: CAMPAIGN.name, percent: price.discountPercent ?? 0 })}</>;
}

/** Item 2 — âncora de preço "de/por" logo acima do CTA principal. */
export function HeroPriceAnchor() {
  const t = useTranslations("campaign");
  const { active, price } = useCampaign();
  if (!active) return null;
  return (
    <div className="mb-1 text-center">
      <p className="text-base text-white md:text-lg">
        <FromTo />
        <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white align-middle">
          -{price.discountPercent}%
        </span>
      </p>
      <p className="mt-1 text-xs text-gray-text">{t("installments")}</p>
    </div>
  );
}

/** Item 3 — preço para dentro dos botões: "R$ 69,90 R$ 39,90" com o original riscado. */
export function CtaPrice() {
  const { price } = useCampaign();
  return (
    <>
      {price.originalFormatted && (
        <s className="hidden whitespace-nowrap font-semibold opacity-60 sm:inline">
          {price.originalFormatted}{" "}
        </s>
      )}
      <span className="whitespace-nowrap">{price.formatted}</span>
    </>
  );
}

/** Item 5 — barra fixa no rodapé (mobile), oculta quando a seção de oferta está visível. */
export function MobileStickyCta() {
  const t = useTranslations("campaign");
  const { active, price, now } = useCampaign();
  const [pastHero, setPastHero] = useState(false);
  const [offerVisible, setOfferVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const offer = document.getElementById("oferta");
    let io: IntersectionObserver | undefined;
    if (offer) {
      io = new IntersectionObserver(([e]) => setOfferVisible(e.isIntersecting), {
        threshold: 0.15,
      });
      io.observe(offer);
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  const visible = active && pastHero && !offerVisible;

  // Sinaliza no <body> para o botão flutuante do WhatsApp subir e não cobrir a barra.
  useEffect(() => {
    if (visible) document.body.setAttribute("data-sticky-cta", "");
    else document.body.removeAttribute("data-sticky-cta");
    return () => document.body.removeAttribute("data-sticky-cta");
  }, [visible]);

  if (!active) return null;

  return (
    <>
      {/* Reserva espaço para a barra não cobrir o rodapé */}
      <div className="h-20 md:hidden" aria-hidden />
      <div
        className={`fixed inset-x-0 bottom-0 z-50 border-t border-gold/40 bg-dark/95 px-4 pt-3 backdrop-blur-xl transition-transform duration-300 md:hidden ${
          visible ? "translate-y-0" : "translate-y-full"
        }`}
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        aria-hidden={!visible}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gold">
              <Flame className="h-3.5 w-3.5 text-red-500" />
              {CAMPAIGN.name} · <Countdown now={now} />
            </p>
            <p className="text-sm text-white">
              <s className="text-gray-text decoration-red-500/80">{price.originalFormatted}</s>{" "}
              <strong className="text-lg font-extrabold text-gold">{price.formatted}</strong>
            </p>
          </div>
          <a
            href="#oferta"
            tabIndex={visible ? 0 : -1}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gold px-5 py-3 text-sm font-bold text-dark shadow-lg shadow-gold/20"
          >
            {t("stickyCta")}
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </>
  );
}
