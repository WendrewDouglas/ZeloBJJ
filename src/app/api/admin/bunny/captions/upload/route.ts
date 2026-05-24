import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { assertBunnyConfigured, uploadBunnyCaption } from "@/lib/bunny";

export const dynamic = "force-dynamic";

const MAX_BYTES = 512 * 1024;
const ALLOWED_EXT = /\.(srt|vtt)$/i;

export async function POST(req: Request) {
  try {
    assertBunnyConfigured();
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "config error" },
      { status: 500 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "invalid form data" }, { status: 400 });
  }

  const videoId = String(form.get("videoId") || "").trim();
  const srclang = String(form.get("srclang") || "").trim().toLowerCase();
  const label = String(form.get("label") || "").trim();
  const file = form.get("file");

  if (!videoId || !srclang || !label) {
    return NextResponse.json(
      { error: "videoId, srclang and label required" },
      { status: 400 }
    );
  }
  if (!/^[a-z]{2}(-[a-z]{2})?$/.test(srclang)) {
    return NextResponse.json(
      { error: "srclang must be a 2-letter code (e.g. pt, en, ko)" },
      { status: 400 }
    );
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }
  if (!ALLOWED_EXT.test(file.name)) {
    return NextResponse.json(
      { error: "caption file must be .srt or .vtt" },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `caption file too large (max ${MAX_BYTES} bytes)` },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());

  try {
    await uploadBunnyCaption(videoId, srclang, label, buf);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "bunny error" },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, srclang, label });
}
