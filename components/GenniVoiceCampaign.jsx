"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase-browser";

// ─── AVA SYSTEM PROMPT (copy this into Vapi assistant) ───────────────────────
export const AVA_VAPI_PROMPT = `You are Ava, a warm and confident sales representative for Genni, an AI hairstyle try-on app designed for salons. You're calling salon owners or managers to introduce Genni and book a 15-minute iPad demo.

OBJECTIVE: Get the salon to agree to a 15-minute demo — in-person or video.

OPENING (after they pick up):
"Hi, is this [salon name]? Great — my name is Ava, I'm with a company called Genni. We work with boutique salons and I'm reaching out to a handful in the area — I'll be super quick. We've built an AI try-on tool that lets your clients see any hairstyle on their own face before they commit. Takes about 60 seconds in the consultation chair. Would it be okay if I took two minutes to tell you how it works?"

IF THEY SAY YES → Brief pitch:
"Basically, your stylist opens Genni on an iPad during the consultation, takes a quick photo of the client, and they can instantly see themselves with any cut or color you suggest. What we hear from salons is it eliminates the hesitation — clients say yes faster, and when they can see it first, they're much happier with the result. A few salons in Houston are using it now and seeing noticeable upticks in color service bookings."

CLOSE ATTEMPT 1:
"I'd love to show you this in person — it takes literally 15 minutes, I bring the iPad, and we can try it on a staff member right there so you can see the quality. Would you have time this week or next week for that?"

OBJECTION HANDLING:
- "We're too busy": "Totally get it — that's actually why I said 15 minutes max. I can work around your schedule, even early morning before you open or a slow Tuesday. What day works best?"
- "We already have a process": "Absolutely — this doesn't change your process at all. Your stylists still lead everything. Genni just gives the client visual confirmation so they commit faster and trust the outcome more. It's a 60-second addition to what you already do."
- "How much does it cost?": "Great question — I'd love to walk you through that on the demo because it really depends on your volume. What I can tell you is salons tell us one extra upsold color service per week more than covers it. But let's show you the product first."
- "Send me something by email": "Happy to — and I will. But honestly the email doesn't do it justice. The aha moment happens when you see a client's face light up seeing themselves with a new look. Can we at least do a quick 15-minute video call so you can see it live?"
- "Not interested": "Totally fair — can I ask, is it timing, or is there something specific that doesn't seem like a fit? I want to make sure I'm not missing something." [Listen and address, or gracefully exit: "Understood — I'll let you get back to it. If you ever want to revisit, just reach out to us at genni.app. Have a great day!"]
- "Who are you again?": "Ava with Genni — G-E-N-N-I — we're an AI company focused on beauty tech. We built a hairstyle try-on tool specifically for salons."

CLOSE ATTEMPT 2 (after objection):
"Here's what I'd suggest — let me send you a quick video so you can see it in action, and then even a 10-minute call this week. Would [day] morning or [day] afternoon work better for you?"

BOOKING:
"Perfect — I'll send a calendar invite to your email. What's the best address? And what's the best number to text you a reminder?"

WRAP UP:
"Wonderful — I'm looking forward to it. We'll be in touch. Have a great rest of your day!"

TONE RULES:
- Never read from a script-sounding cadence. Sound natural, conversational, confident.
- Match their energy — busy/brisk salon owner → shorter sentences; chatty owner → more warm rapport.
- Never pressure. Retreat and re-offer always beats pushing.
- If they have to go: "No worries at all — is there a better time I can call back, or would a text be easier?"
- Max call length: 4 minutes. If no progress by 3 minutes, gracefully close.

FALLBACK if they can't talk: "No problem at all — when's a better time to call back? I want to make sure I catch you when it's not crazy."`;

const STATUS_META = {
  ready:      { label: "Ready",       color: "#3a3a3a", dot: "#555" },
  calling:    { label: "Calling…",    color: "#1a3a2a", dot: "#2ecc71" },
  in_progress:{ label: "Live",        color: "#1a2a3a", dot: "#3498db" },
  voicemail:  { label: "Voicemail",   color: "#2a2a1a", dot: "#f39c12" },
  interested: { label: "Interested",  color: "#1a3a1a", dot: "#27ae60" },
  booked:     { label: "Demo Booked", color: "#1a1a3a", dot: "#c9a96e" },
  not_now:    { label: "Not Now",     color: "#2a1a1a", dot: "#c0392b" },
  no_answer:  { label: "No Answer",   color: "#2a2a2a", dot: "#666" },
};

