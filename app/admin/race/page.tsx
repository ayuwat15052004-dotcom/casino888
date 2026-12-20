"use client";

import { useCallback, useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

type RaceSettings = { game_enabled: boolean; betting_enabled: boolean; min_bet: number; max_bet: number };
type OddsRow = { rabbit_id: number; win_chance: number };
type Round = { id: string; round_number: number; status: string; winner_rabbit_id: number | null };

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

const panel: React.CSSProperties = { background: "#172033", border: "1px solid #334155", borderRadius: 13, padding: 18 };
const field: React.CSSProperties = { display: "block", width: "100%", boxSizing: "border-box", padding: 11, marginTop: 7, marginBottom: 13, borderRadius: 8, border: "1px solid #475569", background: "#0b1120", color: "white", fontSize: 16 };
const button: React.CSSProperties = { padding: "11px 15px", border: 0, borderRadius: 9, background: "#0284c7", color: "white", cursor: "pointer", fontWeight: 700 };

export default function RabbitRaceAdminPage() {
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [settings, setSettings] = useState<RaceSettings>({ game_enabled: true, betting_enabled: true, min_bet: 1, max_bet: 1000 });
  const [chances, setChances] = useState<string[]>(Array(8).fill("12.5"));
  const [round, setRound] = useState<Round | null>(null);
  const [winner, setWinner] = useState("1");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      setAllowed(false);
      setError("กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน");
      setLoading(false);
      return;
    }
    const { data: admin, error: adminError } = await supabase.rpc("c8_is_admin");
    if (adminError || admin !== true) {
      setAllowed(false);
      setError("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ");
      setLoading(false);
      return;
    }
    setAllowed(true);

    const [settingsResult, oddsResult, roundResult] = await Promise.all([
      supabase.from("c8_race_settings").select("game_enabled,betting_enabled,min_bet,max_bet").eq("id", true).maybeSingle(),
      supabase.from("c8_race_rabbit_odds").select("rabbit_id,win_chance").order("rabbit_id"),
      supabase.from("c8_race_rounds").select("id,round_number,status,winner_rabbit_id").in("status", ["created", "open", "running"]).order("round_number", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (settingsResult.error) setError("โหลดการตั้งค่าไม่สำเร็จ: " + settingsResult.error.message);
    else if (settingsResult.data) setSettings(settingsResult.data as RaceSettings);
    if (oddsResult.error) setError("โหลดอัตราชนะไม่สำเร็จ: " + oddsResult.error.message);
    else if (oddsResult.data?.length === 8) {
      setChances(oddsResult.data.sort((a, b) => a.rabbit_id - b.rabbit_id).map((row) => String(row.win_chance)));
    }
    if (roundResult.error) setError("โหลดรอบแข่งไม่สำเร็จ: " + roundResult.error.message);
    else setRound(roundResult.data as Round | null);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function saveSettings() {
    setSaving(true); setError(""); setMessage("");
    const { error: saveError } = await supabase.rpc("c8_race_admin_update_settings", {
      p_game_enabled: settings.game_enabled,
      p_betting_enabled: settings.betting_enabled,
      p_min_bet: Number(settings.min_bet),
      p_max_bet: Number(settings.max_bet),
    });
    setSaving(false);
    if (saveError) setError("บันทึกการตั้งค่าไม่สำเร็จ: " + saveError.message);
    else setMessage("บันทึกการตั้งค่าเกมแล้ว");
  }

  async function saveOdds() {
    const values = chances.map(Number);
    if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      setError("อัตราชนะทุกตัวต้องอยู่ระหว่าง 0–100%");
      return;
    }
    if (Math.abs(values.reduce((sum, value) => sum + value, 0) - 100) > 0.001) {
      setError("อัตราชนะของกระต่ายทั้ง 8 ตัวต้องรวมกันเท่ากับ 100%");
      return;
    }
    setSaving(true); setError(""); setMessage("");
    const payload = values.map((win_chance, index) => ({ rabbit_id: index + 1, win_chance }));
    const { error: saveError } = await supabase.rpc("c8_race_admin_set_odds", { p_odds: payload });
    setSaving(false);
    if (saveError) setError("บันทึกอัตราชนะไม่สำเร็จ: " + saveError.message);
    else setMessage("บันทึกอัตราชนะของกระต่ายทั้ง 8 ตัวแล้ว");
  }

  async function runAction(name: string, args: Record<string, unknown> = {}) {
    setSaving(true); setError(""); setMessage("");
    const { data, error: actionError } = await supabase.rpc(name, args);
    setSaving(false);
    if (actionError) {
      setError("ทำรายการไม่สำเร็จ: " + actionError.message);
      return null;
    }
    setMessage("ดำเนินการสำเร็จ");
    await load();
    return data;
  }

  async function createRound() {
    const result = await runAction("c8_race_admin_create_round");
    if (typeof result === "string") setMessage("สร้างรอบแข่งขันแล้ว: " + result);
  }

  async function settleRound() {
    if (!round) return;
    const result = await runAction("c8_race_admin_settle_round", {
      p_round_id: round.id,
      p_winner_rabbit_id: Number(winner),
    });
    if (result) setMessage("ปิดรอบและจ่ายรางวัล 3 เท่าเรียบร้อย");
  }

  const total = chances.reduce((sum, value) => sum + (Number(value) || 0), 0);

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: 18, fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <a href="/admin" style={{ color: "#7dd3fc", textDecoration: "none" }}>← กลับหน้าแอดมิน</a>
        <header style={{ padding: "18px 0" }}>
          <h1 style={{ color: "#fbbf24", marginBottom: 6 }}>จัดการเกมแข่งกระต่าย 8 ตัว</h1>
          <p style={{ color: "#94a3b8", margin: 0 }}>ตั้งค่าอัตราชนะ จัดการรอบ และจ่ายรางวัล 3 เท่า</p>
        </header>

        {error && <div role="alert" style={{ background: "#451a1a", border: "1px solid #991b1b", color: "#fecaca", borderRadius: 10, padding: 12, marginBottom: 14 }}>{error}</div>}
        {message && <div role="status" style={{ background: "#172554", border: "1px solid #1d4ed8", color: "#bfdbfe", borderRadius: 10, padding: 12, marginBottom: 14 }}>{message}</div>}

        {loading ? <section style={panel}>กำลังโหลดข้อมูลแอดมิน...</section> : !allowed ? (
          <section style={panel}><h2>ไม่มีสิทธิ์เข้าถึง</h2><a href="/login" style={{ color: "#7dd3fc" }}>เข้าสู่ระบบ</a></section>
        ) : (
          <>
            <section style={{ ...panel, marginBottom: 16 }}>
              <h2 style={{ marginTop: 0 }}>สถานะเกมและวงเงินเดิมพัน</h2>
              <label style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}>
                <input type="checkbox" checked={settings.game_enabled} onChange={(event) => setSettings((old) => ({ ...old, game_enabled: event.target.checked }))} /> เปิดใช้งานเกม
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12 }}>
                <input type="checkbox" checked={settings.betting_enabled} onChange={(event) => setSettings((old) => ({ ...old, betting_enabled: event.target.checked }))} /> เปิดรับเดิมพัน
              </label>
              <label>เดิมพันขั้นต่ำ<input type="number" min="1" step="1" value={settings.min_bet} onChange={(event) => setSettings((old) => ({ ...old, min_bet: Number(event.target.value) }))} style={field} /></label>
              <label>เดิมพันสูงสุด<input type="number" min="1" step="1" value={settings.max_bet} onChange={(event) => setSettings((old) => ({ ...old, max_bet: Number(event.target.value) }))} style={field} /></label>
              <button disabled={saving || settings.min_bet < 1 || settings.max_bet < settings.min_bet} onClick={() => void saveSettings()} style={button}>บันทึกการตั้งค่า</button>
            </section>

            <section style={{ ...panel, marginBottom: 16 }}>
              <h2 style={{ marginTop: 0 }}>กำหนดโอกาสชนะของกระต่าย</h2>
              <p style={{ color: "#94a3b8" }}>ปรับเปอร์เซ็นต์ได้เอง โดยรวมทั้ง 8 ตัวต้องเท่ากับ 100%</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
                {chances.map((value, index) => (
                  <label key={index}>🐰 กระต่าย {index + 1}
                    <input type="number" min="0" max="100" step="0.01" value={value} onChange={(event) => setChances((old) => old.map((item, i) => i === index ? event.target.value : item))} style={field} />
                  </label>
                ))}
              </div>
              <p style={{ color: Math.abs(total - 100) < 0.001 ? "#86efac" : "#fbbf24" }}>รวม {total.toFixed(2)}%</p>
              <button disabled={saving || Math.abs(total - 100) > 0.001} onClick={() => void saveOdds()} style={button}>บันทึกอัตราชนะ</button>
            </section>

            <section style={panel}>
              <h2 style={{ marginTop: 0 }}>จัดการรอบการแข่งขัน</h2>
              {round ? (
                <>
                  <p>รอบที่ <strong>{round.round_number}</strong> — สถานะ: <strong>{round.status}</strong></p>
                  {round.status === "created" && <button disabled={saving} onClick={() => void runAction("c8_race_admin_open_round", { p_round_id: round.id })} style={button}>เปิดรับเดิมพัน</button>}
                  {round.status === "open" && <button disabled={saving} onClick={() => void runAction("c8_race_admin_start_round", { p_round_id: round.id })} style={button}>เริ่มการแข่งขัน / ปิดรับเดิมพัน</button>}
                  {round.status === "running" && (
                    <div>
                      <label>เลือกผู้ชนะ
                        <select value={winner} onChange={(event) => setWinner(event.target.value)} style={field}>
                          {Array.from({ length: 8 }, (_, index) => <option key={index + 1} value={index + 1}>กระต่ายหมายเลข {index + 1}</option>)}
                        </select>
                      </label>
                      <button disabled={saving} onClick={() => void settleRound()} style={{ ...button, background: "#15803d" }}>ยืนยันผู้ชนะและจ่ายรางวัล 3 เท่า</button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p style={{ color: "#94a3b8" }}>ไม่มีรอบที่ยังดำเนินอยู่</p>
                  <button disabled={saving} onClick={() => void createRound()} style={button}>สร้างรอบการแข่งขันใหม่</button>
                </>
              )}
              <button disabled={saving} onClick={() => void load()} style={{ ...button, marginLeft: 8, background: "#334155" }}>รีเฟรช</button>
            </section>
          </>
        )}
        <footer style={{ textAlign: "center", color: "#64748b", fontSize: 12, padding: 22 }}>เครดิตเป็นหน่วยเสมือนภายในระบบ ไม่มีมูลค่าเงินสด</footer>
      </div>
    </main>
  );
}
