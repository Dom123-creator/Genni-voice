"use client";
import { createClient } from "@supabase/supabase-js";

// Placeholders keep the module from throwing at load time when env vars are
// unset (e.g. fresh checkout without .env.local). Queries will fail at the
// network layer and the Setup tab surfaces what's missing via /api/health.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

export const supabase = createClient(url, key);