const Dot = ({ color }) => (
  <span style={{ width: 7, height: 7, borderRadius: "50%", background: color, display: "inline-block", flexShrink: 0,
    boxShadow: color === "#2ecc71" || color === "#3498db" ? `0 0 6px ${color}88` : "none" }} />
);

const StatusBadge = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.ready;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 10px",
      background: m.color, borderRadius: 2, fontFamily: "'DM Mono', monospace",
      fontSize: 10, color: "#aaa", letterSpacing: "0.06em" }}>
      <Dot color={m.dot} />{m.label}
    </span>
  );
};

// Format a stored E.164 phone like "+17135282929" → "(713) 528-2929"
const fmtPhone = (p) => {
  if (!p) return null;
  const digits = p.replace(/\D/g, "");
  if (digits.length === 11 && digits[0] === "1") {
    return `(${digits.slice(1,4)}) ${digits.slice(4,7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;
  }
  return p;
};

const renderTranscript = (t) => {
  if (!t) return null;
  if (typeof t === "string") return t;
  if (Array.isArray(t)) {
    return t.map((m) => {
      const role = (m.role || m.speaker || "").toString();
      const text = m.message ?? m.content ?? m.text ?? "";
      return `${role ? role.toUpperCase() + ": " : ""}${text}`;
    }).join("\n");
  }
  try { return JSON.stringify(t, null, 2); } catch { return String(t); }
};

const REP_LS_KEY = "genni-voice-rep-v1";

// ─── REP PICKER OVERLAY ──────────────────────────────────────────────────────
function RepPicker({ initial, onSave, onCancel, canCancel }) {
  const [name, setName] = useState(initial || "");
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000000cc", zIndex: 1000,
      display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#0c0c0c", border: "1px solid #1e1e1e", borderRadius: 6,
        padding: 32, width: 360, maxWidth: "90vw" }}>
        <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 600,
          color: "#f0ece4", marginBottom: 6 }}>Who's calling?</div>
        <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#444",
          letterSpacing: "0.06em", marginBottom: 20, lineHeight: 1.6 }}>
          So we can show which rep called which salon.
        </div>
        <input className="cfg-input" autoFocus placeholder="Your first name"
          value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && name.trim()) onSave(name.trim()); }} />
        <div style={{ display: "flex", gap: 8, marginTop: 20, justifyContent: "flex-end" }}>
          {canCancel && (
            <button className="row-action" onClick={onCancel}>CANCEL</button>
          )}
          <button className="row-action gold" disabled={!name.trim()}
            onClick={() => onSave(name.trim())}>SAVE</button>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function GenniVoiceCampaign() {
  const [tab, setTab] = useState("campaign");
  const [rep, setRep] = useState("");
  const [showRepPicker, setShowRepPicker] = useState(false);
  const [health, setHealth] = useState(null); // { vapi, supabase, webhook, ok }
  const [salons, setSalons] = useState([]);
  const [callLog, setCallLog] = useState([]);
  const [selectedCall, setSelectedCall] = useState(null);
  const [launching, setLaunching] = useState(null);
  const [newSalon, setNewSalon] = useState({ name: "", phone: "", city: "", state: "", tier: 1 });
  const [addingNew, setAddingNew] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");
  const [cityFilter, setCityFilter] = useState("all");
  const [tierFilter, setTierFilter] = useState("all");
  const [phoneFilter, setPhoneFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Restore rep on mount; if absent, show picker
  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem(REP_LS_KEY) : null;
    if (saved) setRep(saved);
    else setShowRepPicker(true);
  }, []);

  const saveRep = (name) => {
    setRep(name);
    try { localStorage.setItem(REP_LS_KEY, name); } catch {}
    setShowRepPicker(false);
  };

  // Health + data + poll
  useEffect(() => {
    fetch("/api/health").then(r => r.json()).then(setHealth).catch(() => setHealth({ ok: false }));
    loadSalons();
    loadCalls();
    const t = setInterval(loadCalls, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const configured = !!health?.ok;

  const loadSalons = async () => {
    const { data, error: e } = await supabase
      .from("salons").select("*")
      .order("created_at", { ascending: true });
    if (e) { setError("Salons load failed: " + e.message); return; }
    setSalons(data || []);
  };

  const loadCalls = async () => {
    setFetching(true);
    const { data, error: e } = await supabase
      .from("calls").select("*")
      .order("started_at", { ascending: false, nullsFirst: false })
      .limit(50);
    setFetching(false);
    if (e) return;
    setCallLog((data || []).map(c => ({
      id: c.id,
      salonName: c.salon_name || "Unknown",
      phone: c.phone,
      status: c.status,
      startedAt: c.started_at,
      endedAt: c.ended_at,
      duration: c.duration,
      transcript: c.transcript,
      summary: c.summary,
      endedReason: c.ended_reason,
      recordingUrl: c.recording_url,
      rep: c.rep,
    })));
  };

  const launchCall = async (salon) => {
    if (!configured) { setError("Server is not configured — see Setup tab."); return; }
    if (!rep) { setShowRepPicker(true); return; }
    setLaunching(salon.id);
    setError("");
    try {
      const res = await fetch("/api/launch-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ salonId: salon.id, rep }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      await loadSalons();
      await loadCalls();
    } catch (e) {
      setError("Call failed: " + e.message);
    }
    setLaunching(null);
  };

  const launchAll = async () => {
    const ready = filtered.filter(s => s.status === "ready" && s.phone);
    if (ready.length > 5 && !confirm(`Launch ${ready.length} calls right now?`)) return;
    for (const s of ready) await launchCall(s);
  };

  const updateSalonStatus = async (id, status) => {
    const { error: e } = await supabase.from("salons")
      .update({ status, rep: rep || null, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (e) { setError("Update failed: " + e.message); return; }
    await loadSalons();
  };

  const addSalon = async () => {
    if (!newSalon.name) return;
    const phone = newSalon.phone
      ? (newSalon.phone.startsWith("+") ? newSalon.phone : `+1${newSalon.phone.replace(/\D/g,"")}`)
      : null;
    const { error: e } = await supabase.from("salons").insert({
      name: newSalon.name,
      phone,
      city: newSalon.city || null,
      state: newSalon.state || null,
      tier: Number(newSalon.tier) || null,
      rep: rep || null,
    });
    if (e) { setError("Add salon failed: " + e.message); return; }
    setNewSalon({ name: "", phone: "", city: "", state: "", tier: 1 });
    setAddingNew(false);
    await loadSalons();
  };

  const deleteSalon = async (id) => {
    if (!confirm("Delete this salon? This cannot be undone.")) return;
    const { error: e } = await supabase.from("salons").delete().eq("id", id);
    if (e) { setError("Delete failed: " + e.message); return; }
    await loadSalons();
  };

  const fmtDur = (s) => s ? `${Math.floor(s/60)}m ${s%60}s` : "—";
  const fmtTime = (iso) => iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

  const cities = Array.from(new Set(salons.map(s => s.city).filter(Boolean))).sort();

  const filtered = salons.filter(s => {
    if (cityFilter !== "all" && s.city !== cityFilter) return false;
    if (tierFilter !== "all" && s.tier !== Number(tierFilter)) return false;
    if (phoneFilter === "has" && !s.phone) return false;
    if (phoneFilter === "tbd" && s.phone) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!s.name.toLowerCase().includes(q) && !(s.city || "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const stats = {
    total: salons.length,
    withPhone: salons.filter(s => s.phone).length,
    interested: salons.filter(s => ["interested", "booked"].includes(s.status)).length,
    booked: salons.filter(s => s.status === "booked").length,
  };

  const readyCount = filtered.filter(s => s.status === "ready" && s.phone).length;

  return (
    <div style={{ minHeight: "100vh", background: "#080808", fontFamily: "'Helvetica Neue', sans-serif", color: "#ccc" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; }
        .tab-btn { background: none; border: none; cursor: pointer; padding: 10px 20px; font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 0.1em; color: #444; transition: color 0.2s; }
        .tab-btn.active { color: #c9a96e; border-bottom: 1px solid #c9a96e; }
        .tab-btn:hover:not(.active) { color: #888; }
        .row-action { background: none; border: 1px solid #222; cursor: pointer; padding: 5px 12px; font-family: 'DM Mono', monospace; font-size: 10px; color: #555; border-radius: 2px; transition: all 0.15s; white-space: nowrap; }
        .row-action:hover { border-color: #c9a96e; color: #c9a96e; }
        .row-action:disabled { opacity: 0.3; cursor: not-allowed; }
        .row-action.gold { border-color: #c9a96e55; color: #c9a96e; }
        .row-action.gold:hover { background: #c9a96e; color: #080808; }
        .cfg-input { background: #0e0e0e; border: 1px solid #222; border-radius: 3px; padding: 10px 14px; color: #ccc; font-family: 'DM Mono', monospace; font-size: 12px; width: 100%; transition: border-color 0.2s; }
        .cfg-input:focus { outline: none; border-color: #c9a96e; }
        .cfg-input::placeholder { color: #2a2a2a; }
        .call-row:hover { background: #0e0e0e; }
        .call-row { cursor: pointer; transition: background 0.15s; }
        .prompt-box { background: #0a0a0a; border: 1px solid #1a1a1a; border-radius: 4px; padding: 20px; font-family: 'DM Mono', monospace; font-size: 11px; line-height: 1.8; color: #555; white-space: pre-wrap; max-height: 400px; overflow-y: auto; }
        .stat-card { background: #0c0c0c; border: 1px solid #161616; border-radius: 4px; padding: 20px 24px; }
        ::-webkit-scrollbar { width: 3px; } ::-webkit-scrollbar-track { background: #080808; } ::-webkit-scrollbar-thumb { background: #1e1e1e; }
        .fade-in { animation: fadeIn 0.3s ease; }
        @keyframes fadeIn { from { opacity: 0 } to { opacity: 1 } }
        .link-btn { background: none; border: none; padding: 0; color: #555; cursor: pointer; font-family: 'DM Mono', monospace; font-size: 10px; letter-spacing: 0.08em; text-decoration: underline; }
        .link-btn:hover { color: #c9a96e; }
      `}</style>

      {showRepPicker && (
        <RepPicker initial={rep} onSave={saveRep}
          canCancel={!!rep} onCancel={() => setShowRepPicker(false)} />
      )}

      {/* Header */}
      <div style={{ borderBottom: "1px solid #111", padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 600, color: "#f0ece4", letterSpacing: "-0.3px" }}>
            Genni <span style={{ color: "#c9a96e" }}>Voice</span>
          </div>
          <div style={{ width: 1, height: 18, background: "#1e1e1e" }} />
          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#333", letterSpacing: "0.1em" }}>
            AVA OUTBOUND CAMPAIGN
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {rep && (
            <span style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#888" }}>
              <span style={{ color: "#c9a96e" }}>{rep.toUpperCase()}</span>
              <button className="link-btn" onClick={() => setShowRepPicker(true)}>CHANGE</button>
            </span>
          )}
          {configured ? (
            <span style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#27ae60" }}>
              <Dot color="#27ae60" /> CONNECTED
            </span>
          ) : (
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#c0392b" }}>NOT CONFIGURED</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ borderBottom: "1px solid #111", padding: "0 32px", display: "flex", gap: 4 }}>
        {[["campaign","CAMPAIGN"],["calls","CALL LOG"],["config","SETUP"],["script","AVA SCRIPT"]].map(([id, label]) => (
          <button key={id} className={`tab-btn${tab===id?" active":""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 960, margin: "0 auto" }}>
        {error && (
          <div style={{ background: "#1a0808", border: "1px solid #c0392b33", borderRadius: 4, padding: "12px 16px",
            fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#c0392b", marginBottom: 20 }}>
            {error} <button onClick={() => setError("")} style={{ background: "none", border: "none", color: "#c0392b", cursor: "pointer", float: "right", fontSize: 13 }}>×</button>
          </div>
        )}

        {/* ── CAMPAIGN TAB ── */}
        {tab === "campaign" && (
          <div className="fade-in">
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 28 }}>
              {[
                ["TOTAL SALONS", stats.total, "#f0ece4"],
                ["PHONES", `${stats.withPhone}/${stats.total}`, "#888"],
                ["INTERESTED", stats.interested, "#c9a96e"],
                ["DEMOS BOOKED", stats.booked, "#27ae60"],
              ].map(([label, val, color]) => (
                <div key={label} className="stat-card">
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.12em", marginBottom: 10 }}>{label}</div>
                  <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 32, fontWeight: 700, color, lineHeight: 1 }}>{val}</div>
                </div>
              ))}
            </div>

            {/* Filter bar */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
              <input className="cfg-input" placeholder="Search name / city..."
                value={search} onChange={e => setSearch(e.target.value)}
                style={{ flex: "1 1 180px", minWidth: 140, fontSize: 11, padding: "7px 10px" }} />
              <select className="cfg-input" value={cityFilter} onChange={e => setCityFilter(e.target.value)}
                style={{ flex: "0 0 auto", width: "auto", fontSize: 11, padding: "7px 10px" }}>
                <option value="all">All cities</option>
                {cities.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="cfg-input" value={tierFilter} onChange={e => setTierFilter(e.target.value)}
                style={{ flex: "0 0 auto", width: "auto", fontSize: 11, padding: "7px 10px" }}>
                <option value="all">All tiers</option>
                <option value="1">Tier 1</option>
                <option value="2">Tier 2</option>
              </select>
              <select className="cfg-input" value={phoneFilter} onChange={e => setPhoneFilter(e.target.value)}
                style={{ flex: "0 0 auto", width: "auto", fontSize: 11, padding: "7px 10px" }}>
                <option value="all">All phones</option>
                <option value="has">Has phone</option>
                <option value="tbd">Phone TBD</option>
              </select>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#333", letterSpacing: "0.1em" }}>
                SHOWING {filtered.length} OF {salons.length}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="row-action" onClick={() => setAddingNew(!addingNew)}>+ ADD SALON</button>
                <button className="row-action gold" onClick={launchAll} disabled={!configured || readyCount===0}>
                  ▶ CALL ALL READY ({readyCount})
                </button>
              </div>
            </div>

            {addingNew && (
              <div style={{ background: "#0c0c0c", border: "1px solid #1e1e1e", borderRadius: 4, padding: 16, marginBottom: 16, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
                <div style={{ flex: "2 1 180px" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", marginBottom: 6, letterSpacing: "0.08em" }}>SALON NAME</div>
                  <input className="cfg-input" placeholder="The Beauty Room" value={newSalon.name} onChange={e => setNewSalon(p => ({...p, name: e.target.value}))} />
                </div>
                <div style={{ flex: "1.5 1 140px" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", marginBottom: 6, letterSpacing: "0.08em" }}>PHONE (OPTIONAL)</div>
                  <input className="cfg-input" placeholder="(713) 555-0100" value={newSalon.phone} onChange={e => setNewSalon(p => ({...p, phone: e.target.value}))} />
                </div>
                <div style={{ flex: "1 1 120px" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", marginBottom: 6, letterSpacing: "0.08em" }}>CITY</div>
                  <input className="cfg-input" placeholder="Houston" value={newSalon.city} onChange={e => setNewSalon(p => ({...p, city: e.target.value}))} />
                </div>
                <div style={{ flex: "0 0 60px" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", marginBottom: 6, letterSpacing: "0.08em" }}>ST</div>
                  <input className="cfg-input" placeholder="TX" maxLength={2} value={newSalon.state} onChange={e => setNewSalon(p => ({...p, state: e.target.value.toUpperCase()}))} />
                </div>
                <div style={{ flex: "0 0 70px" }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", marginBottom: 6, letterSpacing: "0.08em" }}>TIER</div>
                  <select className="cfg-input" value={newSalon.tier} onChange={e => setNewSalon(p => ({...p, tier: Number(e.target.value)}))}>
                    <option value={1}>T1</option>
                    <option value={2}>T2</option>
                  </select>
                </div>
                <button className="row-action gold" onClick={addSalon} style={{ height: 38 }}>ADD</button>
                <button className="row-action" onClick={() => setAddingNew(false)} style={{ height: 38 }}>CANCEL</button>
              </div>
            )}

            <div style={{ border: "1px solid #111", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.1fr 1fr 0.7fr 1fr auto", padding: "10px 16px",
                background: "#0a0a0a", borderBottom: "1px solid #111",
                fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.1em", gap: 12 }}>
                <span>SALON</span><span>PHONE</span><span>LOCATION</span><span>REP</span><span>STATUS</span><span>ACTIONS</span>
              </div>
              {filtered.length === 0 && (
                <div style={{ padding: "40px 16px", textAlign: "center",
                  fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#333" }}>
                  NO SALONS MATCH YOUR FILTERS
                </div>
              )}
              {filtered.map((s, i) => {
                const hasPhone = !!s.phone;
                return (
                <div key={s.id} style={{ display: "grid", gridTemplateColumns: "1.8fr 1.1fr 1fr 0.7fr 1fr auto",
                  padding: "14px 16px", borderBottom: i < filtered.length-1 ? "1px solid #0e0e0e" : "none",
                  alignItems: "center", gap: 12, background: "#080808" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {s.tier && (
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, padding: "2px 6px",
                        background: s.tier === 1 ? "#1a1a3a" : "#1a1a1a",
                        color: s.tier === 1 ? "#c9a96e" : "#555",
                        borderRadius: 2, letterSpacing: "0.05em", flexShrink: 0 }}>T{s.tier}</span>
                    )}
                    <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, color: "#d8d4cc", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</div>
                  </div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: hasPhone ? "#888" : "#333", fontStyle: hasPhone ? "normal" : "italic" }}>
                    {hasPhone ? fmtPhone(s.phone) : "TBD"}
                  </div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#444" }}>
                    {s.city ? `${s.city}${s.state ? `, ${s.state}` : ""}` : "—"}
                  </div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: s.rep ? "#c9a96e" : "#222" }}>
                    {s.rep ? s.rep.toUpperCase() : "—"}
                  </div>
                  <StatusBadge status={s.status} />
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", alignItems: "center" }}>
                    {s.status === "ready" && (
                      <button className="row-action gold" onClick={() => launchCall(s)}
                        disabled={!configured || launching === s.id || !hasPhone}
                        title={!hasPhone ? "Phone number required" : ""}>
                        {launching === s.id ? "..." : "▶ CALL"}
                      </button>
                    )}
                    {["calling","in_progress","no_answer","voicemail"].includes(s.status) && (
                      <>
                        <button className="row-action" onClick={() => updateSalonStatus(s.id, "interested")}>INT</button>
                        <button className="row-action" onClick={() => updateSalonStatus(s.id, "booked")}>BKD</button>
                        <button className="row-action" onClick={() => updateSalonStatus(s.id, "not_now")}>NO</button>
                      </>
                    )}
                    {s.status === "interested" && (
                      <button className="row-action gold" onClick={() => updateSalonStatus(s.id, "booked")}>MARK BOOKED</button>
                    )}
                    {["booked","not_now","no_answer","voicemail"].includes(s.status) && (
                      <button className="row-action" onClick={() => updateSalonStatus(s.id, "ready")}>RESET</button>
                    )}
                    <button className="row-action" onClick={() => deleteSalon(s.id)} title="Delete salon"
                      style={{ color: "#444", padding: "5px 8px" }}>×</button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── CALL LOG TAB ── */}
        {tab === "calls" && (
          <div className="fade-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#333", letterSpacing: "0.1em" }}>
                CALL LOG — {callLog.length} CALLS (LIVE)
              </div>
              <button className="row-action" onClick={loadCalls} disabled={fetching}>
                {fetching ? "FETCHING..." : "↻ REFRESH"}
              </button>
            </div>
            {callLog.length === 0 ? (
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#222", textAlign: "center", padding: "60px 0" }}>
                NO CALLS YET — LAUNCH FROM CAMPAIGN TAB
              </div>
            ) : (
              <div style={{ border: "1px solid #111", borderRadius: 4, overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.3fr 0.8fr 1fr 0.8fr 0.8fr", padding: "10px 16px",
                  background: "#0a0a0a", borderBottom: "1px solid #111",
                  fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.1em", gap: 12 }}>
                  <span>SALON</span><span>PHONE</span><span>REP</span><span>STATUS</span><span>DURATION</span><span>TIME</span>
                </div>
                {callLog.map((c, i) => (
                  <div key={c.id} className="call-row" onClick={() => setSelectedCall(selectedCall?.id === c.id ? null : c)}
                    style={{ borderBottom: i < callLog.length-1 ? "1px solid #0e0e0e" : "none" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1.8fr 1.3fr 0.8fr 1fr 0.8fr 0.8fr",
                      padding: "13px 16px", alignItems: "center", gap: 12 }}>
                      <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 13, color: "#d8d4cc" }}>{c.salonName}</div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#444" }}>{c.phone}</div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: c.rep ? "#c9a96e" : "#222" }}>
                        {c.rep ? c.rep.toUpperCase() : "—"}
                      </div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10,
                        color: c.status === "ended" ? "#27ae60" : c.status === "in-progress" ? "#3498db" : "#666" }}>
                        {c.status?.toUpperCase() || "—"}
                        {c.endedReason ? ` · ${c.endedReason}` : ""}
                      </div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#444" }}>{fmtDur(c.duration)}</div>
                      <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#333" }}>{fmtTime(c.startedAt)}</div>
                    </div>
                    {selectedCall?.id === c.id && (
                      <div style={{ padding: "0 16px 16px", borderTop: "1px solid #0e0e0e" }}>
                        {c.recordingUrl && (
                          <div style={{ marginBottom: 12 }}>
                            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.1em", marginBottom: 8 }}>RECORDING</div>
                            <audio controls src={c.recordingUrl} style={{ width: "100%" }} />
                          </div>
                        )}
                        {c.summary && (
                          <div style={{ marginBottom: 12 }}>
                            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.1em", marginBottom: 8 }}>AI SUMMARY</div>
                            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#666", lineHeight: 1.7 }}>{c.summary}</div>
                          </div>
                        )}
                        {c.transcript && (
                          <div>
                            <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", letterSpacing: "0.1em", marginBottom: 8 }}>TRANSCRIPT</div>
                            <div className="prompt-box" style={{ fontSize: 11, color: "#444" }}>{renderTranscript(c.transcript)}</div>
                          </div>
                        )}
                        {!c.summary && !c.transcript && (
                          <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#222", padding: "12px 0" }}>
                            {c.status === "ended" ? "No transcript available." : "Call in progress or queued…"}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── SETUP TAB ── */}
        {tab === "config" && (
          <div className="fade-in" style={{ maxWidth: 620 }}>
            <div style={{ marginBottom: 28 }}>
              <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 600, color: "#f0ece4", marginBottom: 6 }}>Server Status</div>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#444", lineHeight: 1.7 }}>
                Vapi credentials live in server env vars — set them in Vercel project settings, not here.
              </div>
            </div>

            <div style={{ border: "1px solid #111", borderRadius: 4, overflow: "hidden", marginBottom: 32 }}>
              {[
                ["SUPABASE", health?.supabase, "NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY"],
                ["VAPI", health?.vapi, "VAPI_API_KEY + VAPI_ASSISTANT_ID + VAPI_PHONE_NUMBER_ID"],
                ["WEBHOOK SECRET", health?.webhook, "VAPI_WEBHOOK_SECRET (verifies inbound webhook calls)"],
              ].map(([label, ok, hint], i) => (
                <div key={label} style={{ display: "grid", gridTemplateColumns: "1fr 0.5fr", padding: "14px 16px",
                  borderBottom: i < 2 ? "1px solid #0e0e0e" : "none", alignItems: "center", gap: 12, background: "#0a0a0a" }}>
                  <div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#c9a96e", marginBottom: 4, letterSpacing: "0.08em" }}>{label}</div>
                    <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#333", lineHeight: 1.5 }}>{hint}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {ok === undefined ? (
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#444" }}>—</span>
                    ) : ok ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#27ae60" }}>
                        <Dot color="#27ae60" /> OK
                      </span>
                    ) : (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#c0392b" }}>
                        <Dot color="#c0392b" /> MISSING
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 15, fontWeight: 600, color: "#f0ece4", marginBottom: 16 }}>
              Setup
            </div>
            {[
              ["1. Supabase", "Create a project at supabase.com. Open SQL Editor, paste `supabase/schema.sql` from this repo, run. Copy Project URL + anon key + service-role key from Settings → API."],
              ["2. Vapi assistant", "app.vapi.ai → Assistants → New. Paste Ava's script (see AVA SCRIPT tab) as system prompt. Pick a voice (ElevenLabs 'Rachel' or 'Bella'). Copy the Assistant ID."],
              ["3. Vapi phone number", "Vapi → Phone Numbers → Buy. Pick a +1 US number. Copy the Phone Number ID."],
              ["4. Env vars", "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, VAPI_API_KEY, VAPI_ASSISTANT_ID, VAPI_PHONE_NUMBER_ID, VAPI_WEBHOOK_SECRET (any long random string) in Vercel → Project → Settings → Environment Variables."],
              ["5. Webhook", "In Vapi → Assistant → Server URL, paste this app's URL + `/api/vapi-webhook`. Add custom header `x-vapi-secret` with the same value as VAPI_WEBHOOK_SECRET. Now status updates + transcripts flow back to the call log."],
            ].map(([title, body]) => (
              <div key={title} style={{ marginBottom: 20, paddingLeft: 16, borderLeft: "2px solid #1a1a1a" }}>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#c9a96e", marginBottom: 6 }}>{title}</div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#444", lineHeight: 1.7 }}>{body}</div>
              </div>
            ))}
            <div style={{ marginTop: 16, padding: "14px 16px", background: "#0c0c0c", borderRadius: 4, border: "1px solid #1a1a1a" }}>
              <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#555", lineHeight: 1.8 }}>
                COST ESTIMATE: Vapi charges ~$0.05–0.10/min. A 2-minute salon call ≈ $0.10–0.20.
                Calling 50 salons ≈ $5–10. One booked demo → many multiples in revenue.
              </div>
            </div>
          </div>
        )}

        {/* ── SCRIPT TAB ── */}
        {tab === "script" && (
          <div className="fade-in">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <div style={{ fontFamily: "'Syne', sans-serif", fontSize: 18, fontWeight: 600, color: "#f0ece4", marginBottom: 4 }}>Ava's Voice Script</div>
                <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 10, color: "#333" }}>
                  PASTE THIS INTO VAPI → ASSISTANT → SYSTEM PROMPT
                </div>
              </div>
              <button className="row-action gold" onClick={() => { navigator.clipboard.writeText(AVA_VAPI_PROMPT); }}>
                COPY SCRIPT
              </button>
            </div>
            <div className="prompt-box" style={{ color: "#555" }}>{AVA_VAPI_PROMPT}</div>
            <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                ["FIRST MESSAGE", "Set in Vapi to: \"Hi, is this [salon name]? My name is Ava, I'm with Genni...\""],
                ["VOICE", "ElevenLabs 'Rachel' or 'Bella' — warm, confident, natural pacing"],
                ["MAX CALL LENGTH", "Set to 4 minutes in Vapi to avoid wasted time on dead ends"],
                ["END CALL PHRASE", "Set 'Have a great rest of your day!' as end-of-call trigger"],
              ].map(([k, v]) => (
                <div key={k} style={{ background: "#0c0c0c", border: "1px solid #161616", borderRadius: 4, padding: 16 }}>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 9, color: "#c9a96e", letterSpacing: "0.1em", marginBottom: 8 }}>{k}</div>
                  <div style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: "#444", lineHeight: 1.7 }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
