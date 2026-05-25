import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe/client";
import { buildReferenceId } from "@/lib/pagbank";
import {
  type SupportedCurrency,
  getAmountCents,
} from "@/lib/stripe/currency";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://zelobjj.com.br";

const VALID_CURRENCIES = new Set<SupportedCurrency>(["brl", "usd", "eur"]);

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = (await request.json()) as {
      planSlug?: string;
      currency?: string;
    };
    const planSlug = body.planSlug;
    if (!planSlug) {
      return NextResponse.json({ error: "Plano inválido" }, { status: 400 });
    }

    const currency = (
      VALID_CURRENCIES.has(body.currency as SupportedCurrency)
        ? body.currency!
        : "brl"
    ).toLowerCase() as SupportedCurrency;

    const { data: plan } = await supabase
      .from("plans")
      .select("id, slug, name, price_monthly")
      .eq("slug", planSlug)
      .eq("is_active", true)
      .single();

    if (!plan?.price_monthly) {
      return NextResponse.json(
        { error: "Plano sem valor configurado" },
        { status: 503 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", user.id)
      .single();

    const reference = buildReferenceId(user.id, plan.slug);

    const { data: existing } = await supabase
      .from("subscriptions")
      .select("status")
      .eq("user_id", user.id)
      .eq("plan_id", plan.id)
      .maybeSingle();

    const ACTIVE_STATUSES = new Set(["paid", "active", "trial"]);
    if (existing?.status && ACTIVE_STATUSES.has(existing.status)) {
      return NextResponse.json(
        { error: "Você já tem acesso ativo a este plano." },
        { status: 409 }
      );
    }

    const amountCents = getAmountCents(currency);
    const buyerEmail = profile?.email ?? user.email;

    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      currency,
      line_items: [
        {
          price_data: {
            currency,
            product_data: { name: plan.name },
            unit_amount: amountCents,
          },
          quantity: 1,
        },
      ],
      customer_email: buyerEmail || undefined,
      metadata: {
        userId: user.id,
        planSlug: plan.slug,
        referenceId: reference,
      },
      success_url: `${APP_URL}/obrigado?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${APP_URL}/#oferta`,
      payment_method_types:
        currency === "brl"
          ? ["card", "boleto", "pix"]
          : ["card"],
    });

    const { error: upsertError } = await supabase.from("subscriptions").upsert(
      {
        user_id: user.id,
        plan_id: plan.id,
        status: "pending",
        pagbank_reference_id: reference,
        stripe_session_id: session.id,
        currency: currency.toUpperCase(),
      },
      { onConflict: "user_id,plan_id" }
    );

    if (upsertError) {
      console.error("[checkout] erro ao gravar subscription pending:", upsertError);
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Checkout error:", error);
    const message =
      error instanceof Error ? error.message : "Erro ao gerar link de pagamento";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
