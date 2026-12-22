"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

type SymbolName = "mask" | "idol" | "gem" | "crown" | "temple" | "wild" | "scatter" | "coin" | "letter";
type Cell = { symbol: SymbolName; id: number };

const SYMBOLS: SymbolName[] = ["mask", "idol", "gem", "crown", "temple", "coin", "letter", "letter", "letter", "wild", "scatter"];
const META: Record<SymbolName, { label: string; value: string; tone: string }> = {
  mask: { label: "หน้ากาก", value: "MASK", tone: "#38b7a5" },
  idol: { label: "เทวรูป", value: "IDOL", tone: "#e7ae45" },
  gem: { label: "อัญมณี", value: "GEM", tone: "#55c8df" },
  crown: { label: "มงกุฎ", value: "CROWN", tone: "#d88bd5" },
  temple: { label: "วิหาร", value: "TEMPLE", tone: "#c8a16c" },
  wild: { label: "WILD", value: "WILD", tone: "#f3c85d" },
  scatter: { label: "SCATTER", value: "BONUS", tone: "#e9a63c" },
  coin: { label: "เหรียญทอง", value: "GOLD", tone: "#e9bb50" },
  letter: { label: "อักษรโบราณ", value: "RUNE", tone: "#9a9bc9" },
};

function pickSymbol(): SymbolName {
  const r = Math.random();
  if (r < 0.045) return "scatter";
  if (r < 0.105) return "wild";
  return SYMBOLS[Math.floor(Math.random() * 9)];
}

function calculateDemoPayout(grid: Cell[][], bet: number): number {
  const paytable: Record<number, number> = { 3: 2, 4: 5, 5: 10, 6: 20 };
  let bestMultiplier = 0;
  for (let row = 0; row < 5; row++) {
    const first = grid[0][row].symbol;
    const target = first === "wild" ? grid.find((column) => column[row].symbol !== "wild" && column[row].symbol !== "scatter")?.[row].symbol : first;
    if (!target || target === "scatter") continue;
    let length = 0;
    for (let reel = 0; reel < 6; reel++) {
      const symbol = grid[reel][row].symbol;
      if (symbol === target || symbol === "wild") length++;
      else break;
    }
    bestMultiplier = Math.max(bestMultiplier, paytable[length] || 0);
  }
  return bet * bestMultiplier;
}

function Icon({ type }: { type: SymbolName }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (type) {
    case "mask": return <svg viewBox="0 0 64 64" {...common}><path d="M8 20 20 9l12 7 12-7 12 11-5 25-17 11L17 45 8 20Z" fill="currentColor" opacity=".18"/><path d="m8 20 12-11 12 7 12-7 12 11-5 25-17 11L17 45 8 20Z"/><path d="m13 27 15 4-8 8-7-12Zm38 0-15 4 8 8 7-12ZM25 44l7-4 7 4-7 6-7-6Z"/></svg>;
    case "idol": return <svg viewBox="0 0 64 64" {...common}><path d="m12 22 7-15 13 10L45 7l7 15-6 9v23H18V31l-6-9Z" fill="currentColor" opacity=".18"/><path d="m12 22 7-15 13 10L45 7l7 15-6 9v23H18V31l-6-9Z"/><path d="M23 31h5m8 0h5M25 42h14m-7-25v34"/></svg>;
    case "gem": return <svg viewBox="0 0 64 64" {...common}><path d="m17 9 30 0 12 16-27 31L5 25 17 9Z" fill="currentColor" opacity=".22"/><path d="m17 9 30 0 12 16-27 31L5 25 17 9Z"/><path d="m5 25 54 0M17 9l8 16 7 31 7-31 8-16"/></svg>;
    case "crown": return <svg viewBox="0 0 64 64" {...common}><path d="m8 19 14 13 10-22 10 22 14-13-6 34H14L8 19Z" fill="currentColor" opacity=".2"/><path d="m8 19 14 13 10-22 10 22 14-13-6 34H14L8 19Z"/><path d="M15 43h34M8 19l-2-8m50 8 2-8"/></svg>;
    case "temple": return <svg viewBox="0 0 64 64" {...common}><path d="M7 25 32 8l25 17v6H7v-6Zm6 10h38v17H13z" fill="currentColor" opacity=".2"/><path d="M7 25 32 8l25 17v6H7v-6Zm6 10h38v17H13zM22 52V38h20v14M32 8v23"/></svg>;
    case "wild": return <svg viewBox="0 0 64 64" {...common}><path d="M32 5 39 21 56 13 48 30 60 40 42 42 32 59 22 42 4 40 16 30 8 13 25 21 32 5Z" fill="currentColor" opacity=".22"/><path d="M32 5 39 21 56 13 48 30 60 40 42 42 32 59 22 42 4 40 16 30 8 13 25 21 32 5Z"/><path d="m22 32 7 7 14-15"/></svg>;
    case "scatter": return <svg viewBox="0 0 64 64" {...common}><circle cx="32" cy="32" r="25" fill="currentColor" opacity=".2"/><circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="17"/><path d="m32 17 4 10 11 5-11 5-4 10-4-10-11-5 11-5 4-10Z"/></svg>;
    case "coin": return <svg viewBox="0 0 64 64" {...common}><circle cx="32" cy="32" r="25" fill="currentColor" opacity=".2"/><circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="18"/><path d="M39 22c-3-4-13-4-15 2-3 8 16 6 16 14-1 7-13 8-19 3m11-25v32"/></svg>;
    default: return <svg viewBox="0 0 64 64" {...common}><path d="M16 12h32M22 12v40m20-40v40M12 52h40M14 28h36M22 40h20" /><path d="m26 20 6 6 6-6m-12 20 6-6 6 6"/></svg>;
  }
}

