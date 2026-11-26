import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { CAMPAIGN, getPriceInfo, isCampaignActive } from "@/lib/stripe/currency";

/**
 * Imagem de compartilhamento (WhatsApp, Instagram, Facebook, X...).
 * - pt + campanha ativa: arte da Black November com "de/por".
 * - demais casos (en/ko, ou após o fim da campanha): arte institucional sem preço.
 * revalidate garante que a arte da campanha saia do ar sozinha após CAMPAIGN.endsAt.
 */
export const revalidate = 3600;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Zelo BJJ — Curso de Jiu-Jitsu Brasileiro";

const GOLD = "#C5A028";
const GOLD_LIGHT = "#D4B84A";
const COPY = {
  pt: {
    title: "Curso de Jiu-Jitsu Brasileiro",
    subtitle: "Completo Digital · Acesso vitalício",
    tagline: "Do zero ao avançado. Pague uma vez, acesse para sempre.",
    from: "De",
    to: "por",
    until: "Só até 30/11",
  },
  en: {
    title: "Brazilian Jiu-Jitsu Course",
    subtitle: "Complete Digital · Lifetime access",
    tagline: "From beginner to advanced. Pay once, access forever.",
    from: "Was",
    to: "now",
    until: "Until Nov 30",
  },
};

export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const copy = locale === "pt" ? COPY.pt : COPY.en;
  const showCampaign = locale === "pt" && isCampaignActive("brl");
  const price = getPriceInfo("brl");

  const [extraBold, regular, logo] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Geist-ExtraBold.ttf")),
    readFile(join(process.cwd(), "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf")),
    readFile(join(process.cwd(), "public/logo.png")),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 72px",
          gap: 56,
          background: "#0a0a0a",
          backgroundImage: `radial-gradient(circle at 18% 50%, rgba(197,160,40,0.28), transparent 55%)`,
          fontFamily: "Geist",
          color: "#ffffff",
          position: "relative",
        }}
      >
        {/* Moldura dourada */}
        <div
          style={{
            position: "absolute",
            top: 20,
            left: 20,
            right: 20,
            bottom: 20,
            border: `2px solid rgba(197,160,40,0.45)`,
            borderRadius: 28,
            display: "flex",
          }}
        />

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={330} height={331} style={{ borderRadius: 24 }} alt="" />

        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          {showCampaign && (
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 22 }}>
              <div
                style={{
                  display: "flex",
                  background: "#000",
                  border: `2px solid ${GOLD}`,
                  color: GOLD_LIGHT,
                  fontWeight: 800,
                  fontSize: 30,
                  letterSpacing: 5,
                  padding: "8px 22px",
                  borderRadius: 999,
                }}
              >
                {CAMPAIGN.name.toUpperCase()}
              </div>
              <div
                style={{
                  display: "flex",
                  background: "#dc2626",
                  fontWeight: 800,
                  fontSize: 30,
                  padding: "8px 18px",
                  borderRadius: 999,
                }}
              >
                -{price.discountPercent}%
              </div>
            </div>
          )}

          <div style={{ display: "flex", fontSize: 54, fontWeight: 800, lineHeight: 1.05 }}>
            {copy.title}
          </div>
          <div style={{ display: "flex", fontSize: 30, color: GOLD_LIGHT, marginTop: 12 }}>
            {copy.subtitle}
          </div>

          {showCampaign ? (
            <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 12, fontSize: 34, color: "#a3a3a3" }}>
                {copy.from}
                <span style={{ textDecoration: "line-through", color: "#a3a3a3" }}>
                  {price.originalFormatted}
                </span>
                {copy.to}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", color: GOLD, fontWeight: 800 }}>
                <span style={{ fontSize: 44, marginRight: 10 }}>{price.symbol}</span>
                <span style={{ fontSize: 120, lineHeight: 1 }}>{price.whole}</span>
                <span style={{ fontSize: 56 }}>
                  {price.separator}
                  {price.fraction}
                </span>
                <span
                  style={{
                    display: "flex",
                    marginLeft: 24,
                    fontSize: 28,
                    color: "#fff",
                    background: "rgba(220,38,38,0.9)",
                    padding: "6px 16px",
                    borderRadius: 10,
                    alignSelf: "center",
                  }}
                >
                  {copy.until}
                </span>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", fontSize: 30, color: "#d4d4d4", marginTop: 30, lineHeight: 1.3 }}>
              {copy.tagline}
            </div>
          )}

          <div style={{ display: "flex", fontSize: 26, color: "#a3a3a3", marginTop: 28 }}>
            zelobjj.com.br
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist", data: extraBold, weight: 800, style: "normal" },
      ],
    }
  );
}
