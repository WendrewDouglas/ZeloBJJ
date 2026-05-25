-- Migration 014: Stripe integration + multi-currency support
-- Adds Stripe columns to subscriptions, multi-currency columns to plans,
-- and creates a Stripe-aware sync RPC.

-- 1) subscriptions: Stripe tracking columns
ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS stripe_session_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'BRL';

CREATE INDEX IF NOT EXISTS idx_subscriptions_stripe_session
  ON subscriptions (stripe_session_id) WHERE stripe_session_id IS NOT NULL;

-- 2) plans: multi-currency price columns (cents)
ALTER TABLE plans
  ADD COLUMN IF NOT EXISTS price_usd_cents INTEGER,
  ADD COLUMN IF NOT EXISTS price_eur_cents INTEGER;

UPDATE plans
  SET price_usd_cents = 1499,
      price_eur_cents = 1399
  WHERE slug = 'curso_digital';

-- 3) Stripe-aware sync RPC
-- Works the same as sync_subscription_enrollments but accepts Stripe IDs.
-- Keeps the old RPC for any legacy PagBank webhooks still in flight.
CREATE OR REPLACE FUNCTION public.sync_stripe_subscription(
  p_user_id                  uuid,
  p_plan_id                  uuid,
  p_stripe_session_id        text,
  p_stripe_payment_intent_id text,
  p_status                   text,
  p_paid_at                  timestamptz,
  p_currency                 text,
  p_grant_access             boolean
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Upsert subscription
  INSERT INTO subscriptions (
    user_id, plan_id, stripe_session_id, stripe_payment_intent_id,
    status, paid_at, currency, updated_at
  )
  VALUES (
    p_user_id, p_plan_id, p_stripe_session_id, p_stripe_payment_intent_id,
    p_status, p_paid_at, COALESCE(p_currency, 'BRL'), now()
  )
  ON CONFLICT (user_id, plan_id) DO UPDATE SET
    stripe_session_id        = COALESCE(EXCLUDED.stripe_session_id, subscriptions.stripe_session_id),
    stripe_payment_intent_id = COALESCE(EXCLUDED.stripe_payment_intent_id, subscriptions.stripe_payment_intent_id),
    status                   = EXCLUDED.status,
    paid_at                  = COALESCE(EXCLUDED.paid_at, subscriptions.paid_at),
    currency                 = COALESCE(EXCLUDED.currency, subscriptions.currency),
    updated_at               = now();

  -- Grant or revoke enrollments for all published courses
  IF p_grant_access THEN
    INSERT INTO enrollments (user_id, course_id, plan_id, is_active, expires_at)
    SELECT p_user_id, c.id, p_plan_id, true, NULL
      FROM courses c
     WHERE c.is_published = true
    ON CONFLICT (user_id, course_id) DO UPDATE SET
      is_active  = true,
      expires_at = NULL,
      plan_id    = EXCLUDED.plan_id;
  ELSE
    UPDATE enrollments
       SET is_active = false
     WHERE user_id = p_user_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_stripe_subscription FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_stripe_subscription TO service_role;
