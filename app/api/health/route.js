import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const vapi = !!(
    process.env.VAPI_API_KEY &&
    process.env.VAPI_ASSISTANT_ID &&
    process.env.VAPI_PHONE_NUMBER_ID
  );
  const supabase = !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const webhook = !!process.env.VAPI_WEBHOOK_SECRET;
  return NextResponse.json({ vapi, supabase, webhook, ok: vapi && supabase });
}
