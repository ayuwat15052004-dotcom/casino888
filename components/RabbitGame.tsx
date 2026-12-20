"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type GameStatus = {
  wallet_exists?: boolean;
  coins?: number;
  spins_remaining?: number;
  base_bet?: number;
  current_multiplier?: number;
  accumulated_winnings?: number;
  game_enabled?: boolean;
  min_bet?: number;
  max_bet?: number;
  default_multiplier?: number;
};

type SpinResult = {
  reels?: unknown;
  payout?: number;
  scatter_count?: number;
  free_spins_awarded?: number;
  coins_after?: number;
  is_free_spin?: boolean;
  multiplier?: number;
  message?: string;
  [key: string]: unknown;
};

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const rabbits = ["🐰", "🐇", "🐰", "🐇", "🐰", "🐇", "🐰", "🐇"];

function numberValue(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeStatus(data: unknown): GameStatus | null {
  const row = Array.isArray(data) ? data[0] : data;
  return row && typeof row === "object" ? (row as GameStatus) : null;
}

function normalizeResult(data: unknown): SpinResult {
  if (!data || typeof data !== "object") return {};
  const row = data as Record<string, unknown>;
  const spin = row.spin && typeof row.spin === "object"
    ? row.spin as Record<string, unknown>
    : {};
  return {
    ...spin,
    ...row,
    reels: row.reels ?? spin.reels,
    payout: row.payout ?? spin.payout,
    scatter_count: row.scatter_count ?? spin.scatter_count,
    free_spins_awarded: row.free_spins_awarded ?? spin.free_spins_awarded,
    is_free_spin: row.is_free_spin ?? spin.is_free_spin,
    multiplier: row.multiplier ?? spin.multiplier,
    message: row.message ?? spin.message,
  } as SpinResult;
}

function normalizeReels(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const flat = value.flat(Infinity);
  return flat.map((item) => numberValue(item, 0)).filter((item) => item >= 1 && item <= 9).slice(0, 25);
}

export function RabbitGame() {
  const [status, setStatus] = useState<GameStatus | null>(null);
  const [reels, setReels] = useState<number[]>([]);
  const [bet, setBet] = useState("10");
  const [result, setResult] = useState<SpinResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  const loadStatus = useCallback(async () => {
    setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setSignedIn(false);
      setError("กรุณาเข้าสู่ระบบก่อนเข้าเล่นเกม");
      setLoading(false);
      return;
    }
    setSignedIn(true);
    const { data, error: statusError } = await supabase.rpc("c8_spin_get_status");
    if (statusError) {
      setError("โหลดข้อมูลเกมไม่สำเร็จ: " + statusError.message);
      setLoading(false);
      return;
    }
    const next = normalizeStatus(data);
    setStatus(next);
    const savedBet = window.localStorage.getItem("c8_rabbit_slot_last_bet");
    if (savedBet && /^\d+$/.test(savedBet)) setBet(savedBet);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const freeSpins = numberValue(status?.spins_remaining);
  const minBet = numberValue(status?.min_bet, 1);
  const maxBet = numberValue(status?.max_bet, 1000000);
  const balance = numberValue(status?.coins);
  const betNumber = Number(bet);
  const validBet = Number.isSafeInteger(betNumber) && betNumber >= minBet && betNumber <= maxBet;

  const play = async () => {
    if (!signedIn || !status || spinning) return;
    if (!status.game_enabled) {
      setError("ขณะนี้เกมปิดให้บริการ");
      return;
    }
    if (freeSpins <= 0 && !validBet) {
      setError(`เดิมพันต้องอยู่ระหว่าง ${minBet.toLocaleString()} ถึง ${maxBet.toLocaleString()} เครดิต`);
      return;
    }
    if (freeSpins <= 0 && betNumber > balance) {
      setError("เครดิตคงเหลือไม่เพียงพอ");
      return;
    }

    if (/^\d+$/.test(bet)) window.localStorage.setItem("c8_rabbit_slot_last_bet", bet);
    setSpinning(true);
    setError("");
    setNotice("");
    setResult(null);

    const { data, error: playError } = await supabase.rpc("c8_spin_play", {
      p_bet: freeSpins > 0 ? Math.max(minBet, numberValue(status.base_bet, minBet)) : betNumber,
      p_request_id: crypto.randomUUID(),
    });

    setSpinning(false);
    if (playError) {
      setError("เล่นเกมไม่สำเร็จ: " + playError.message);
      return;
    }

    const nextResult = normalizeResult(data);
    setResult(nextResult);
    setReels(normalizeReels(nextResult.reels));
    if (nextResult.message) setNotice(String(nextResult.message));
    await loadStatus();
  };

  const symbols = useMemo(() => {
    return reels.map((symbol, index) => ({
      key: index,
      symbol: symbol === 9 ? "🐰✨" : rabbits[(symbol - 1) % rabbits.length],
      scatter: symbol === 9,
    }));
  }, [reels]);

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: 18, fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <a href="/" style={{ color: "#7dd3fc", textDecoration: "none" }}>← กลับหน้าหลัก</a>
        <header style={{ textAlign: "center", padding: "20px 0 12px" }}>
          <div style={{ fontSize: 42 }}>🐰 🐇 🐰 🐇</div>
          <h1 style={{ color: "#fbbf24", margin: "8px 0" }}>เกมกระต่าย 8 ตัว</h1>
          <p style={{ color: "#94a3b8", margin: 0 }}>ใช้เครดิตเสมือนภายใน CASINO888</p>
        </header>

        {error && <div role="alert" style={{ background: "#451a1a", border: "1px solid #991b1b", color: "#fecaca", borderRadius: 10, padding: 12, marginBottom: 14 }}>{error}</div>}
        {notice && <div style={{ background: "#172554", border: "1px solid #1d4ed8", color: "#bfdbfe", borderRadius: 10, padding: 12, marginBottom: 14 }}>{notice}</div>}

        {loading ? (
          <section style={panel}>กำลังโหลดข้อมูลสมาชิกและเกม...</section>
        ) : !signedIn ? (
          <section style={panel}>
            <h2>ต้องเข้าสู่ระบบก่อน</h2>
            <a href="/login" style={primaryLink}>ไปหน้าเข้าสู่ระบบ</a>
          </section>
        ) : (
          <>
            <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10, marginBottom: 16 }}>
              <Stat label="เครดิตคงเหลือ" value={balance.toLocaleString()} />
              <Stat label="ฟรีสปินคงเหลือ" value={freeSpins.toLocaleString()} />
              <Stat label="ตัวคูณปัจจุบัน" value={numberValue(status?.current_multiplier, numberValue(status?.default_multiplier, 1)) + "x"} />
            </section>

            <section style={panel}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0 }}>สนามเกมกระต่าย</h2>
                <span style={{ color: status?.game_enabled ? "#86efac" : "#fca5a5" }}>{status?.game_enabled ? "● เกมเปิดอยู่" : "● เกมปิดอยู่"}</span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", gap: 7, margin: "20px 0", minHeight: 150 }}>
                {Array.from({ length: 25 }, (_, index) => {
                  const item = symbols[index];
                  return (
                    <div key={index} style={{ minHeight: 58, display: "grid", placeItems: "center", borderRadius: 10, border: "1px solid " + (item?.scatter ? "#f59e0b" : "#334155"), background: item?.scatter ? "#422006" : "#111c30", fontSize: "clamp(22px,5vw,34px)" }}>
                      {item?.symbol || "❔"}
                    </div>
                  );
                })}
              </div>

              {result && (
                <div style={{ background: "#0b1120", borderRadius: 10, padding: 14, marginBottom: 16 }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12 }}>
                    <div><small style={muted}>ผลตอบแทน</small><strong style={{ display: "block", fontSize: 22, color: numberValue(result.payout) > 0 ? "#86efac" : "#f8fafc" }}>{numberValue(result.payout).toLocaleString()} เครดิต</strong></div>
                    <div><small style={muted}>Scatter</small><strong style={{ display: "block", fontSize: 22 }}>{numberValue(result.scatter_count)} ตัว</strong></div>
                    <div><small style={muted}>ฟรีสปินที่ได้รับ</small><strong style={{ display: "block", fontSize: 22, color: numberValue(result.free_spins_awarded) > 0 ? "#fbbf24" : "#f8fafc" }}>{numberValue(result.free_spins_awarded)} รอบ</strong></div>
                      </div>
                </div>
              )}

              <div style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap" }}>
                <label style={{ flex: "1 1 180px", color: "#cbd5e1" }}>
                  เดิมพันต่อรอบ ({minBet.toLocaleString()}–{maxBet.toLocaleString()})
                  <input type="number" min={minBet} max={maxBet} step="1" value={bet} disabled={freeSpins > 0 || spinning} onChange={(event) => { const value = event.target.value; setBet(value); if (/^\d+$/.test(value)) window.localStorage.setItem("c8_rabbit_slot_last_bet", value); }} style={inputStyle} />
                </label>
                <button onClick={play} disabled={spinning || !status?.game_enabled || !signedIn} style={{ ...playButton, opacity: spinning || !status?.game_enabled ? 0.6 : 1 }}>
                  {spinning ? "กำลังหมุน..." : freeSpins > 0 ? `🐰 ใช้ฟรีสปิน (${freeSpins} รอบ)` : "🐰 เริ่มเล่น"}
                </button>
              </div>
            </section>
          </>
        )}

        <footer style={{ textAlign: "center", color: "#64748b", fontSize: 12, padding: 22 }}>
          เครดิตเป็นหน่วยเสมือนภายในระบบ ไม่มีมูลค่าเงินสด
        </footer>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div style={{ background: "#172033", border: "1px solid #334155", borderRadius: 12, padding: 14 }}><small style={{ color: "#94a3b8" }}>{label}</small><strong style={{ display: "block", fontSize: 24, marginTop: 5 }}>{value}</strong></div>;
}

const panel: React.CSSProperties = { background: "#172033", border: "1px solid #334155", borderRadius: 14, padding: 18 };
const inputStyle: React.CSSProperties = { display: "block", boxSizing: "border-box", width: "100%", padding: 12, marginTop: 7, borderRadius: 9, border: "1px solid #475569", background: "#0b1120", color: "white", fontSize: 18 };
const playButton: React.CSSProperties = { padding: "14px 26px", border: 0, borderRadius: 10, background: "#d97706", color: "#fff", fontWeight: 700, fontSize: 18, cursor: "pointer" };
const primaryLink: React.CSSProperties = { display: "inline-block", background: "#0284c7", color: "white", textDecoration: "none", padding: "12px 18px", borderRadius: 9 };
const muted: React.CSSProperties = { color: "#94a3b8", fontSize: 13 };
