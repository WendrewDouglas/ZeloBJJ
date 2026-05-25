import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getStripe } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";
import { notifyAdmin } from "@/lib/email/admin-alert";
import type Stripe from "stripe";

const ACTIVE_STATUSES = new Set(["paid", "active", "trial"]);

export async function POST(request: Request) {
  const rawBody = await request.text();
  const headersList = await headers();
  const signature = headersList.get("stripe-signature");

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("[stripe-webhook] STRIPE_WEBHOOK_SECRET not configured");
    return NextResponse.json({ error: "not_configured" }, { status: 500 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, signature ?? "", webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[stripe-webhook] signature verification failed:", msg);
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true, ignored: event.type });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const userId = session.metadata?.userId;
  const planSlug = session.metadata?.planSlug;

  if (!userId || !planSlug) {
    console.warn("[stripe-webhook] session missing metadata", {
      sessionId: session.id,
      metadata: session.metadata,
    });
    return NextResponse.json({ received: true, unattributed: true });
  }

  const supabase = createAdminClient();

  try {
    const { data: plan } = await supabase
      .from("plans")
      .select("id, name")
      .eq("slug", planSlug)
      .eq("is_active", true)
      .single();

    if (!plan) {
      console.warn("[stripe-webhook] no active plan for slug:", planSlug);
      return NextResponse.json({ received: true, ignored: true });
    }

    const paidAt = session.payment_intent
      ? new Date().toISOString()
      : null;

    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null;

    const { error: rpcError } = await supabase.rpc("sync_stripe_subscription", {
      p_user_id: userId,
      p_plan_id: plan.id,
      p_stripe_session_id: session.id,
      p_stripe_payment_intent_id: paymentIntentId,
      p_status: "paid",
      p_paid_at: paidAt,
      p_currency: (session.currency ?? "brl").toUpperCase(),
      p_grant_access: true,
    });

    if (rpcError) {
      console.error("[stripe-webhook] sync_stripe_subscription failed:", rpcError);
      await notifyAdmin(
        supabase,
        "Stripe webhook falhou no sync_stripe_subscription",
        [
          `user_id: ${userId}`,
          `plan: ${plan.name} (${planSlug})`,
          `session_id: ${session.id}`,
          `payment_intent: ${paymentIntentId ?? "(null)"}`,
          ``,
          `Erro: ${rpcError.message ?? JSON.stringify(rpcError)}`,
        ].join("\n")
      );
      return NextResponse.json({ error: "sync_failed" }, { status: 500 });
    }

    await supabase.from("audit_logs").insert({
      user_id: userId,
      action: "stripe.paid",
      entity_type: "stripe_event",
      entity_id: session.id,
      metadata: {
        event_id: event.id,
        payment_intent: paymentIntentId,
        amount_total: session.amount_total,
        currency: session.currency,
      },
    });

    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name, locale")
      .eq("id", userId)
      .single();

    if (profile?.email) {
      await sendEmail({
        supabase,
        userId,
        toEmail: profile.email,
        locale: profile.locale,
        template: "payment_approved",
        params: {
          locale: "pt",
          fullName: profile.full_name,
          planName: plan.name,
          amountCents: session.amount_total,
          paidAt,
        },
      });

      const amountFormatted = session.amount_total
        ? `${(session.amount_total / 100).toFixed(2)} ${(session.currency ?? "BRL").toUpperCase()}`
        : "(not reported)";

      await notifyAdmin(
        supabase,
        `Nova venda confirmada (Stripe) — ${profile.full_name ?? profile.email}`,
        [
          `Aluno: ${profile.full_name ?? "(sem nome)"}`,
          `E-mail: ${profile.email}`,
          `Plano: ${plan.name}`,
          `Valor: ${amountFormatted}`,
          `Moeda: ${(session.currency ?? "brl").toUpperCase()}`,
          `Pago em: ${paidAt ?? "(not reported)"}`,
          ``,
          `session_id: ${session.id}`,
          `user_id: ${userId}`,
        ].join("\n"),
        { kind: "sale" }
      );
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[stripe-webhook] handler error:", error);
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }
}
