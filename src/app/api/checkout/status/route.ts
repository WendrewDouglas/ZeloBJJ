import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseReferenceId } from "@/lib/pagbank";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const ref = searchParams.get("ref");
  const sessionId = searchParams.get("session_id");
  const transactionId = searchParams.get("transaction_id");

  if (!ref && !sessionId && !transactionId) {
    return NextResponse.json({ error: "missing_identifier" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const NO_CACHE = { "Cache-Control": "no-store, max-age=0" };

  if (sessionId) {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status")
      .eq("stripe_session_id", sessionId)
      .maybeSingle();

    if (error) {
      console.error("[checkout/status] erro por session_id:", error);
      return NextResponse.json({ error: "lookup_failed" }, { status: 500 });
    }
    return NextResponse.json({ status: data?.status ?? null }, { headers: NO_CACHE });
  }

  if (ref) {
    const parsed = parseReferenceId(ref);
    if (!parsed) {
      return NextResponse.json({ error: "invalid_ref" }, { status: 400 });
    }
    const { data, error } = await supabase
      .from("subscriptions")
      .select("status")
      .eq("pagbank_reference_id", ref)
      .maybeSingle();

    if (error) {
      console.error("[checkout/status] erro por ref:", error);
      return NextResponse.json({ error: "lookup_failed" }, { status: 500 });
    }
    return NextResponse.json({ status: data?.status ?? null }, { headers: NO_CACHE });
  }

  const { data, error } = await supabase
    .from("subscriptions")
    .select("status")
    .or(
      `pagbank_subscription_id.eq.${transactionId},pagbank_last_charge_id.eq.${transactionId}`
    )
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("[checkout/status] erro por transaction_id:", error);
    return NextResponse.json({ error: "lookup_failed" }, { status: 500 });
  }

  return NextResponse.json({ status: data?.status ?? null }, { headers: NO_CACHE });
}
