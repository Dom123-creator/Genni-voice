import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Vapi posts server messages here. Configure in Vapi → Assistant → Server URL.
// Add a custom header `x-vapi-secret: <VAPI_WEBHOOK_SECRET>` so we can verify.
//
// Event types we care about:
//   - status-update        : queued → ringing → in-progress → ended
//   - end-of-call-report   : final payload with transcript, summary, recording
// Other types (transcript, hang, function-call, ...) are accepted as no-ops.

export async function POST(req) {
  const expected = process.env.VAPI_WEBHOOK_SECRET;
  if (expected) {
    const got =
      req.headers.get("x-vapi-secret") ||
      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
      "";
    if (got !== expected) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const msg = body?.message ?? body ?? {};
  const type = msg.type ?? "unknown";
  const call = msg.call ?? {};
  const callId = call.id || msg.callId;

  if (!callId) {
    return NextResponse.json({ ok: true, ignored: "no call id", type });
  }

  const customer = call.customer ?? {};
  const startedAt = call.startedAt ?? msg.startedAt ?? null;
  const endedAt = call.endedAt ?? msg.endedAt ?? null;
  const duration =
    startedAt && endedAt
      ? Math.round((new Date(endedAt) - new Date(startedAt)) / 1000)
      : null;

  const patch = {
    id: callId,
    salon_name: customer.name ?? null,
    phone: customer.number ?? null,
    status: call.status ?? msg.status ?? null,
    started_at: startedAt,
    ended_at: endedAt,
    duration,
    raw: body,
    updated_at: new Date().toISOString(),
  };

  if (type === "end-of-call-report" || type === "report") {
    patch.ended_reason = call.endedReason ?? msg.endedReason ?? null;
    patch.transcript =
      msg.transcript ?? msg.artifact?.transcript ?? call.transcript ?? null;
    patch.summary =
      msg.summary ?? msg.analysis?.summary ?? call.summary ?? null;
    patch.recording_url =
      msg.recordingUrl ?? msg.artifact?.recordingUrl ?? call.recordingUrl ?? null;
    if (!patch.status) patch.status = "ended";
  }

  // Don't overwrite existing values with nulls on partial updates.
  const cleaned = Object.fromEntries(
    Object.entries(patch).filter(([, v]) => v !== null && v !== undefined)
  );
  cleaned.id = callId;

  const sb = supabaseAdmin();
  const { error } = await sb
    .from("calls")
    .upsert(cleaned, { onConflict: "id" });

  if (error) {
    console.error("[vapi-webhook] supabase upsert failed:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, type, callId });
}

export async function GET() {
  return NextResponse.json({ ok: true, service: "vapi-webhook" });
}
