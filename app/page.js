"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

// ---- Supabase client (publishable key is safe in frontend; RLS protects data) ----
const SUPABASE_URL = "https://ufaafnplnzehdgigghyf.supabase.co";
const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVmYWFmbnBsbnplaGRnaWdnaHlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5NDMyNjcsImV4cCI6MjA5NjUxOTI2N30.xe4fUV88759V_tWE6Ad_r5NkCbX5JM6V8YWMWDzznns";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const CLINIC = { name: "Bright Smile Dental", id: "bright_smile_demo" };
const AVG_NEW_PATIENT_VALUE = 850;

// ---- design tokens ----
const C = {
  bg: "#FAFBFC",
  ink: "#0F2A43",
  green: "#1E7A6F",
  border: "#E8EDF1",
  muted: "#5B6B7A",
  card: "#FFFFFF",
};

const OUTCOME_LABELS = {
  booked: "Appointment booked",
  rescheduled: "Rescheduled",
  cancelled: "Cancelled",
  faq_only: "Question answered",
  emergency_routed: "Emergency routed",
  callback_requested: "Callback requested",
  no_action: "No action",
};

function maskPhone(p) {
  if (!p) return "—";
  const digits = p.replace(/\D/g, "");
  const last4 = digits.slice(-4);
  return `(•••) •••-${last4}`;
}

function useCountUp(target, duration = 1100) {
  const [val, setVal] = useState(0);
  const ref = useRef();
  useEffect(() => {
    if (target === 0) {
      setVal(0);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(eased * target));
      if (t < 1) ref.current = requestAnimationFrame(tick);
    };
    ref.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(ref.current);
  }, [target, duration]);
  return val;
}

