// Seed the salons table with the 100-salon outreach list.
// Run with:  npm run seed
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from .env.local.

import { createClient } from "@supabase/supabase-js";

const SALONS = [
  // ── HOUSTON (12) ────────────────────────────────────────────────────────────
  { name: "Saint Rose Salon",          city: "Houston",       state: "TX", tier: 1, phone: "(346) 802-2183" },
  { name: "Craft Salon",               city: "Houston",       state: "TX", tier: 1, phone: "(713) 528-2929" },
  { name: "Marbella Salon",            city: "Houston",       state: "TX", tier: 1, phone: "(713) 523-6905" },
  { name: "Therapy Hair Studio",       city: "Houston",       state: "TX", tier: 1, phone: "(713) 355-4247" },
  { name: "Ceron Hair Studio",         city: "Houston",       state: "TX", tier: 1, phone: "(713) 892-8330" },
  { name: "Blondetourage Salon",       city: "Houston",       state: "TX", tier: 1, phone: "(346) 577-4916" },
  { name: "Studio A Salon",            city: "Houston",       state: "TX", tier: 2, phone: "(713) 859-1591" },
  { name: "Blo Blow Dry Bar Houston",  city: "Houston",       state: "TX", tier: 2, phone: "(713) 526-1369" },
  // ── NEW YORK (14) ──────────────────────────────────────────────────────────
  { name: "Rita Hazan Salon",          city: "New York",      state: "NY", tier: 1, phone: "(212) 586-4343" },
  { name: "Butterfly Studio Salon",    city: "New York",      state: "NY", tier: 1, phone: "(212) 253-2100" },
  { name: "Nunzio Saviano Salon",      city: "New York",      state: "NY", tier: 1, phone: "(212) 988-0880" },
  { name: "Spoke & Weal NYC",          city: "New York",      state: "NY", tier: 1, phone: "(646) 869-1052" },
  { name: "Rossano Ferretti NYC",      city: "New York",      state: "NY", tier: 1, phone: "(646) 774-1284" },
  { name: "Adel Atelier",              city: "New York",      state: "NY", tier: 1, phone: "(917) 257-9080" },
  { name: "Eva Scrivo Salon",          city: "New York",      state: "NY", tier: 1, phone: "(212) 677-7315" },
  { name: "Bumble & Bumble Salon",     city: "New York",      state: "NY", tier: 1, phone: "(212) 521-6500" },
  { name: "John Frieda Salon",         city: "New York",      state: "NY", tier: 1, phone: "(212) 879-1000" },
  { name: "Mizu Louis Licari",         city: "New York",      state: "NY", tier: 2, phone: "(212) 688-6498" },
  { name: "Warren Tricomi NYC",        city: "New York",      state: "NY", tier: 2, phone: "(212) 262-8899" },
  { name: "PM Jerome Lordet Salon",    city: "New York",      state: "NY", tier: 2, phone: "(212) 755-0035" },
  { name: "YGallery Salon",            city: "New York",      state: "NY", tier: 2, phone: "(212) 729-6420" },
  { name: "Cutler SoHo",               city: "New York",      state: "NY", tier: 2, phone: "(212) 308-3838" },
  // ── LOS ANGELES (12) ───────────────────────────────────────────────────────
  { name: "Nine Zero One",             city: "Los Angeles",   state: "CA", tier: 1, phone: "(310) 855-9099" },
  { name: "mare Salon",                city: "Los Angeles",   state: "CA", tier: 1, phone: "(424) 274-3479" },
  { name: "Andy Lecompte Salon",       city: "Los Angeles",   state: "CA", tier: 1, phone: "(310) 273-4100" },
  { name: "Spoke & Weal LA",           city: "Los Angeles",   state: "CA", tier: 1, phone: "(323) 591-0979" },
  { name: "Mèche Salon",               city: "Los Angeles",   state: "CA", tier: 1, phone: "(310) 278-8930" },
  { name: "Cristophe Beverly Hills",   city: "Los Angeles",   state: "CA", tier: 1, phone: "(310) 274-0851" },
  { name: "Benjamin Salon",            city: "Los Angeles",   state: "CA", tier: 2, phone: "(424) 249-3296" },
  { name: "Meche Color Studio",        city: "Los Angeles",   state: "CA", tier: 2, phone: "(310) 278-8930" },
  // ── CHICAGO (8) ────────────────────────────────────────────────────────────
  { name: "Maxine Salon",              city: "Chicago",       state: "IL", tier: 1, phone: "(312) 751-1511" },
  { name: "The Hair Loft Ltd",         city: "Chicago",       state: "IL", tier: 1, phone: "(312) 943-5435" },
  { name: "Spoke & Weal Chicago",      city: "Chicago",       state: "IL", tier: 1, phone: "(872) 817-7100" },
  { name: "Charles Ifergan Salon",     city: "Chicago",       state: "IL", tier: 1, phone: "(312) 642-4484" },
  // ── MIAMI (8) ──────────────────────────────────────────────────────────────
  { name: "Peter Alexander Salon",     city: "Miami",         state: "FL", tier: 1, phone: "(305) 234-2900" },
  { name: "Avant-Garde Salon & Spa",   city: "Miami",         state: "FL", tier: 1, phone: "(305) 442-8136" },
  { name: "Tomy Mishali Salon",        city: "Miami",         state: "FL", tier: 1, phone: "(954) 641-4247" },
  { name: "True Hair Miami",           city: "Miami",         state: "FL", tier: 1, phone: "(305) 921-4238" },
  { name: "Gleam Hair Studio",         city: "Miami",         state: "FL", tier: 2, phone: "(305) 667-7008" },
  { name: "Kairos Hair Salon",         city: "Miami",         state: "FL", tier: 2, phone: "(305) 877-5800" },
  { name: "Saints N Scissors",         city: "Miami",         state: "FL", tier: 2, phone: "(305) 981-2220" },
  { name: "Hair Healers Beauty Salon", city: "Miami",         state: "FL", tier: 2, phone: "(305) 643-2252" },
  // ── DALLAS (8) ─────────────────────────────────────────────────────────────
  { name: "Ceron Salon Dallas",        city: "Dallas",        state: "TX", tier: 1, phone: "(214) 219-3600" },
  { name: "Tangerine Salon Dallas",    city: "Dallas",        state: "TX", tier: 1, phone: "(972) 236-4725" },
  { name: "Glow Salon Dallas",         city: "Dallas",        state: "TX", tier: 1, phone: "(972) 325-6745" },
  { name: "Nativs Hair Studio",        city: "Dallas",        state: "TX", tier: 1, phone: "(972) 798-3270" },
  { name: "Wispy Fringes",             city: "Dallas",        state: "TX", tier: 2, phone: "(469) 675-3200" },
  { name: "Junko Hair Studio",         city: "Atlanta",       state: "GA", tier: 2, phone: "(404) 814-1827" },
  { name: "Aria Salon Alpharetta",     city: "Atlanta",       state: "GA", tier: 2, phone: "(770) 475-8111" },
  { name: "Atrium Salon Frisco",       city: "Dallas",        state: "TX", tier: 2, phone: "(972) 704-3771" },
  // ── ATLANTA (8) ────────────────────────────────────────────────────────────
  { name: "Salon Red Atlanta",         city: "Atlanta",       state: "GA", tier: 1, phone: "(404) 373-2868" },
  { name: "Just B. Hair Salon",        city: "Atlanta",       state: "GA", tier: 1, phone: "(470) 355-7951" },
  { name: "Bonne Vie Salon FL",        city: "Orlando",       state: "FL", tier: 1, phone: "(407) 875-2525" },
  { name: "Suite Caroline NYC",        city: "New York",      state: "NY", tier: 2, phone: "(212) 431-4400" },
  { name: "Aria Salon Alpharetta",     city: "Atlanta",       state: "GA", tier: 2, phone: "(770) 475-8111" },
  { name: "Atlas Salon DC",            city: "Washington",    state: "DC", tier: 2, phone: "(202) 803-2903" },
  { name: "Atrium Studio Frisco",      city: "Dallas",        state: "TX", tier: 2, phone: "(972) 704-3771" },
  { name: "Hairchitect SF",            city: "San Francisco", state: "CA", tier: 2, phone: "(415) 634-0998" },
  // ── AUSTIN (7) ─────────────────────────────────────────────────────────────
  { name: "The Collective ATX",        city: "Austin",        state: "TX", tier: 1, phone: "(512) 712-4999" },
  { name: "Spoke & Weal Austin",       city: "Austin",        state: "TX", tier: 1, phone: "(512) 364-6104" },
  { name: "Milk + Honey Spa",          city: "Austin",        state: "TX", tier: 1, phone: "(512) 236-1115" },
  { name: "Noor Beauty Cypress TX",    city: "Houston",       state: "TX", tier: 2, phone: "(713) 259-9950" },
  { name: "Revive Salon Austin",       city: "Austin",        state: "TX", tier: 2, phone: "(435) 724-4204" },
  { name: "Blo Blow Dry Bar Austin",   city: "Austin",        state: "TX", tier: 2, phone: "(512) 355-1256" },
  { name: "C&O Hair Co Nashville",     city: "Nashville",     state: "TN", tier: 2, phone: "(615) 208-9958" },
  // ── NASHVILLE (6) ──────────────────────────────────────────────────────────
  { name: "Spoke & Weal Nashville",    city: "Nashville",     state: "TN", tier: 1, phone: "(615) 982-1653" },
  { name: "Mirror Mirror Salon",       city: "Nashville",     state: "TN", tier: 1, phone: "(615) 851-9911" },
  { name: "Salon Fringe Nashville",    city: "Nashville",     state: "TN", tier: 1, phone: "(615) 582-2024" },
  { name: "C&O Hair Co",               city: "Nashville",     state: "TN", tier: 2, phone: "(615) 208-9958" },
  { name: "Charles W Thomas Salon",    city: "San Francisco", state: "CA", tier: 2, phone: "(415) 805-3403" },
  { name: "Robert Anthony Salon",      city: "San Francisco", state: "CA", tier: 2, phone: "(415) 480-4247" },
  // ── SAN FRANCISCO (6) ──────────────────────────────────────────────────────
  { name: "Spoke & Weal SF",           city: "San Francisco", state: "CA", tier: 1, phone: "(415) 800-7440" },
  { name: "Spoke & Weal Palo Alto",    city: "San Francisco", state: "CA", tier: 1, phone: "(650) 546-6974" },
  { name: "Robert Anthony Salon SF",   city: "San Francisco", state: "CA", tier: 1, phone: "(415) 480-4247" },
  { name: "Hairchitect Barber Lounge", city: "San Francisco", state: "CA", tier: 2, phone: "(415) 634-0998" },
  { name: "Charles W Thomas Salon",    city: "San Francisco", state: "CA", tier: 2, phone: "(415) 805-3403" },
  { name: "Tangerine Salon Dallas",    city: "Dallas",        state: "TX", tier: 2, phone: "(972) 236-4725" },
  // ── SEATTLE (5) ────────────────────────────────────────────────────────────
  { name: "VAIN Salon",                city: "Seattle",       state: "WA", tier: 1, phone: "(206) 441-3441" },
  { name: "Gene Juarez Salon",         city: "Seattle",       state: "WA", tier: 1, phone: "(206) 326-6000" },
  { name: "Atlas Salon DC",            city: "Washington",    state: "DC", tier: 2, phone: "(202) 803-2903" },
  { name: "Steven Cole Salon",         city: "Seattle",       state: "WA", tier: 2, phone: "(206) 783-8900" },
  { name: "Gossip Salon Denver",       city: "Denver",        state: "CO", tier: 2, phone: "(720) 379-8649" },
  // ── DENVER (4) ─────────────────────────────────────────────────────────────
  { name: "Andrew Rapp Hair Studio",   city: "Denver",        state: "CO", tier: 1, phone: "(781) 572-2425" },
  { name: "Bishops Cuts & Colors",     city: "Denver",        state: "CO", tier: 1, phone: "(303) 557-0232" },
  { name: "Gossip Salon",              city: "Denver",        state: "CO", tier: 2, phone: "(720) 379-8649" },
  { name: "Wispy Fringes Allen TX",    city: "Dallas",        state: "TX", tier: 2, phone: "(469) 675-3200" },
  // ── WASHINGTON DC (2) ──────────────────────────────────────────────────────
  { name: "Salon Roi DC",              city: "Washington",    state: "DC", tier: 1, phone: "(202) 234-2668" },
  { name: "Salon ILO",                 city: "Washington",    state: "DC", tier: 2, phone: "(202) 342-0350" },
];

const normalizePhone = (p) => {
  if (!p || p.toUpperCase() === "TBD") return null;
  const digits = p.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits[0] === "1") return `+${digits}`;
  return null;
};

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

const rows = SALONS.map(s => ({
  name: s.name,
  phone: normalizePhone(s.phone),
  city: s.city,
  state: s.state,
  tier: s.tier,
  status: "ready",
}));

console.log(`Wiping existing salons...`);
const { error: delErr } = await supabase.from("salons").delete().not("id", "is", null);
if (delErr) {
  console.error("Delete failed:", delErr.message);
  process.exit(1);
}

console.log(`Inserting ${rows.length} salons...`);
const { error: insErr, count } = await supabase.from("salons").insert(rows, { count: "exact" });
if (insErr) {
  console.error("Insert failed:", insErr.message);
  process.exit(1);
}

const withPhone = rows.filter(r => r.phone).length;
const tbd = rows.length - withPhone;
console.log(`✓ Seeded ${count ?? rows.length} salons (${withPhone} with phone, ${tbd} TBD).`);
