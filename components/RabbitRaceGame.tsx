"use client";

import { useCallback, useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type Odds = { rabbit_id: number; win_chance: number };
type RaceRound = {
  id: string;
  round_number: number;
  status: "created" | "open" | "running" | "finished" | "cancelled";
  odds_snapshot: Odds[] | null;
  winner_rabbit_id: number | null;
};
type RaceSettings = {
  game_enabled: boolean;
  betting_enabled: boolean;
  min_bet: number;
  max_bet: number;
};

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const rabbitFaces = ["🐰", "🐇", "🐰", "🐇", "🐰", "🐇", "🐰", "🐇"];
const panel: React.CSSProperties = {
  background: "#172033",
  border: "1px solid #334155",
  borderRadius: 14,
  padding: 18,
};

export function RabbitRaceGame() {
  const [round, setRound] = useState<RaceRound | null>(null);
  const [settings, setSettings] = useState<RaceSettings | null>(null);
  const [balance, setBalance] = useState(0);
  const [selectedRabbit, setSelectedRabbit] = useState(1);
  const [amount, setAmount] = useState("10");
  const [amountReady, setAmountReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setError("");
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setSignedIn(false);
      setLoading(false);
      setError("กรุณาเข้าสู่ระบบก่อนเข้าเล่นเกม");
      return;
    }
    setSignedIn(true);

    const [walletResult, settingsResult, roundResult] = await Promise.all([
      supabase.rpc("c8_rabbit_get_wallet"),
      supabase.from("c8_race_settings").select("game_enabled,betting_enabled,min_bet,max_bet").eq("id", true).maybeSingle(),
      supabase.from("c8_race_rounds").select("id,round_number,status,odds_snapshot,winner_rabbit_id").in("status", ["open", "running"]).order("round_number", { ascending: false }).limit(1).maybeSingle(),
    ]);

    if (walletResult.error) setError("โหลดกระเป๋าเงินไม่สำเร็จ: " + walletResult.error.message);
    else setBalance(Number(walletResult.data ?? 0));

    if (settingsResult.error) setError("โหลดการตั้งค่าเกมไม่สำเร็จ: " + settingsResult.error.message);
    else setSettings(settingsResult.data as RaceSettings | null);

    if (roundResult.error) {
      setError("โหลดรอบแข่งไม่สำเร็จ: " + roundResult.error.message);
    } else if (roundResult.data) {
      setRound(roundResult.data as RaceRound);
    } else {
      const { data: finishedRound, error: finishedError } = await supabase
        .from("c8_race_rounds")
        .select("id,round_number,status,odds_snapshot,winner_rabbit_id")
        .eq("status", "finished")
        .order("round_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (finishedError) setError("โหลดผลการแข่งขันไม่สำเร็จ: " + finishedError.message);
      else setRound(finishedRound as RaceRound | null);
    }

    const min = Number(settingsResult.data?.min_bet ?? 1);
    setAmount((old) => old || String(min));
    setLoading(false);
  }, []);

  useEffect(() => {
    const savedAmount = window.localStorage.getItem("c8_rabbit_race_last_bet");
    if (savedAmount && /^\\d+$/.test(savedAmount)) setAmount(savedAmount);
    setAmountReady(true);
  }, []);

  useEffect(() => {
    if (amountReady) window.localStorage.setItem("c8_rabbit_race_last_bet", amount);
  }, [amount, amountReady]);

  useEffect(() => {
    void load();
    const refreshId = window.setInterval(() => void load(), 1500);
    return () => window.clearInterval(refreshId);
  }, [load]);

  const currentSettings = settings;
  const bet = Number(amount);
  const validBet =
    Number.isSafeInteger(bet) &&
    bet > 0 &&
    bet >= Number(currentSettings?.min_bet ?? 1) &&
    bet <= Number(currentSettings?.max_bet ?? 1000000);

  async function placeBet() {
    if (!round || round.status !== "open" || !currentSettings || placing) return;
    if (!currentSettings.game_enabled || !currentSettings.betting_enabled) {
      setError("ขณะนี้ปิดรับเดิมพัน");
      return;
    }
    if (!validBet) {
      setError(`เดิมพันต้องอยู่ระหว่าง ${Number(currentSettings.min_bet).toLocaleString()} ถึง ${Number(currentSettings.max_bet).toLocaleString()} เครดิต`);
      return;
    }
    if (bet > balance) {
      setError("เครดิตคงเหลือไม่เพียงพอ");
      return;
    }

    setPlacing(true);
    setError("");
    setNotice("");
    const { data, error: betError } = await supabase.rpc("c8_race_place_bet", {
      p_round_id: round.id,
      p_rabbit_id: selectedRabbit,
      p_amount: bet,
      p_request_id: crypto.randomUUID(),
    });
    setPlacing(false);

    if (betError) {
      setError("วางเดิมพันไม่สำเร็จ: " + betError.message);
      return;
    }

    const result = data as { duplicate?: boolean; coins_after?: number; bet_amount?: number; rabbit_id?: number } | null;
    if (result?.coins_after !== undefined) setBalance(Number(result.coins_after));
    else {
      const { data: nextBalance } = await supabase.rpc("c8_rabbit_get_wallet");
      setBalance(Number(nextBalance ?? 0));
    }
    setNotice(result?.duplicate ? "รายการนี้ถูกบันทึกไปแล้ว" : `รับเดิมพันกระต่ายหมายเลข ${selectedRabbit} จำนวน ${bet.toLocaleString()} เครดิตแล้ว`);
    await load();
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: 18, fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <a href="/" style={{ color: "#7dd3fc", textDecoration: "none" }}>← กลับหน้าหลัก</a>
        <header style={{ textAlign: "center", padding: "20px 0 16px" }}>
          <div style={{ fontSize: 44 }}>🐰 🐇 🐰 🐇</div>
          <h1 style={{ color: "#fbbf24", margin: "8px 0" }}>สนามแข่งกระต่าย 8 ตัว</h1>
          <p style={{ color: "#94a3b8", margin: 0 }}>เลือกกระต่ายที่คิดว่าจะชนะ รับรางวัล 3 เท่าของยอดเดิมพัน</p>
        </header>

        {error && <div role="alert" style={{ background: "#451a1a", border: "1px solid #991b1b", color: "#fecaca", borderRadius: 10, padding: 12, marginBottom: 14 }}>{error}</div>}
        {notice && <div role="status" style={{ background: "#172554", border: "1px solid #1d4ed8", color: "#bfdbfe", borderRadius: 10, padding: 12, marginBottom: 14 }}>{notice}</div>}

        {loading ? (
          <section style={panel}>กำลังโหลดสนามแข่ง...</section>
        ) : !signedIn ? (
          <section style={panel}>
            <h2>ต้องเข้าสู่ระบบก่อน</h2>
            <a href="/login" style={linkButton}>ไปหน้าเข้าสู่ระบบ</a>
          </section>
        ) : (
          <>
            <section style={{ ...panel, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
              <div>
                <small style={{ color: "#94a3b8" }}>ยอดเงินคงเหลือ</small>
                <strong style={{ display: "block", fontSize: 26, color: "#86efac" }}>{balance.toLocaleString()} เครดิต</strong>
              </div>
              <button onClick={() => void load()} style={secondaryButton}>รีเฟรชข้อมูล</button>
            </section>

            {!round ? (
              <section style={panel}>
                <h2>ยังไม่มีรอบเปิดรับเดิมพัน</h2>
                <p style={{ color: "#94a3b8" }}>รอผู้ดูแลเปิดรอบการแข่งขันใหม่ แล้วกดรีเฟรชข้อมูล</p>
              </section>
            ) : (
              <>
                <section style={{ ...panel, marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                    <h2 style={{ margin: 0 }}>รอบที่ {Number(round.round_number).toLocaleString()}</h2>
                    <strong style={{ color: round.status === "open" ? "#86efac" : "#fbbf24" }}>
                      {round.status === "open" ? "● เปิดรับเดิมพัน" : round.status === "running" ? "● กำลังแข่งขัน" : "● จบการแข่งขันแล้ว"}
                    </strong>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginTop: 18 }}>
                    {Array.from({ length: 8 }, (_, index) => {
                      const id = index + 1;
                      const selected = selectedRabbit === id;
                      return (
                        <button key={id} type="button" onClick={() => setSelectedRabbit(id)} disabled={round.status !== "open"} style={{
                          textAlign: "left", padding: 14, borderRadius: 12, cursor: round.status === "open" ? "pointer" : "not-allowed",
                          color: "white", background: selected ? "#164e63" : "#0b1120",
                          border: selected ? "2px solid #38bdf8" : "1px solid #334155",
                          opacity: round.status === "open" ? 1 : 0.7,
                        }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 30 }}>{rabbitFaces[index]}</span>
                            {selected && <span style={{ color: "#7dd3fc", fontSize: 12 }}>เลือกแล้ว</span>}
                          </div>
                          <strong style={{ display: "block", marginTop: 8 }}>กระต่ายหมายเลข {id}</strong>

                        </button>
                      );
                    })}
                  </div>
                </section>

                {round.status === "finished" ? (
                  <section style={{ ...panel, marginBottom: 16, textAlign: "center", border: "1px solid #ca8a04" }}>
                    <div style={{ fontSize: 42 }}>🏆 🐰</div>
                    <h2 style={{ color: "#fbbf24", marginBottom: 8 }}>ผลการแข่งขันรอบที่ {Number(round.round_number).toLocaleString()}</h2>
                    {round.winner_rabbit_id ? (
                      <p style={{ fontSize: 24, fontWeight: 800, color: "#86efac" }}>ผู้ชนะ: กระต่ายหมายเลข {round.winner_rabbit_id} {rabbitFaces[round.winner_rabbit_id - 1]}</p>
                    ) : <p style={{ color: "#cbd5e1" }}>ยังไม่มีข้อมูลผู้ชนะ</p>}
                    <p style={{ color: "#94a3b8", marginBottom: 0 }}>รอระบบเปิดรอบถัดไปอัตโนมัติ</p>
                  </section>
                ) : round.status === "running" ? (
                  <section style={{ ...panel, marginBottom: 16, textAlign: "center" }}>
                    <div style={{ fontSize: 48 }}>🏁　🐇　🐰　🐇　🏁</div>
                    <h2 style={{ color: "#fbbf24" }}>กำลังแข่งขัน!</h2>
                    <p style={{ color: "#cbd5e1" }}>ระบบกำลังตัดสินผลการแข่งขัน รอประกาศผู้ชนะอัตโนมัติ</p>
                  </section>
                ) : (
                <section style={panel}>
                  <h2 style={{ marginTop: 0 }}>วางเดิมพัน</h2>
                  <p style={{ color: "#94a3b8" }}>เลือกหมายเลขกระต่ายด้านบน แล้วระบุจำนวนเครดิตที่ต้องการเดิมพัน</p>
                  <label style={{ display: "block", color: "#cbd5e1", marginBottom: 14 }}>
                    จำนวนเดิมพัน ({Number(currentSettings?.min_bet ?? 1).toLocaleString()}–{Number(currentSettings?.max_bet ?? 1000000).toLocaleString()})
                    <input type="number" min={currentSettings?.min_bet ?? 1} max={currentSettings?.max_bet ?? 1000000} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} disabled={round.status !== "open" || placing} style={inputStyle} />
                  </label>
                  <button onClick={() => void placeBet()} disabled={round.status !== "open" || placing || !currentSettings?.game_enabled || !currentSettings?.betting_enabled} style={{ ...primaryButton, opacity: round.status !== "open" || placing ? 0.55 : 1 }}>
                    {placing ? "กำลังบันทึกเดิมพัน..." : `แทงกระต่ายหมายเลข ${selectedRabbit}`}
                  </button>
                  <p style={{ color: "#94a3b8", fontSize: 13, marginBottom: 0 }}>หากทายถูก รับเครดิตรวม 3 เท่าของยอดเดิมพัน หากทายผิดจะเสียยอดเดิมพัน</p>
                </section>
                )}
              </>
            )}
          </>
        )}

        <footer style={{ textAlign: "center", color: "#64748b", fontSize: 12, padding: 22 }}>เครดิตเป็นหน่วยเสมือนภายในระบบ ไม่มีมูลค่าเงินสด</footer>
      </div>
    </main>
  );
}

const inputStyle: React.CSSProperties = { display: "block", width: "100%", boxSizing: "border-box", padding: 12, marginTop: 8, borderRadius: 9, border: "1px solid #475569", background: "#0b1120", color: "white", fontSize: 18 };
const primaryButton: React.CSSProperties = { padding: "14px 22px", border: 0, borderRadius: 10, background: "#d97706", color: "white", fontWeight: 700, fontSize: 17, cursor: "pointer" };
const secondaryButton: React.CSSProperties = { padding: "10px 14px", border: "1px solid #475569", borderRadius: 9, background: "#0b1120", color: "white", cursor: "pointer" };
const linkButton: React.CSSProperties = { display: "inline-block", background: "#0284c7", color: "white", textDecoration: "none", padding: "12px 18px", borderRadius: 9 };