// ---------- Login ----------
function Login({ onAuthed }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setErr("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setBusy(false);
    if (error) setErr(error.message);
    else onAuthed();
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: C.bg,
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        padding: 24,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          padding: 36,
          boxShadow: "0 1px 3px rgba(15,42,67,0.04)",
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: C.green,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 20,
          }}
        >
          <span style={{ color: "#fff", fontSize: 20, fontWeight: 700 }}>
            ◗
          </span>
        </div>
        <h1
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            color: C.ink,
            fontSize: 24,
            margin: "0 0 4px",
            fontWeight: 600,
          }}
        >
          {CLINIC.name}
        </h1>
        <p style={{ color: C.muted, fontSize: 14, margin: "0 0 24px" }}>
          Reception dashboard
        </p>
        <label
          style={{ display: "block", fontSize: 13, color: C.muted, marginBottom: 6 }}
        >
          Email
        </label>
        <input
          id="login-email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          style={inputStyle}
          placeholder="you@clinic.com"
          onKeyDown={(e) => e.key === "Enter" && signIn()}
        />
        <label
          style={{
            display: "block",
            fontSize: 13,
            color: C.muted,
            margin: "16px 0 6px",
          }}
        >
          Password
        </label>
        <input
          id="login-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          style={inputStyle}
          placeholder="••••••••"
          onKeyDown={(e) => e.key === "Enter" && signIn()}
        />
        {err && (
          <p style={{ color: "#C0392B", fontSize: 13, margin: "14px 0 0" }}>
            {err}
          </p>
        )}
        <button
          id="login-submit"
          onClick={signIn}
          disabled={busy}
          style={{ ...btnStyle, marginTop: 22, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 13px",
  borderRadius: 9,
  border: `1px solid #E8EDF1`,
  fontSize: 15,
  color: "#0F2A43",
  outline: "none",
  background: "#FCFDFE",
};
const btnStyle = {
  width: "100%",
  padding: "12px",
  borderRadius: 9,
  border: "none",
  background: "#0F2A43",
  color: "#fff",
  fontSize: 15,
  fontWeight: 600,
  cursor: "pointer",
};

// ---------- Dashboard ----------
function Dashboard({ onSignOut }) {
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState("30");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      const since = new Date();
      since.setDate(since.getDate() - parseInt(range, 10));
      const { data, error } = await supabase
        .from("agent_calls")
        .select("*")
        .eq("clinic_id", CLINIC.id)
        .gte("call_timestamp", since.toISOString())
        .order("call_timestamp", { ascending: false });
      if (cancelled) return;
      if (error) setError(error.message);
      else setCalls(data || []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [range]);

  const stats = useMemo(() => {
    const total = calls.length;
    const booked = calls.filter((c) => c.outcome === "booked").length;
    const byOutcome = {};
    for (const c of calls)
      byOutcome[c.outcome] = (byOutcome[c.outcome] || 0) + 1;
    const revenueSaved = booked * AVG_NEW_PATIENT_VALUE;
    return { total, booked, byOutcome, revenueSaved };
  }, [calls]);

  const answered = useCountUp(stats.total);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: C.bg,
        fontFamily: "var(--font-inter), system-ui, sans-serif",
        color: C.ink,
      }}
    >
      {/* top bar */}
      <div style={{ borderBottom: `1px solid ${C.border}`, background: C.card }}>
        <div style={wrap}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "16px 0",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  background: C.green,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <span style={{ color: "#fff", fontSize: 15, fontWeight: 700 }}>
                  ◗
                </span>
              </div>
              <span
                style={{
                  fontFamily: "var(--font-fraunces), Georgia, serif",
                  fontSize: 18,
                  fontWeight: 600,
                }}
              >
                {CLINIC.name}
              </span>
            </div>
            <button
              id="sign-out"
              onClick={onSignOut}
              style={{
                background: "none",
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: "7px 13px",
                color: C.muted,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </div>

      <div style={wrap}>
        {/* hero — the signature: calls your practice didn't miss */}
        <div style={{ padding: "44px 0 32px" }}>
          <p
            style={{
              color: C.muted,
              fontSize: 14,
              margin: "0 0 8px",
              letterSpacing: 0.2,
            }}
          >
            In the last {range} days, Aria answered
          </p>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 16,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontSize: 84,
                lineHeight: 1,
                fontWeight: 600,
                color: C.green,
              }}
            >
              {loading ? "—" : answered}
            </span>
            <span style={{ fontSize: 20, color: C.ink, fontWeight: 500 }}>
              calls your practice didn&apos;t miss
            </span>
          </div>
        </div>

        {/* supporting stat row */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 14,
            marginBottom: 16,
          }}
        >
          <Stat label="Appointments booked" value={loading ? "—" : stats.booked} />
          <Stat
            label="Est. revenue protected"
            value={
              loading ? "—" : `$${stats.revenueSaved.toLocaleString()}`
            }
            hint={`${stats.booked} new bookings × $${AVG_NEW_PATIENT_VALUE}`}
          />
          <Stat label="Total calls handled" value={loading ? "—" : stats.total} />
        </div>

        {/* outcome breakdown */}
        <Card title="What callers needed">
          {loading ? (
            <Skeleton />
          ) : Object.keys(stats.byOutcome).length === 0 ? (
            <Empty>
              No calls in this period yet. New calls appear here automatically.
            </Empty>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {Object.entries(stats.byOutcome)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => {
                  const pct = Math.round((v / stats.total) * 100);
                  return (
                    <div
                      key={k}
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      <span style={{ width: 160, fontSize: 14, color: C.ink }}>
                        {OUTCOME_LABELS[k] || k}
                      </span>
                      <div
                        style={{
                          flex: 1,
                          height: 8,
                          background: C.border,
                          borderRadius: 4,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${pct}%`,
                            height: "100%",
                            background:
                              k === "booked" ? C.green : "#B4C2CE",
                            borderRadius: 4,
                          }}
                        />
                      </div>
                      <span
                        style={{
                          width: 38,
                          textAlign: "right",
                          fontSize: 14,
                          color: C.muted,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {v}
                      </span>
                    </div>
                  );
                })}
            </div>
          )}
        </Card>

        {/* call log */}
        <Card
          title="Recent calls"
          right={
            <select
              id="range-filter"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              style={{
                border: `1px solid ${C.border}`,
                borderRadius: 8,
                padding: "6px 10px",
                fontSize: 13,
                color: C.ink,
                background: C.card,
              }}
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          }
        >
          {error && <Empty>Couldn&apos;t load calls: {error}</Empty>}
          {loading ? (
            <Skeleton rows={4} />
          ) : calls.length === 0 ? (
            <Empty>
              No calls yet. When a patient calls, the record shows up here
              within a minute.
            </Empty>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}
              >
                <thead>
                  <tr
                    style={{
                      textAlign: "left",
                      color: C.muted,
                      fontSize: 12,
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                    }}
                  >
                    <th style={th}>When</th>
                    <th style={th}>Caller</th>
                    <th style={th}>Outcome</th>
                    <th style={th}>Length</th>
                  </tr>
                </thead>
                <tbody>
                  {calls.map((c) => (
                    <tr
                      key={c.id}
                      style={{ borderTop: `1px solid ${C.border}` }}
                    >
                      <td style={td}>
                        {new Date(c.call_timestamp).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </td>
                      <td
                        style={{
                          ...td,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {maskPhone(c.caller_phone)}
                      </td>
                      <td style={td}>
                        <Pill outcome={c.outcome} />
                      </td>
                      <td style={{ ...td, color: C.muted }}>
                        {c.duration_sec
                          ? `${Math.floor(c.duration_sec / 60)}m ${c.duration_sec % 60}s`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <p
          style={{
            textAlign: "center",
            color: C.muted,
            fontSize: 12,
            padding: "28px 0 40px",
          }}
        >
          Calls are logged with scheduling details only — no recordings, no
          medical information.
        </p>
      </div>
    </div>
  );
}

const wrap = { maxWidth: 880, margin: "0 auto", padding: "0 20px" };
const th = { padding: "8px 12px 8px 0", fontWeight: 500 };
const td = { padding: "13px 12px 13px 0" };

function Stat({ label, value, hint }) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 12,
        padding: "16px 18px",
      }}
    >
      <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>
        {label}
      </div>
      <div
        style={{
          fontSize: 26,
          fontWeight: 600,
          color: C.ink,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </div>
      {hint && (
        <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
          {hint}
        </div>
      )}
    </div>
  );
}

function Card({ title, right, children }) {
  return (
    <div
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        padding: 22,
        marginBottom: 16,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 18,
        }}
      >
        <h2
          style={{
            fontFamily: "var(--font-fraunces), Georgia, serif",
            fontSize: 17,
            fontWeight: 600,
            margin: 0,
            color: C.ink,
          }}
        >
          {title}
        </h2>
        {right}
      </div>
      {children}
    </div>
  );
}

function Pill({ outcome }) {
  const isBooked = outcome === "booked";
  return (
    <span
      style={{
        fontSize: 12.5,
        padding: "3px 10px",
        borderRadius: 20,
        background: isBooked ? "rgba(30,122,111,0.1)" : C.border,
        color: isBooked ? C.green : C.muted,
        fontWeight: 500,
      }}
    >
      {OUTCOME_LABELS[outcome] || outcome}
    </span>
  );
}

function Empty({ children }) {
  return (
    <div
      style={{
        padding: "28px 8px",
        textAlign: "center",
        color: C.muted,
        fontSize: 14,
      }}
    >
      {children}
    </div>
  );
}

function Skeleton({ rows = 3 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            height: 14,
            background: "linear-gradient(90deg,#EEF2F5,#F7F9FB,#EEF2F5)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.5s infinite",
            borderRadius: 6,
            width: `${70 + (i % 3) * 10}%`,
          }}
        />
      ))}
    </div>
  );
}

// ---------- Root ----------
export default function Home() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        setReady(true);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) =>
      setSession(s)
    );
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!ready) return <div style={{ minHeight: "100vh", background: C.bg }} />;
  if (!session) return <Login onAuthed={() => {}} />;
  return <Dashboard onSignOut={() => supabase.auth.signOut()} />;
}