function makeGrid(): Cell[][] {
  return Array.from({ length: 6 }, (_, reel) => Array.from({ length: 5 }, (_, row) => ({ symbol: pickSymbol(), id: reel * 5 + row })));
}

export default function CaveQueenPage() {
  const [grid, setGrid] = useState<Cell[][]>(() => makeGrid());
  const [spinning, setSpinning] = useState(false);
  const [bet, setBet] = useState(10);
  const [balance, setBalance] = useState(0);
  const [accountReady, setAccountReady] = useState(false);
  const [win, setWin] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [message, setMessage] = useState("แตะปุ่มหมุนเพื่อเริ่มการผจญภัย");
  const [round, setRound] = useState(0);
  const [multiplier, setMultiplier] = useState(0);
  // Keep the same id after an uncertain network response to prevent charging twice.
  const requestIdRef = useRef<string | null>(null);
  const [bonusFlash, setBonusFlash] = useState(false);
  const [freeSpinTotal, setFreeSpinTotal] = useState(0);
  const [showFreeSpinResult, setShowFreeSpinResult] = useState(false);
  const [showBigWin, setShowBigWin] = useState(false);
  const [freeSpinResult, setFreeSpinResult] = useState(0);
  const [publishedRules, setPublishedRules] = useState({ scatter: 4.5, wild: 6, win: 10, m3: 2, m4: 5, m5: 10, m6: 20 });
  const [soundOn, setSoundOn] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);

  function playAdventureSound(kind: "spin" | "stop" | "win" | "scatter" | "free") {
    if (!soundOn || typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current ?? (audioContextRef.current = new AudioContextClass());
      const play = () => {
        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.0001, now);
        master.gain.exponentialRampToValueAtTime(kind === "spin" ? 0.2 : 0.24, now + 0.025);
        master.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "spin" ? 0.55 : 1.0));
        master.connect(ctx.destination);
        const notes: Record<typeof kind, number[]> = {
          spin: [110, 147, 196], stop: [220, 165], win: [392, 523, 659], scatter: [110, 220, 330, 440], free: [262, 392, 523, 784],
        };
        notes[kind].forEach((frequency, index) => {
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = now + index * (kind === "spin" ? 0.085 : 0.12);
          oscillator.type = kind === "spin" ? "sawtooth" : "triangle";
          oscillator.frequency.setValueAtTime(frequency, start);
          if (kind === "spin") oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.68, start + 0.34);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.8, start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
          oscillator.connect(gain);
          gain.connect(master);
          oscillator.start(start);
          oscillator.stop(start + 0.34);
        });
      };
      if (ctx.state === "suspended") {
        void ctx.resume().then(play).catch(() => {});
      } else {
        play();
      }
    } catch {
      // Audio is optional; a browser audio restriction must never interrupt gameplay.
    }
  }

  function enableGameSound() {
    setSoundOn(true);
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current ?? (audioContextRef.current = new AudioContextClass());
      const playTestTone = () => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(523.25, now);
        oscillator.frequency.setValueAtTime(659.25, now + 0.12);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.18, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.34);
      };
      if (ctx.state === "suspended") void ctx.resume().then(playTestTone).catch(() => {});
      else playTestTone();
    } catch {
      // Keep gameplay available if the device does not support Web Audio.
    }
  }

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !authData.user) {
        setMessage("กรุณาเข้าสู่ระบบก่อนเข้าเล่นเกม");
        setAccountReady(false);
        return;
      }
      const { data, error } = await supabase.rpc("c8_cave_queen_get_status");
      if (!active) return;
      if (error || !data) {
        setMessage("โหลดเครดิตสมาชิกไม่สำเร็จ: " + (error?.message || "ไม่พบข้อมูล"));
        setAccountReady(false);
        return;
      }
      const { data: rules } = await supabase.rpc("c8_cave_queen_get_public_config");
      if (rules) setPublishedRules({
        scatter: Number(rules.scatter_probability) * 100,
        wild: Number(rules.wild_probability) * 100,
        win: Number(rules.win_probability ?? 10) * 100,
        m3: Number(rules.mult_3), m4: Number(rules.mult_4),
        m5: Number(rules.mult_5), m6: Number(rules.mult_6),
      });
      setBalance(Number(data.coins || 0));
      setFreeSpins(Number(data.spins_remaining || 0));
      if (Number(data.base_bet || 0) > 0) setBet(Number(data.base_bet));
      setAccountReady(true);
    }
    void loadAccount();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!spinning) return;
    const usedFreeSpin = freeSpins > 0;
    const timer = window.setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc("c8_cave_queen_play", {
          p_bet: bet,
          p_request_id: requestIdRef.current ?? (requestIdRef.current = crypto.randomUUID()),
        });
        if (error || !data) throw new Error(error?.message || "ไม่สามารถบันทึกผลเกมได้");
        const result = data as { reels?: number[]; payout?: number; coins_after?: number; spins_remaining?: number; free_spins_awarded?: number; multiplier?: number };
        const symbolNames: SymbolName[] = ["mask", "idol", "gem", "crown", "temple", "wild", "scatter", "coin", "letter"];
        if (!Array.isArray(result.reels) || result.reels.length !== 30) throw new Error("ข้อมูลผลเกมไม่ถูกต้อง");
        const next = Array.from({ length: 6 }, (_, reel) =>
          Array.from({ length: 5 }, (_, row) => ({
            symbol: symbolNames[Number(result.reels![reel * 5 + row]) - 1],
            id: reel * 5 + row,
          }))
        );
        if (next.some((column) => column.some((cell) => !cell.symbol))) throw new Error("ข้อมูลสัญลักษณ์ไม่ถูกต้อง");
        // The server returned a valid, persisted result; the next spin gets a fresh id.
        requestIdRef.current = null;
        const payout = Number(result.payout || 0);
        playAdventureSound(Number(result.free_spins_awarded || 0) > 0 ? "scatter" : payout > 0 ? "win" : "stop");
        const nextFreeSpins = Number(result.spins_remaining || 0);
        setGrid(next);
        setWin(payout);
        setShowBigWin(payout > 500);
        setBalance(Number(result.coins_after || 0));
        setFreeSpins(nextFreeSpins);
        setMultiplier(Number(result.multiplier ?? 0));
        if (usedFreeSpin) {
          const totalAfterSpin = freeSpinTotal + payout;
          setFreeSpinTotal(totalAfterSpin);
          if (nextFreeSpins === 0) {
            setFreeSpinResult(totalAfterSpin);
            setShowFreeSpinResult(true);
          }
        }
        if (Number(result.free_spins_awarded || 0) > 0) {
          setFreeSpinTotal(0);
          setBonusFlash(true);
          window.setTimeout(() => setBonusFlash(false), 1900);
          setMessage("SCATTER 4 ตัวขึ้นไป! ปลดล็อกฟรีสปิน 12 รอบ");
        } else {
          setMessage(payout > 0 ? `TREASURE FOUND! ชนะ ${payout.toLocaleString()}` : "ยังไม่พบชุดสัญลักษณ์ที่จ่ายรางวัล ลองใหม่อีกครั้ง");
        }
        setRound((current) => current + 1);
      } catch (error) {
        setMessage("บันทึกผลเกมไม่สำเร็จ: " + (error instanceof Error ? error.message : "กรุณาลองใหม่"));
      } finally {
        setSpinning(false);
      }
    }, 325);
    return () => window.clearTimeout(timer);
  }, [spinning, bet, freeSpins, freeSpinTotal]);

  // Automatically continue the 12 awarded demo free spins until the counter reaches zero.
  useEffect(() => {
    if (spinning || freeSpins <= 0) return;
    const timer = window.setTimeout(() => { setWin(0); setMessage("กำลังค้นหาสมบัติ..."); setSpinning(true); }, 975);
    return () => window.clearTimeout(timer);
  }, [spinning, freeSpins]);

  function spin() {
    if (!accountReady || spinning || freeSpins > 0 || showFreeSpinResult) return;
    if (freeSpins <= 0 && balance < bet) {
      setMessage("เครดิตคงเหลือไม่พอ ลดเดิมพันเพื่อเล่นต่อ");
      return;
    }
    playAdventureSound("spin");
    setWin(0);
    setShowBigWin(false);
    setMultiplier(0);
    setMessage("กำลังค้นหาสมบัติ...");
    setSpinning(true);
  }

  return (
    <main className="cq-page">
      <div className="cq-shell">
        <a className="cq-back" href="/">‹ กลับหน้าหลัก</a>
        <header className="cq-heading">
          <div className="cq-eyebrow">THE LOST TEMPLE • ADVENTURE SLOT</div>
          <h1>CAVE <span>QUEEN</span></h1>
          <p>คำสาปแห่งวิหารทองคำ</p>
        </header>

        <section className={`cq-machine ${bonusFlash ? "cq-bonus-active" : ""}`}>
          <div className="cq-machine-top">
            <span className="cq-live"><i /> LIVE PLAY</span>
            <div className="cq-ways">6 REELS <b>•</b> 5 ROWS <b>•</b> 30 SYMBOLS</div>
            <span className="cq-round">ROUND {String(round + 1).padStart(4, "0")}</span>
            <button className="cq-sound-toggle" type="button" onClick={() => { if (soundOn) setSoundOn(false); else enableGameSound(); }} aria-label={soundOn ? "ปิดเสียงเกม" : "เปิดเสียงเกม"}>{soundOn ? "♫ SOUND ON" : "♪ SOUND OFF"}</button>
          </div>
          <div className={`cq-reels ${spinning ? "is-spinning" : ""}`}>
            {grid.map((column, reel) => <div className="cq-reel-column" key={reel}>
              {column.map((cell, row) => {
                const meta = META[cell.symbol];
                return <div className={`cq-cell cq-${cell.symbol}`} key={cell.id} style={{ "--symbol-tone": meta.tone, animationDelay: `${reel * 0.055 + row * 0.025}s` } as React.CSSProperties}>
                  <div className="cq-cell-inner"><Icon type={cell.symbol} /></div>
                  <span>{meta.value}</span>
                </div>;
              })}
            </div>)}
          </div>
          {bonusFlash && <div className="cq-bonus-overlay"><div className="cq-bonus-card"><span>✦ SCATTER ✦</span><strong>SCATTER!</strong><b>12 FREE SPINS</b><small>THE TEMPLE HAS AWAKENED</small></div></div>}
          <div className="cq-round-win"><span>รอบนี้ชนะ</span><strong>+{win.toLocaleString()}</strong></div>
          {showBigWin && <div className="cq-big-win"><div className="cq-big-win-card"><span>✦ BIG WIN ✦</span><small>ยอดชนะรอบนี้</small><strong>+{win.toLocaleString()}</strong><b>เครดิต</b><button onClick={() => setShowBigWin(false)}>รับทราบ</button></div></div>}
          <div className="cq-winbar">
            <span>{message}</span>
            <strong>{win > 0 ? `+${win.toLocaleString()} เครดิต` : freeSpins > 0 ? `ฟรีสปิน ${freeSpins} รอบ` : "GOOD LUCK, EXPLORER!"}</strong>
          </div>
          <div className="cq-multiplier"><small>ADVENTURE MULTIPLIER</small><strong>×{multiplier}</strong></div>
          {showFreeSpinResult && <div className="cq-total-overlay"><div className="cq-total-card"><span>✦ FREE SPINS COMPLETE ✦</span><small>ยอดชนะรวม</small><strong>{freeSpinResult.toLocaleString()}</strong><button onClick={() => setShowFreeSpinResult(false)}>รับทราบ</button></div></div>}
          <div className="cq-controls">
            <div className="cq-wallet"><small>ยอดเงินคงเหลือ</small><strong>{balance.toLocaleString()} <em>CR</em></strong></div>
            <div className="cq-bet">
              <small>BET</small>
              <div><button onClick={() => setBet((v) => Math.max(1, v - 1))} disabled={!accountReady || spinning || freeSpins > 0}>−</button><input className="cq-bet-input" type="number" min={1} max={500000} step={1} value={bet} onChange={(e) => { const n = Number(e.target.value); if (e.target.value === "") { setBet(1); return; } setBet(Math.min(500000, Math.max(1, Math.floor(Number.isFinite(n) ? n : 1)))); }} disabled={!accountReady || spinning || freeSpins > 0} aria-label="จำนวนเครดิตเดิมพัน" /><button onClick={() => setBet((v) => Math.min(500000, v + 1))} disabled={spinning || freeSpins > 0}>+</button></div>
            </div>
            <button className="cq-spin" onClick={spin} disabled={!accountReady || spinning || freeSpins > 0 || showFreeSpinResult}>{spinning ? <span className="cq-spinner" /> : freeSpins > 0 ? <span className="cq-spinner" /> : <span>⟳</span>}</button>
            <div className="cq-free"><small>FREE SPINS</small><strong>{freeSpins}</strong>{freeSpins > 0 && <small className="cq-autoplay">AUTO PLAY</small>}</div>
          </div>
          <div className="cq-rules"><span><b>SCATTER</b> 4+ = 12 FREE SPINS</span><span><b>WILD</b> substitutes symbols</span><span>3/4/5/6 MATCH = {publishedRules.m3}×/{publishedRules.m4}×/{publishedRules.m5}×/{publishedRules.m6}×</span><span>SCATTER {publishedRules.scatter}% • WILD {publishedRules.wild}% ต่อช่อง</span><span>โอกาสออกชุดจ่ายรางวัล {publishedRules.win}% ต่อรอบ</span><span>MEMBER CREDITS</span></div>
        </section>
        <footer className="cq-footer">CAVE QUEEN <span>◆</span> A CASINO888 ORIGINAL CONCEPT</footer>
      </div>
      <style jsx>{`
        * { box-sizing: border-box; }
        .cq-page { min-height:100vh; padding:20px 14px 38px; color:#fff0cf; background:radial-gradient(ellipse at 50% 0%,#397f69 0,#173f3d 32%,#0b202b 72%,#030b13 100%); font-family:Arial,'Tahoma',sans-serif; overflow:hidden; }
        .cq-shell { max-width:760px; margin:0 auto; }
        .cq-back { color:#b9d8ca; text-decoration:none; font-size:14px; }
        .cq-heading { text-align:center; padding:22px 0 24px; }
        .cq-eyebrow { color:#8ed1bd; font:600 10px 'Cinzel',serif; letter-spacing:3px; }
        h1 { margin:7px 0 0; font:900 clamp(38px,10vw,66px)/1 Georgia,serif; letter-spacing:2px; color:#ffe08a; text-shadow:0 2px 0 #71421c,0 5px 0 #3b2918,0 10px 24px #000b; }
        h1 span { color:#f4eee0; }
        .cq-heading p { margin:7px 0 0; color:#d2b67c; letter-spacing:3px; font-size:13px; }
        .cq-machine { position:relative; overflow:hidden; padding:clamp(10px,3vw,20px); border:3px solid #d2a34f; border-radius:24px; background:linear-gradient(145deg,#1b554b 0%,#12383a 48%,#0a202a 100%); box-shadow:0 0 0 4px #352719,0 16px 34px #0009,inset 0 1px 0 #fff5,inset 0 0 22px #8ee0bd18; }
        .cq-machine-top { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:0 3px 12px; color:#d7c69d; font:600 9px 'Cinzel',serif; letter-spacing:1px; }
        .cq-live { color:#9ce3bb; white-space:nowrap; }.cq-live i { display:inline-block;width:7px;height:7px;border-radius:50%;background:#7be4a6;box-shadow:0 0 9px #7be4a6;margin-right:5px; }
        .cq-ways { color:#f0d08a; text-align:center; }.cq-ways b { color:#4ec4aa; padding:0 3px; }
        .cq-round { color:#9db8aa; white-space:nowrap; }.cq-sound-toggle { border:1px solid #b58a50;border-radius:20px;padding:5px 9px;background:#0b292d;color:#ffe09a;font:700 8px Cinzel,serif;letter-spacing:.5px;white-space:nowrap;cursor:pointer; }.cq-sound-toggle:active { transform:scale(.96); }
        .cq-reels { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:5px; padding:8px; border:2px solid #dfbd70; border-radius:14px; background:linear-gradient(145deg,#06171e,#143d39); box-shadow:inset 0 0 12px #0009,0 4px 10px #0007; }
         .cq-reel-column { min-width:0; display:grid; grid-template-rows:repeat(5,minmax(0,1fr)); gap:5px; }
        .cq-cell { position:relative; min-width:0; aspect-ratio:1/1.08; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; overflow:hidden; border:1px solid color-mix(in srgb,var(--symbol-tone),#241a13 42%); border-radius:9px; background:radial-gradient(ellipse at 32% 18%,color-mix(in srgb,var(--symbol-tone),#fff 28%),transparent 48%),linear-gradient(145deg,color-mix(in srgb,var(--symbol-tone),#fff 13%),color-mix(in srgb,var(--symbol-tone),#071b25 76%)); color:var(--symbol-tone); box-shadow:inset 0 1px 2px #ffffff55,inset 0 -7px 12px #0006,0 2px 4px #0008; }
        .cq-cell:before { content:'';position:absolute;inset:3px;border:1px solid #ffffff35;border-radius:6px;pointer-events:none;box-shadow:inset 0 0 10px #fff2; }\n        .cq-cell:after { content:'';position:absolute;top:-45%;left:-70%;width:45%;height:190%;transform:rotate(28deg);background:linear-gradient(90deg,transparent,#ffffff24,transparent);pointer-events:none; }\n        .cq-cell:hover:after {left:130%;transition:left .45s ease;}\n        .cq-cell-inner { position:relative;z-index:1; }\n        .cq-cell span { position:relative;z-index:1; }
        .cq-cell-inner { width:67%; aspect-ratio:1; }.cq-cell svg { width:100%;height:100%; }
        .cq-cell span { font:700 clamp(6px,1.7vw,10px) 'Cinzel',serif; letter-spacing:.5px; color:#fff0c9;text-shadow:0 2px 2px #000; }
        .cq-wild { background:linear-gradient(145deg,#f3d17b,#8b4a20 78%);color:#fff0a3; }.cq-scatter { background:linear-gradient(145deg,#ffe49a,#a85a1c 78%);color:#fff5c9; }
        .is-spinning .cq-reel-column { animation:cqReelFlow .58s ease-in-out infinite; will-change:transform; }
        .is-spinning .cq-reel-column:nth-child(2) { animation-delay:.07s; }
        .is-spinning .cq-reel-column:nth-child(3) { animation-delay:.14s; }
        .is-spinning .cq-reel-column:nth-child(4) { animation-delay:.21s; }
        .is-spinning .cq-reel-column:nth-child(5) { animation-delay:.28s; }
        .is-spinning .cq-reel-column:nth-child(6) { animation-delay:.35s; }
        .is-spinning .cq-cell { animation:none; }
        .cq-reels.is-spinning:after { content:'';position:absolute;pointer-events:none;inset:0;background:linear-gradient(180deg,transparent 0%,#b9f7e512 48%,transparent 100%);opacity:.7; }
        .cq-reels { position:relative; overflow:hidden; }
        @keyframes cqReelFlow { 0%,100%{transform:translateY(-3px)} 50%{transform:translateY(5px)} }
        
        @keyframes glow { from{box-shadow:inset 0 0 12px #ffdc7a55,0 0 2px #f5bd56}to{box-shadow:inset 0 0 20px #ffdc7aaa,0 0 12px #f5bd56} }
        .cq-bonus-active { outline:1px solid #ffe39a; outline-offset:-7px; }
        .cq-bonus-overlay { position:absolute; z-index:5; inset:48px 8px 100px; display:grid; place-items:center; background:#061a20ed; border-radius:14px; animation:bonusFade 1.8s ease both; }
        .cq-bonus-card { width:min(90%,360px); padding:24px 12px; text-align:center; border:2px solid #ffdc7b; border-radius:16px; background:linear-gradient(145deg,#8b4b1d,#193f3a 75%); box-shadow:0 0 35px #f6c45c99,inset 0 0 20px #fff2; animation:bonusPop .35s cubic-bezier(.2,1.5,.5,1); }
        .cq-bonus-card span { display:block; color:#ffe6a0; font:700 11px Cinzel,serif; letter-spacing:2px; }
        .cq-bonus-card strong { display:block; margin:8px 0 3px; color:#fff1b9; font:800 clamp(25px,7vw,42px) Cinzel,serif; text-shadow:0 3px #793e14,0 0 18px #ffdb76; }
        .cq-bonus-card b { display:block;margin:0 0 10px;color:#ffdc7a;font:700 17px Cinzel,serif;letter-spacing:2px;text-shadow:0 0 12px #ffcf57; }
        .cq-bonus-card small { color:#bde0c9; font:600 9px Cinzel,serif; letter-spacing:1px; }
        @keyframes bonusPop { from{transform:scale(.5) rotate(-5deg);opacity:0}to{transform:scale(1);opacity:1} }
        @keyframes bonusFade { 0%,85%{opacity:1}100%{opacity:0;pointer-events:none} }
                .cq-round-win { margin:9px 2px 0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;color:#b9d8ca;font-size:11px; }
        .cq-round-win strong { color:#ffe09a;font:700 15px 'Cinzel',serif;white-space:nowrap; }.cq-round-win small {font:500 9px 'Kanit',sans-serif;color:#a9c6b5}
        .cq-big-win { position:absolute;z-index:9;inset:0;display:grid;place-items:center;padding:18px;background:#031419f2; }
        .cq-big-win-card { width:min(96%,460px);padding:30px 16px;text-align:center;border:3px solid #ffe17c;border-radius:22px;background:radial-gradient(ellipse at top,#8b5520,#153b37 72%);box-shadow:0 0 55px #ffcf57aa,inset 0 0 28px #fff2;animation:bonusPop .4s cubic-bezier(.2,1.5,.5,1); }
        .cq-big-win-card span {display:block;color:#fff0b0;font:800 14px Cinzel,serif;letter-spacing:3px;text-shadow:0 0 16px #ffdc70}
        .cq-big-win-card small {display:block;margin:18px 0 5px;color:#d6ebd8;font-size:14px}
        .cq-big-win-card strong {display:block;color:#ffe178;font:800 clamp(48px,14vw,82px)/1.1 Cinzel,serif;text-shadow:0 4px #793b13,0 0 25px #ffd34f;overflow-wrap:anywhere}
        .cq-big-win-card b {display:block;color:#fff0c2;font:700 15px Kanit,sans-serif}
        .cq-big-win-card button {margin-top:22px;padding:10px 32px;border:1px solid #ffe49b;border-radius:24px;background:linear-gradient(#f4d77f,#bd792d);color:#35200c;font:700 14px Kanit,sans-serif;cursor:pointer}
        .cq-total-overlay { position:absolute;z-index:8;inset:0;display:grid;place-items:center;padding:18px;background:#031419f0; }
        .cq-total-card { width:min(94%,420px);padding:28px 16px;text-align:center;border:2px solid #f5d16d;border-radius:20px;background:radial-gradient(ellipse at top,#326e57,#102d32 72%);box-shadow:0 0 45px #f5c45c66,inset 0 0 25px #fff1;animation:bonusPop .45s cubic-bezier(.2,1.5,.5,1); }
        .cq-total-card span {display:block;color:#ffe7a4;font:700 11px Cinzel,serif;letter-spacing:2px}
        .cq-total-card small {display:block;margin:16px 0 4px;color:#c5e2d0;font-size:13px}
        .cq-total-card strong {display:block;color:#ffdf78;font:800 clamp(42px,12vw,68px)/1.15 Cinzel,serif;text-shadow:0 4px #744017,0 0 22px #ffcf57;overflow-wrap:anywhere}
        .cq-total-card b {display:block;color:#fff0c2;font:600 13px Kanit,sans-serif}
        .cq-total-card button {margin-top:20px;padding:9px 28px;border:1px solid #ffe49b;border-radius:24px;background:linear-gradient(#f4d77f,#bd792d);color:#35200c;font:700 14px Kanit,sans-serif;cursor:pointer}
        .cq-winbar { margin-top:5px; min-height:48px; padding:8px 12px; display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px solid #d0a75e;border-radius:8px;background:linear-gradient(90deg,#155c59,#267e72,#155c59);box-shadow:inset 0 0 12px #0005;text-align:center; }
        .cq-winbar span { font-size:clamp(9px,2.4vw,13px);color:#d8f0d9; }.cq-winbar strong { color:#ffdf87;font:700 clamp(9px,2.5vw,13px) 'Cinzel',serif; }
        .cq-multiplier { width:180px;max-width:70%;margin:12px auto 0;padding:7px 12px;text-align:center;border:2px solid #b98a43;border-radius:0 0 18px 18px;background:linear-gradient(#174943,#0a292e);box-shadow:0 4px 10px #0006; }
        .cq-multiplier small { display:block;color:#b7d4c1;font:600 8px 'Cinzel',serif;letter-spacing:1px; }.cq-multiplier strong { display:block;color:#ffdc7a;font:800 34px/1.1 'Cinzel',serif;text-shadow:0 2px #7a3c13; }
        .cq-controls { display:grid;grid-template-columns:1fr 1fr 1.2fr 1fr;align-items:center;gap:8px;margin-top:16px;padding:12px 8px;border:1px solid #b58a50;border-radius:14px;background:linear-gradient(145deg,#174c4b,#09242e); }
        .cq-wallet,.cq-free { text-align:center;min-width:0; }.cq-wallet small,.cq-free small,.cq-bet small { display:block;color:#9cc4b3;font:600 8px 'Cinzel',serif;letter-spacing:1px; }.cq-wallet strong { display:block;font-size:clamp(13px,3.4vw,20px);color:#ffe09a;white-space:nowrap; }.cq-wallet em {font:600 9px 'Cinzel',serif;color:#9bc7b3}
        .cq-bet {text-align:center}.cq-bet div {display:flex;align-items:center;justify-content:center;gap:6px;margin-top:4px}.cq-bet-input { width:74px; min-width:0; padding:3px 2px; border:1px solid #b58a50; border-radius:6px; background:#0b292d; color:#ffe09a; font:700 15px "Kanit",sans-serif; text-align:center; outline:none; } .cq-bet-input:disabled { opacity:.6; }.cq-bet button {width:25px;height:25px;border:1px solid #b58a50;border-radius:50%;background:#153a3b;color:#f7df9d;font-size:18px;line-height:1;cursor:pointer}.cq-bet button:disabled {opacity:.4}
        .cq-spin { width:clamp(60px,15vw,84px);height:clamp(60px,15vw,84px);justify-self:center;border:5px solid #f5d16d;border-radius:50%;background:radial-gradient(circle at 35% 25%,#ffdc79,#e17b22 58%,#8c3e13);box-shadow:0 5px 0 #633014,0 8px 16px #0008,inset 0 2px 5px #fff9;color:#fff2bd;font-size:52px;line-height:1;text-shadow:0 3px 3px #77320d;cursor:pointer; }.cq-spin:active {transform:translateY(3px);box-shadow:0 2px 0 #633014,0 4px 8px #0008}.cq-spin:disabled {opacity:.7}.cq-spin:not(:disabled) {animation:spinPulse 1.8s ease-in-out infinite alternate}@keyframes spinPulse {from{transform:scale(1)}to{transform:scale(1.035)}}.cq-spinner {display:inline-block;width:27px;height:27px;border:4px solid #fff8;border-top-color:#fff;border-radius:50%;animation:turn .6s linear infinite}@keyframes turn{to{transform:rotate(360deg)}}
        .cq-autoplay {display:block;color:#8ee0bb;font:600 7px Cinzel,serif;letter-spacing:1px;animation:glow 1s ease-in-out infinite alternate}.cq-free strong {display:block;font:700 22px 'Cinzel',serif;color:#ffdb7b;margin-top:2px}
        .cq-rules {display:flex;justify-content:center;flex-wrap:wrap;gap:8px 16px;padding:12px 0 0;color:#a9c6b5;font-size:10px}.cq-rules b {color:#f6ce78}
        .cq-reel-column { min-width:0; display:grid; grid-template-rows:repeat(5,minmax(0,1fr)); gap:5px; }
        .cq-footer {padding:22px 0 0;text-align:center;color:#7da99b;font:600 9px 'Cinzel',serif;letter-spacing:2px}.cq-footer span {color:#d4a64d;padding:0 6px}
        @media(max-width:440px){.cq-page{padding:14px 8px 28px}.cq-machine{padding:8px;border-width:2px}.cq-reels{gap:3px;padding:5px}.cq-controls{gap:3px;padding:10px 4px}.cq-winbar{flex-direction:column;gap:2px}.cq-machine-top{font-size:8px}.cq-ways{letter-spacing:0}}
      `}</style>
    </main>
  );
}
