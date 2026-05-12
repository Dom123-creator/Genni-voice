import { createClient } from "@supabase/supabase-js";

// Service-role client. Server-only. Bypasses RLS so the webhook can upsert
// call rows regardless of which auth policies are in place.
export const supabaseAdmin = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
