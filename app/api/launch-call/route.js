import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Browser → POST { salonId, rep }
// Server reads Vapi creds from env, places the call, seeds salon+call rows.

export async function POST(req) {
  const apiKey = process.env.VAPI_API_KEY;
  const assistantId = process.env.VAPI_ASSISTANT_ID;
  const phoneNumberId = process.env.VAPI_PHONE_NUMBER_ID;
  if (!apiKey || !assistantId || !phoneNumberId) {
    return NextResponse.json(
      { error: "Vapi env vars missing on server" },
      { status: 500 }
    );
  }

  let body;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }

  const { salonId, rep } = body || {};
  if (!salonId) {
    return NextResponse.json({ error: "salonId required" }, { status: 400 });
  }

  const sb = supabaseAdmin();
  const { data: salon, error: salonErr } = await sb
    .from("salons").select("*").eq("id", salonId).single();
  if (salonErr || !salon) {
    return NextResponse.json({ error: "Salon not found" }, { status: 404 });
  }

  const vapiRes = await fetch("https://api.vapi.ai/call", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      assistantId,
      phoneNumberId,
      customer: { number: salon.phone, name: salon.name },
    }),
  });
  if (!vapiRes.ok) {
    const text = await vapiRes.text();
    return NextResponse.json(
      { error: `Vapi ${vapiRes.status}: ${text}` },
      { status: 502 }
    );
  }
  const result = await vapiRes.json();

  const nowIso = new Date().toISOString();
  await sb.from("salons").update({
    status: "calling",
    vapi_call_id: result.id,
    rep: rep || null,
    updated_at: nowIso,
  }).eq("id", salonId);

  await sb.from("calls").upsert({
    id: result.id,
    salon_id: salonId,
    salon_name: salon.name,
    phone: salon.phone,
    status: "queued",
    started_at: nowIso,
    rep: rep || null,
  }, { onConflict: "id" });

  return NextResponse.json({ ok: true, callId: result.id });
}
