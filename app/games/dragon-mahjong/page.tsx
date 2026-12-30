"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
const RESULT_VARIANTS: Record<number, string[]> = { 1:["中","🀄","🧧","🔴","🈶"], 2:["發","🪷","🐢","🍀","🌿"], 3:["萬","🏯","🪙","🟡","🌕"], 4:["筒","🔵","💧","🌊","🌀"], 5:["索","🎋","🪭","🐢","🧧"], 6:["🐉","🐲","🔥","🐉‍🟩"], 7:["金","💰","👑","✨"] , 8:["🔗"] };
const visualSymbol = (value: number, index: number, salt: number) => { const choices = RESULT_VARIANTS[value] || ["🀄"]; return choices[(index + salt) % choices.length]; };
type Tile = { symbol: string; id: number; matchKey: number; tall: number; wide: number; falling?: boolean; removed?: boolean };
const makeTile = (matchKey: number, id: number, salt = 0): Tile => ({
  symbol: visualSymbol(matchKey, id, salt), id, matchKey,
  tall: [0.78, 0.92, 1.08, 1.22, 1.34][(id * 7 + salt * 3) % 5],
  wide: [72, 80, 88, 96][(id * 5 + salt) % 4],
});
const randomGrid = (): Tile[][] => Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => makeTile(1 + Math.floor(Math.random() * 8), c * 4 + r)));
const winningIdsFor = (board: Tile[][]): number[] => {
  const hits = new Set<number>();
  for (let target = 1; target <= 5; target++) {
    const counts = board.map(col => col.filter(tile => tile.matchKey === target || tile.matchKey === 6));
    let run = 0;
    while (run < 5 && counts[run].length > 0) run++;
    if (run >= 3) {
      for (let c = 0; c < run; c++) {
        for (const tile of counts[c]) hits.add(tile.id);
      }
    }
  }
  return [...hits];
};
const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

export default function DragonMahjongPage() {
  const [grid, setGrid] = useState<Tile[][]>(() => randomGrid());
  const [balance, setBalance] = useState<number | null>(null);
  const [demoMode] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1");
  const [winProbability, setWinProbability] = useState(0.10);
  const [ready, setReady] = useState(false);
  const [bet, setBet] = useState("10");
  const [fastMode, setFastMode] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [autoCountInput, setAutoCountInput] = useState("20");
  const [autoSpinsRemaining, setAutoSpinsRemaining] = useState(0);
  const [cascadePhase, setCascadePhase] = useState<"idle" | "win" | "clear" | "drop">("idle");
  const [winningIds, setWinningIds] = useState<number[]>([]);
  const [freeSpins, setFreeSpins] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [win, setWin] = useState(0);
  const [freeTotal, setFreeTotal] = useState(0);
  const [message, setMessage] = useState("แตะปุ่มหมุนเพื่อเริ่มเกม");
  const [dragon, setDragon] = useState(false);
  const [resultOpen, setResultOpen] = useState(false);
  const [round, setRound] = useState(0);
  const requestRef = useRef<string | null>(null);
  const autoSpinsRemainingRef = useRef(0);
  const audioRef = useRef<AudioContext | null>(null);
  const musicBusRef = useRef<GainNode | null>(null);
  const sfxBusRef = useRef<GainNode | null>(null);

  // Original cinematic golden-dragon soundtrack with a strong pre-limiter mix.
  const musicTimerRef = useRef<number | null>(null);
  const musicStepRef = useRef(0);
  function ensureAudio() {
    const AudioCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    const ctx = audioRef.current ?? (audioRef.current = new AudioCtor());
    if (ctx.state === "suspended") void ctx.resume();
    if (!musicBusRef.current) {
      const bus = ctx.createGain(); const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-14, ctx.currentTime); limiter.knee.setValueAtTime(8, ctx.currentTime);
      limiter.ratio.setValueAtTime(10, ctx.currentTime); limiter.attack.setValueAtTime(0.003, ctx.currentTime);
      limiter.release.setValueAtTime(0.22, ctx.currentTime); bus.gain.setValueAtTime(3.2, ctx.currentTime);
      bus.connect(limiter); limiter.connect(ctx.destination); musicBusRef.current = bus;
    }
    if (!sfxBusRef.current) {
      const bus = ctx.createGain(); const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.setValueAtTime(-12, ctx.currentTime); limiter.knee.setValueAtTime(8, ctx.currentTime);
      limiter.ratio.setValueAtTime(8, ctx.currentTime); limiter.attack.setValueAtTime(0.002, ctx.currentTime);
      limiter.release.setValueAtTime(0.18, ctx.currentTime); bus.gain.setValueAtTime(2.1, ctx.currentTime);
      bus.connect(limiter); limiter.connect(ctx.destination); sfxBusRef.current = bus;
    }
    return ctx;
  }
  function startDragonMusic() {
    try {
      const ctx = ensureAudio();
      if (!ctx || musicTimerRef.current !== null) return;
      const bus = musicBusRef.current!;
      const beat = () => {
        const audio = audioRef.current;
        if (!audio || audio.state !== "running") return;
        const now = audio.currentTime + 0.015; const step = musicStepRef.current++ % 8;
        const drum = (frequency: number, duration: number, volume: number) => {
          const osc = audio.createOscillator(); const gain = audio.createGain();
          osc.type = "sine"; osc.frequency.setValueAtTime(frequency, now);
          osc.frequency.exponentialRampToValueAtTime(Math.max(34, frequency * 0.42), now + duration);
          gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(volume * 0.78, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          osc.connect(gain); gain.connect(bus); osc.start(now); osc.stop(now + duration + 0.02);
        };
        const chime = (frequency: number, volume: number) => {
          const osc = audio.createOscillator(); const gain = audio.createGain();
          osc.type = "triangle"; osc.frequency.setValueAtTime(frequency, now);
          gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
          osc.connect(gain); gain.connect(bus); osc.start(now); osc.stop(now + 0.15);
        };
        if ([0,3,4,7].includes(step)) drum(step === 4 ? 82 : 68, 0.24, 0.19);
        if ([0,4].includes(step)) drum(54, 0.38, 0.12);
        if ([2,6].includes(step)) drum(112, 0.13, 0.11);
        if ([1,5].includes(step)) chime(step === 1 ? 392 : 330, 0.095);
        if ([3,7].includes(step)) chime(520, 0.085);
        const melody = [146.83,174.61,196,220,196,174.61,130.81,146.83];
        if ([0,2,4,6].includes(step)) {
          const osc = audio.createOscillator(); const gain = audio.createGain(); const filter = audio.createBiquadFilter();
          osc.type = "triangle"; osc.frequency.setValueAtTime(melody[step], now);
          filter.type = "lowpass"; filter.frequency.setValueAtTime(1050, now);
          gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(0.075, now + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
          osc.connect(filter); filter.connect(gain); gain.connect(bus); osc.start(now); osc.stop(now + 0.38);
        }
      };
      beat(); musicTimerRef.current = window.setInterval(beat, 285);
    } catch { /* Audio is optional on devices that block sound. */ }
  }
  function stopDragonMusic() {
    if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current);
    musicTimerRef.current = null;
  }
  function playSound(kind: "spin" | "stop" | "win" | "free") {
    try {
      const ctx = ensureAudio(); if (!ctx) return; startDragonMusic();
      const now = ctx.currentTime; const bus = sfxBusRef.current!;
      const tone = (frequency: number, start: number, duration: number, volume: number, wave: OscillatorType = "sine", endFrequency?: number) => {
        const osc = ctx.createOscillator(); const gain = ctx.createGain();
        osc.type = wave; osc.frequency.setValueAtTime(frequency, now + start);
        if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + start + duration);
        gain.gain.setValueAtTime(0.0001, now + start); gain.gain.exponentialRampToValueAtTime(volume, now + start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
        osc.connect(gain); gain.connect(bus); osc.start(now + start); osc.stop(now + start + duration + 0.04);
      };
      if (kind === "spin") {
        tone(190,0,0.22,0.10,"triangle",95); tone(520,0.08,0.2,0.08,"sine",260);
        tone(880,0.28,0.28,0.13,"sine",620); tone(1320,0.48,0.32,0.09,"triangle",900);
      } else if (kind === "stop") {
        tone(740,0,0.28,0.14,"triangle",520); tone(1110,0.045,0.36,0.09,"sine",880);
      } else if (kind === "win") {
        [523,659,784,1047].forEach((hz,i)=>tone(hz,i*0.085,0.42,0.13,"triangle"));
        tone(1568,0.3,0.55,0.08,"sine",1175);
      } else {
        tone(72,0,0.85,0.22,"sawtooth",38); tone(110,0.04,0.75,0.14,"triangle",55);
        [130.81,164.81,196,261.63,329.63].forEach((hz,i)=>tone(hz,0.45+i*0.09,1.65,0.09,"sawtooth",hz*1.5));
        [523,659,784,1047,1319,1568].forEach((hz,i)=>tone(hz,1.05+i*0.16,1.2,0.12,"sine"));
        tone(1960,2.0,1.05,0.06,"triangle",1200);
      }
    } catch { /* Audio is optional; gameplay must continue if the device blocks sound. */ }
  }

  useEffect(() => () => {
    stopDragonMusic();
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      if (demoMode) {
        setBalance(50000);
        setWinProbability(0.10);
        setFreeSpins(0);
        setMultiplier(1);
        setBet("10");
        setMessage("โหมดทดลองฟรี · เครดิตจำลอง 50,000 · ไม่เชื่อมกระเป๋าสมาชิก");
        setReady(true);
        return;
      }
      const { data: auth } = await supabase.auth.getUser();
      if (!live) return;
      if (!auth.user) { setMessage("กรุณาเข้าสู่ระบบสมาชิกก่อนเล่น"); return; }
      const { data, error } = await supabase.rpc("c8_dragon_mahjong_get_status");
      if (!live) return;
      if (error || !data) { setMessage("โหลดบัญชีไม่สำเร็จ: " + (error?.message || "ไม่พบข้อมูล")); return; }
      setBalance(Number(data.coins || 0));
      setWinProbability(Number(data.win_probability ?? 0.10));
      setFreeSpins(Number(data.spins_remaining || 0));
      setMultiplier(Number(data.multiplier || 1));
      if (Number(data.base_bet) > 0) setBet(String(data.base_bet));
      setReady(true);
    })();
    return () => { live = false; };
  }, [demoMode]);

  useEffect(() => {
    if (!spinning) return;
    const free = freeSpins > 0;
    const duration = fastMode ? 720 : 3400;
    const timer = window.setTimeout(async () => {
      try {
        if (demoMode) {
          const amount = Number(bet);
          if (!free && (balance ?? 0) < amount) throw new Error("เครดิตทดลองไม่พอ กดเติมเครดิตทดลองแล้วเล่นต่อได้");
          const hit = Math.random() < 0.72;
          const key = 1 + Math.floor(Math.random() * 5);
          const row = Math.floor(Math.random() * 4);
          let current = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => makeTile(hit && c < 3 && r === row ? key : 1 + Math.floor(Math.random() * 7), round * 100 + c * 4 + r, round)));
          const payout = hit ? amount * (2 + Math.floor(Math.random() * 8)) : 0;
          const stages = hit ? 1 + Math.floor(Math.random() * 2) : 0;
          setGrid(current);
          for (let stage = 0; stage < stages; stage++) {
            const ids = winningIdsFor(current);
            setWinningIds(ids); setCascadePhase("win"); playSound("win");
            await wait(1350);
            setCascadePhase("clear"); await wait(1150);
            setGrid(current.map(col => col.map(tile => ids.includes(tile.id) ? { ...tile, removed: true } : tile)));
            setWinningIds([]); await wait(450);
            const next = current.map((col, c) => {
              const fill = col.filter(tile => ids.includes(tile.id)).length;
              const survivors = col.filter(tile => !ids.includes(tile.id));
              return Array.from({ length: 4 }, (_, r) => {
                if (r < fill) return { ...makeTile(1 + Math.floor(Math.random() * 5), round * 10000 + stage * 100 + c * 4 + r, stage + round + 1), falling: true };
                return survivors[r - fill] ?? makeTile(1 + Math.floor(Math.random() * 5), round * 10000 + stage * 100 + c * 4 + r, stage + round + 1);
              });
            });
            if (stage + 1 < stages) for (let c = 0; c < 3; c++) next[c][0] = { ...makeTile(key, round * 10000 + stage * 100 + c * 4, stage + 1), falling: true };
            current = next; setCascadePhase("drop"); setGrid(next);
            await wait(5000); setCascadePhase("idle");
          }
          if (!hit) { setGrid(current); setCascadePhase("idle"); setWinningIds([]); playSound("stop"); await wait(fastMode ? 500 : 900); }
          setBalance((balance ?? 0) - (free ? 0 : amount) + payout);
          setWin(payout); setRound(v => v + 1);
          setMessage(hit ? `ทดลองชนะ ${payout.toLocaleString()} เครดิต · ไม่กระทบยอดเงินจริง` : "รอบทดลองนี้ยังไม่ถูกรางวัล");
          return;
        }
        const { data, error } = await supabase.rpc("c8_dragon_mahjong_play_cascade", {
          p_bet: Number(bet),
          p_request_id: requestRef.current ?? (requestRef.current = crypto.randomUUID()),
        });
        if (error || !data) throw new Error(error?.message || "ไม่สามารถบันทึกผลได้");
        if (!Array.isArray(data.reels) || data.reels.length !== 20) throw new Error("ข้อมูลผลเกมไม่ถูกต้อง");
        requestRef.current = null;
        const finalGrid = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => makeTile(Number(data.reels[c * 4 + r]), c * 4 + r, round)));
        const initialValues = Array.isArray(data.initial_reels) && data.initial_reels.length === 20 ? data.initial_reels : data.reels;
        let currentGrid = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => makeTile(Number(initialValues[c * 4 + r]), 5000 + c * 4 + r, round)));
        const payout = Number(data.payout || 0);
        const remaining = Number(data.spins_remaining || 0);
        const cascadeFrames = Array.isArray(data.cascade_frames) ? data.cascade_frames as { reels: number[]; payout: number; stage: number }[] : [];
        if (cascadeFrames.length) {
          for (let i = 0; i < cascadeFrames.length; i++) {
            const frame = cascadeFrames[i];
            if (!Array.isArray(frame.reels) || frame.reels.length !== 20) continue;
            const ids = winningIdsFor(currentGrid);
            setGrid(currentGrid);
            setWinningIds(ids);
            setCascadePhase("win");
            playSound("win");
            await wait(1350);
            setCascadePhase("clear");
            await wait(1150);
            setGrid(currentGrid.map(col => col.map(tile => ids.includes(tile.id) ? { ...tile, removed: true } : tile)));
            setWinningIds([]);
            await wait(450);
            const landingGrid = currentGrid.map((col, c) => {
              const fill = col.filter(tile => ids.includes(tile.id)).length;
              const survivors = col.filter(tile => !ids.includes(tile.id));
              return Array.from({ length: 4 }, (_, r) => {
                if (r < fill) return { ...makeTile(Number(frame.reels[c * 4 + r]), frame.stage * 1000 + c * 4 + r, frame.stage), falling: true };
                return survivors[r - fill] ?? makeTile(Number(frame.reels[c * 4 + r]), frame.stage * 1000 + c * 4 + r, frame.stage);
              });
            });
            currentGrid = landingGrid;
            setCascadePhase("drop");
            setGrid(landingGrid);
            await wait(5000);
            setCascadePhase("idle");
          }
        } else {
          setGrid(finalGrid);
          setCascadePhase("idle");
          setWinningIds([]);
          playSound("stop");
        }
        const finalDisplayGrid = currentGrid.map((col, c) => col.map((tile, r) => {
          const finalKey = Number(data.reels[c * 4 + r]);
          return tile.matchKey === finalKey ? tile : makeTile(finalKey, 9000 + c * 4 + r, round);
        }));
        setGrid(finalDisplayGrid);
        setCascadePhase("idle");
        setWinningIds([]);
        setWin(payout);
        setBalance(Number(data.coins_after || 0));
        setFreeSpins(remaining); setMultiplier(Number(data.multiplier || 1));
        if (free) setFreeTotal(v => v + payout);
        if (Number(data.connector_count || 0) > 0) setMessage(`ตัวเชื่อม ${data.connector_count} ตัว รับโบนัส ${Number(data.connector_bonus || 0).toLocaleString()} เครดิต`);
        if (Number(data.free_spins_awarded || 0) > 0) {
          setFreeTotal(0); setDragon(true); playSound("free");
          window.setTimeout(() => setDragon(false), 2600);
          setMessage("มังกรทองปรากฏ! รับฟรีสปิน 12 รอบ");
        } else setMessage(payout > 0 ? "ยินดีด้วย! พบชุดสัญลักษณ์ที่ชนะ" : "ยังไม่ถูกรางวัล ลองหมุนอีกครั้ง");
        setRound(v => v + 1);
        if (free && remaining === 0) setResultOpen(true);
      } catch (e) {
        autoSpinsRemainingRef.current = 0;
        setAutoSpinsRemaining(0);
        setMessage("เกิดข้อผิดพลาด: " + (e instanceof Error ? e.message : "กรุณาลองใหม่"));
      } finally {
        if (!free && autoSpinsRemainingRef.current > 0) {
          autoSpinsRemainingRef.current -= 1;
          setAutoSpinsRemaining(autoSpinsRemainingRef.current);
        }
        setSpinning(false);
      }
    }, duration);
    return () => window.clearTimeout(timer);
  }, [spinning, fastMode, bet, freeSpins, demoMode]);

  useEffect(() => {
    if (spinning || freeSpins <= 0 || resultOpen) return;
    const timer = window.setTimeout(() => { playSound("spin"); setMessage("มังกรกำลังนำทางสู่รางวัล..."); setSpinning(true); }, 500);
    return () => window.clearTimeout(timer);
  }, [spinning, freeSpins, resultOpen]);

  useEffect(() => {
    if (!ready || spinning || freeSpins > 0 || resultOpen || autoSpinsRemaining <= 0) return;
    const timer = window.setTimeout(() => {
      playSound("spin");
      setWin(0);
      setMessage("วงล้อกำลังหมุนอัตโนมัติ...");
      setSpinning(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [ready, spinning, freeSpins, resultOpen, autoSpinsRemaining]);

  function startAutoSpin() {
    const count = Number(autoCountInput);
    const amount = Number(bet);
    if (!ready || spinning || freeSpins > 0 || resultOpen) return;
    if (!Number.isSafeInteger(count) || count < 1 || count > 999999) {
      setMessage("กรุณากำหนดจำนวนหมุน 1–999,999 รอบ");
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 5000) { setMessage("กรอกเบทตั้งแต่ 1 ถึง 5,000 เครดิต"); return; }
    if ((balance ?? 0) < amount) { setMessage("เครดิตคงเหลือไม่เพียงพอ"); return; }
    autoSpinsRemainingRef.current = count;
    setAutoSpinsRemaining(count);
    setMessage(`เริ่มหมุนอัตโนมัติ ${count.toLocaleString()} รอบ`);
  }

  function stopAutoSpin() {
    autoSpinsRemainingRef.current = 0;
    setAutoSpinsRemaining(0);
    setMessage("หยุดหมุนอัตโนมัติแล้ว");
  }

  function startSpin() {
    const amount = Number(bet);
    if (!ready || spinning || freeSpins > 0 || resultOpen) return;
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 5000) { setMessage("กรอกเบทตั้งแต่ 1 ถึง 5,000 เครดิต"); return; }
    if ((balance ?? 0) < amount) { setMessage("เครดิตคงเหลือไม่เพียงพอ"); return; }
    playSound("spin"); setWin(0); setMessage("วงล้อกำลังหมุน..."); setSpinning(true);
  }

  return <main className="dm-page">
    <div className="dm-wrap">
      <a className="dm-back" href="/">‹ กลับหน้าสมาชิก</a>
      <header className="dm-head"><div className="dm-kicker">GOLDEN DRAGON • 1024 WAYS</div><h1>DRAGON <span>MAHJONG</span></h1><p>มหาสมบัติมังกรทอง</p></header>
      <section className="dm-machine">
        <div className="dm-top"><span>🐉 1024 WAYS</span><b>5 REELS · 4 ROWS</b><span>ROUND {String(round + 1).padStart(4, "0")}</span></div>
        <div className={`dm-mult ${freeSpins > 0 ? "active" : ""}`}><span>FREE SPIN MULTIPLIER</span><strong>×{multiplier}</strong><small>{freeSpins > 0 ? `เหลือฟรีสปิน ${freeSpins} รอบ · เพิ่มตัวคูณอัตโนมัติ` : "ตัวคูณจะเพิ่มอัตโนมัติเมื่อเข้าฟรีสปิน"}</small></div>
        <div className={`dm-board ${spinning ? "spinning" : ""} ${fastMode ? "dm-fast" : ""} dm-cascade-${cascadePhase}`}>
          
          {grid.map((col, c) => <div className="dm-col" key={c}>{col.map((tile, r) => <div className={`dm-tile tile-symbol-${tile.matchKey} ${winningIds.includes(tile.id) ? "is-winning" : ""} ${cascadePhase === "clear" && winningIds.includes(tile.id) ? "is-clearing" : ""} ${cascadePhase === "drop" && tile.falling ? "is-dropping" : ""} ${tile.removed ? "is-cleared" : ""}`} key={tile.id} style={{ flexGrow: tile.tall, width: `${tile.wide}%`, animationDelay: `${cascadePhase === "drop" ? (c * 4 + r) * 0.18 : 0}s` }}><span className="dm-glyph">{tile.symbol}</span><i className="dm-tile-orbit" /><i className="dm-tile-flame" /></div>)}</div>)}
        </div>
        <div className="dm-win"><span>{message}</span><strong>{win.toLocaleString()} เครดิต</strong></div>
        <div className="dm-stats"><div><small>ยอดเงินคงเหลือ</small><b>{balance === null ? "—" : balance.toLocaleString()} <i>เครดิต</i></b></div><div><small>ชนะรอบนี้</small><b>{win.toLocaleString()}</b></div><div><small>ฟรีสปิน</small><b>{freeSpins}</b></div></div>
        <div className="dm-controls">
          <div className="dm-bet"><label htmlFor="bet">BET / เครดิต</label><input id="bet" type="number" min="1" max="5000" step="1" inputMode="numeric" value={bet} disabled={spinning || freeSpins > 0} onChange={e => setBet(e.target.value)} /></div>
          <button className="dm-spin" onClick={startSpin} disabled={!ready || spinning || freeSpins > 0 || resultOpen}>{spinning ? "กำลังหมุน…" : freeSpins > 0 ? "ฟรีสปินอัตโนมัติ" : "⟳ หมุน"}</button>
        </div>
        <div className="dm-auto-panel">
          <label htmlFor="dm-auto-count">หมุนอัตโนมัติ · จำนวนรอบ</label>
          <input id="dm-auto-count" type="number" min="1" max="999999" step="1" value={autoCountInput} disabled={autoSpinsRemaining > 0 || spinning} onChange={e => setAutoCountInput(e.target.value)} />
          <button type="button" onClick={autoSpinsRemaining > 0 ? stopAutoSpin : startAutoSpin} disabled={!ready || (autoSpinsRemaining <= 0 && (spinning || freeSpins > 0 || resultOpen))}>{autoSpinsRemaining > 0 ? `หยุด (${autoSpinsRemaining.toLocaleString()} รอบ)` : "เริ่มหมุนอัตโนมัติ"}</button>
        </div>
        <div className="dm-speed"><span>ความเร็วเกม</span><button type="button" className={`dm-lightning ${fastMode ? "is-fast" : ""}`} aria-label={fastMode ? "ปิดความเร็วพิเศษ" : "เปิดความเร็วพิเศษ"} aria-pressed={fastMode} title={fastMode ? "ปิดความเร็วพิเศษ" : "เปิดความเร็วพิเศษ"} onClick={() => setFastMode(v => !v)}>⚡</button><small>{fastMode ? "ความเร็วพิเศษเปิดอยู่" : "ความเร็วปกติ · จังหวะช้า"}</small></div>
        <div className="dm-rules"><span>โอกาสออกผลรอบที่จ่ายรางวัล {(winProbability * 100).toFixed(1)}%</span><span>SCATTER 4 ตัวขึ้นไป = ฟรีสปิน 12 รอบ</span><span>ตัวคูณฟรีสปิน: ×1 → ×2 → ×3 → ×5</span><span>เดิมพัน 1–5,000 เครดิต</span></div>
        {demoMode && balance !== null && balance < 5000 && <button className="dm-demo-reset" type="button" onClick={() => { setBalance(50000); setWin(0); setMessage("เติมเครดิตทดลอง 50,000 แล้ว · ไม่กระทบยอดเงินจริง"); }}>เติมเครดิตทดลอง 50,000</button>}
        {dragon && <div className="dm-dragon"><div className="dragon-art">🐉</div><strong>GOLDEN DRAGON</strong><b>12 FREE SPINS</b><small>มังกรทองนำโชค</small></div>}
        {resultOpen && <div className="dm-result"><div className="dm-result-card"><span>✦ FREE SPINS COMPLETE ✦</span><small>ยอดชนะรวมฟรีสปิน</small><strong>{freeTotal.toLocaleString()}</strong><button onClick={() => { setResultOpen(false); setFreeTotal(0); }}>รับทราบ</button></div></div>}
      </section>
      <footer>DRAGON MAHJONG 1024 <span>◆</span> CASINO888</footer>
    </div>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=Kanit:wght@400;500;600;700;800&family=Cinzel:wght@600;700;800&display=swap');
      *{box-sizing:border-box}.dm-page{min-height:100vh;padding:18px 10px 36px;color:#fff1c8;background:radial-gradient(ellipse at 50% 8%,#693c20,#301a20 45%,#100e19 100%);font-family:Kanit,Arial,sans-serif}.dm-wrap{max-width:620px;margin:auto}.dm-back{color:#e8c98b;text-decoration:none;font-size:14px}.dm-head{text-align:center;padding:16px 0 18px}.dm-kicker{font:700 10px Cinzel,serif;letter-spacing:3px;color:#e8bd62}.dm-head h1{margin:5px 0;font:800 clamp(32px,8vw,54px)/1 Cinzel,serif;color:#ffe18b;text-shadow:0 3px #783a18,0 0 18px #ffcf6580}.dm-head h1 span{color:#fff4d8}.dm-head p{margin:7px 0;color:#e5b976;letter-spacing:3px}.dm-machine{position:relative;overflow:hidden;padding:12px;border:3px solid #d7a84e;border-radius:22px;background:linear-gradient(145deg,#6a321c,#341e23 50%,#1a2423);box-shadow:0 0 0 4px #402319,0 18px 45px #000b,inset 0 0 25px #ffd16a22}.dm-top{display:flex;justify-content:space-between;gap:6px;align-items:center;color:#ffe3a1;font:700 9px Cinzel,serif;padding:1px 3px 10px}.dm-top b{color:#fff1cc}.dm-mult{text-align:center;padding:8px 4px 9px;border-radius:10px;background:linear-gradient(90deg,#4a241b,#9a4a20,#4a241b);border:1px solid #d5a14b;margin-bottom:10px}.dm-mult span,.dm-mult small{display:block;font:700 8px Cinzel,serif;letter-spacing:1.3px;color:#f4d69a}.dm-mult strong{display:block;font:800 34px/1.1 Cinzel,serif;color:#ffe178;text-shadow:0 2px #75320d}.dm-mult small{font:500 10px Kanit,sans-serif;letter-spacing:0}.dm-mult.active{box-shadow:0 0 18px #ffce55a8;animation:pulse 1s infinite alternate}.dm-board{height:clamp(340px,105vw,500px);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;padding:7px;border:2px solid #d5a34e;border-radius:12px;background:linear-gradient(135deg,#143e2b,#276337,#143b2b);box-shadow:inset 0 0 18px #000b}.dm-col{display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;min-height:0}
      .dm-board{position:relative;overflow:hidden}.dm-cascade-win .dm-tile.is-winning{animation:dmBlockWin 1.2s ease-in-out both;z-index:2}.dm-cascade-clear .dm-tile.is-clearing{animation:dmBlockClear 1.15s cubic-bezier(.22,.68,.28,1) both;z-index:3}.dm-cascade-drop .dm-tile.is-dropping{animation:dmBlockFall 1.35s cubic-bezier(.16,.58,.22,1) both}.dm-tile{min-height:0;flex-basis:0;align-self:center;display:grid;place-items:center;position:relative;overflow:hidden;border-radius:12px;border:2px solid #f7df9b;background:radial-gradient(ellipse at 28% 18%,#fff8d7 0%,#e8b85d 22%,#8a4b1d 72%,#32160e 100%);box-shadow:inset 0 3px 7px #fff9,inset 0 -8px 12px #27100bbb,0 3px 0 #3b1b0d,0 6px 12px #000b,0 0 13px #e5ad4b55;isolation:isolate;transform:translateZ(0)}.dm-tile:before{content:"";position:absolute;inset:-30%;z-index:-1;background:conic-gradient(from 0deg,transparent 0 22%,#fff6b8aa 26%,transparent 31% 55%,#ff7b2d88 62%,transparent 70%);animation:dragonRune 5s linear infinite}.dm-tile:after{content:"";position:absolute;inset:4px;border:1px solid #fff7c5aa;border-radius:8px;box-shadow:inset 0 0 14px #fff5,0 0 8px #ffd66a44;pointer-events:none}.dm-glyph{position:relative;z-index:2;font-family:Kanit,Arial,sans-serif;font-size:clamp(27px,7vw,54px);font-weight:800;line-height:1;text-shadow:0 2px 0 #fff8,0 5px 6px #210d0b,0 0 16px #ffd87b;filter:drop-shadow(0 0 7px #ffcf69);animation:dragonGlyph 3.4s ease-in-out infinite}.dm-tile-orbit{position:absolute;z-index:1;width:60%;height:60%;border:1px solid #fff1a988;border-radius:50%;box-shadow:0 0 12px #ffca55aa,inset 0 0 12px #ffca5566;animation:dragonOrbit 3s linear infinite;pointer-events:none}.dm-tile-flame{position:absolute;z-index:1;bottom:-35%;left:15%;width:70%;height:75%;border-radius:50%;background:radial-gradient(ellipse,#ffdc69aa 0%,#ff7c1d55 35%,transparent 70%);filter:blur(5px);animation:dragonFlame 1.8s ease-in-out infinite alternate;pointer-events:none}.dm-tile:nth-child(2n) .dm-glyph{animation-delay:-1.1s}.dm-tile:nth-child(3n) .dm-tile-orbit{animation-direction:reverse}.dm-board:not(.spinning) .dm-tile{animation:tileFloat 3.2s ease-in-out infinite}.dm-tile.is-winning{box-shadow:0 0 22px #ffe477,0 0 40px #ff8c24,inset 0 0 20px #fff9}.dm-tile.is-clearing{pointer-events:none}.dm-tile.is-cleared{opacity:0;transform:scale(.08);pointer-events:none}.dm-cascade-drop .dm-tile{opacity:1}.dm-tile:active{transform:translateY(2px) scale(.97)}@keyframes dmReelScroll{0%{transform:translateY(-130%);opacity:.15}50%{transform:translateY(0);opacity:1}100%{transform:translateY(130%);opacity:.15}}@keyframes dragonRune{to{transform:rotate(360deg)}}@keyframes dragonGlyph{0%,100%{transform:translateY(0) scale(1);filter:drop-shadow(0 0 6px #ffcf69)}50%{transform:translateY(-3px) scale(1.07);filter:drop-shadow(0 0 13px #fff0a3)}}@keyframes dragonOrbit{to{transform:rotate(360deg) scale(.9)}}@keyframes dragonFlame{from{transform:scale(.7) translateY(5px);opacity:.4}to{transform:scale(1.15) translateY(-8px);opacity:.9}}@keyframes dmBlockWin{0%,100%{transform:scale(1);filter:brightness(1)}40%{transform:scale(1.1);filter:brightness(1.9) saturate(1.5)}}@keyframes dmBlockClear{0%{opacity:1;transform:scale(1);filter:brightness(1.7)}45%{opacity:.9;transform:scale(1.08);filter:brightness(2.2)}100%{opacity:0;transform:scale(.08) rotate(22deg);filter:brightness(.5)}}@keyframes dmBlockFall{0%{transform:translateY(-180%);opacity:0;filter:brightness(1.7)}48%{opacity:.65}78%{transform:translateY(8%);opacity:1}91%{transform:translateY(-2%)}100%{transform:translateY(0);opacity:1;filter:brightness(1)}}.tile-symbol-0{background:linear-gradient(145deg,#fff0e7 0%,#ffaaa3 15%,#e43c43 58%,#8d172c 100%);border-color:#ffd4ae;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #6b0b2d88,0 3px 0 #74192b,0 7px 10px #000a,0 0 13px #ff7c7c55}.tile-symbol-0 span{color:#fff8e8;text-shadow:0 2px #9d1520,0 0 12px #fff}.tile-symbol-1{background:linear-gradient(145deg,#effff4 0%,#b8ffd2 15%,#16a66b 58%,#07583f 100%);border-color:#b9ffdc;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #03402e99,0 3px 0 #064a39,0 7px 10px #000a,0 0 13px #5affb155}.tile-symbol-1 span{color:#f3fff5;text-shadow:0 2px #07583f,0 0 12px #c7ffde}.tile-symbol-2{background:linear-gradient(145deg,#fff5ff 0%,#d8c0ff 15%,#8752e8 58%,#49228c 100%);border-color:#e9d9ff;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #32105f99,0 3px 0 #48217d,0 7px 10px #000a,0 0 13px #c18aff66}.tile-symbol-2 span{color:#fff5ff;text-shadow:0 2px #51218c,0 0 12px #e8cfff}.tile-symbol-3{background:linear-gradient(145deg,#f1fcff 0%,#b9e9ff 15%,#258bd8 58%,#174a91 100%);border-color:#c9f1ff;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #103a7799,0 3px 0 #164477,0 7px 10px #000a,0 0 13px #70d7ff66}.tile-symbol-3 span{color:#f5fdff;text-shadow:0 2px #164b91,0 0 12px #d5f5ff}.tile-symbol-4{background:linear-gradient(145deg,#fffce5 0%,#fff0a5 15%,#e5a42d 58%,#a64a12 100%);border-color:#fff0b6;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #71320c99,0 3px 0 #88420f,0 7px 10px #000a,0 0 13px #ffd45c77}.tile-symbol-4 span{color:#fffdf0;text-shadow:0 2px #9d4a10,0 0 12px #fff0a5}.tile-symbol-5{background:radial-gradient(circle at 35% 25%,#fffbd1 0%,#fff5a5 18%,#ef8e19 58%,#8e260e 100%);border:2px solid #ffe48b;box-shadow:inset 0 5px 9px #fff,inset 0 -7px 12px #78210caa,0 4px 0 #78320d,0 8px 14px #000c,0 0 22px #ff9d21}.tile-symbol-5 span{font-size:clamp(38px,10vw,64px);filter:drop-shadow(0 0 8px #ffdf58)}.tile-symbol-6{background:linear-gradient(145deg,#fffde1 0%,#fff7bd 15%,#f1c34e 58%,#a66b16 100%);border-color:#fff0a3;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #75450c99,0 3px 0 #895817,0 7px 10px #000a,0 0 13px #ffdf6b77}.tile-symbol-6 span{color:#8a3c12;text-shadow:0 1px #fff,0 3px 4px #6b3700}.tile-symbol-7 span,.tile-symbol-8 span,.tile-symbol-9 span,.tile-symbol-10 span,.tile-symbol-11 span,.tile-symbol-12 span,.tile-symbol-13 span{color:#fff2c7;text-shadow:0 2px 4px #6b3500,0 0 10px #ffe08a}.dm-board.spinning .dm-tile{animation:dmReelScroll .34s linear infinite;filter:blur(1.4px) brightness(1.25)}.dm-board.spinning.dm-fast .dm-tile{animation-duration:.12s}.spinning .dm-col:nth-child(2){animation-delay:.06s}.spinning .dm-col:nth-child(3){animation-delay:.12s}.spinning .dm-col:nth-child(4){animation-delay:.18s}.spinning .dm-col:nth-child(5){animation-delay:.24s}@keyframes tileFloat{0%,100%{translate:0 0}50%{translate:0 -3px}}@keyframes tileShine{0%,65%,100%{left:-65%;opacity:0}72%{opacity:.8}88%{left:130%;opacity:0}}@keyframes tileFall{0%{transform:translateY(-210%);filter:none;opacity:0}42%{opacity:.45;filter:none}72%{opacity:.9;filter:none}88%{transform:translateY(5%);opacity:1;filter:none}95%{transform:translateY(-1%)}100%{transform:translateY(0);opacity:1;filter:none}}@keyframes pulse{to{box-shadow:0 0 28px #ffcf77}}.dm-win{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:10px 2px;padding:10px 12px;border:1px solid #d6a84f;border-radius:9px;background:linear-gradient(90deg,#651e19,#a8321f,#651e19);font-size:11px}.dm-win span{color:#ffe8b1}.dm-win strong{color:#ffdf77;white-space:nowrap}.dm-stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}.dm-stats div{text-align:center;padding:9px 3px;border-radius:8px;background:#160f18aa;border:1px solid #9d703d}.dm-stats small{display:block;color:#d6b77c;font-size:9px}.dm-stats b{display:block;color:#ffe18c;font-size:clamp(12px,3.2vw,17px);overflow-wrap:anywhere}.dm-stats i{font:500 8px Kanit,sans-serif;color:#e3c99a}.dm-controls{display:grid;grid-template-columns:1fr 1.2fr;gap:10px;align-items:end;margin-top:13px}.dm-bet label{display:block;color:#f0d49a;font-size:11px;margin-bottom:5px}.dm-bet input{width:100%;height:48px;border:1px solid #d5a34e;border-radius:9px;padding:0 12px;background:#21171b;color:#ffe7a7;font:700 20px Kanit,sans-serif}.dm-spin{height:54px;border:2px solid #ffe28b;border-radius:30px;background:radial-gradient(circle at 35% 20%,#ffe99b,#d78a25 62%,#773b17);color:#40200b;font:800 18px Kanit,sans-serif;box-shadow:0 5px #5d2b12,0 8px 14px #0008;cursor:pointer}.dm-spin:disabled{opacity:.65}.dm-auto-panel{display:grid;grid-template-columns:1fr 92px 1.2fr;align-items:center;gap:8px;margin-top:10px;padding:9px;border:1px solid #9d703d;border-radius:10px;background:#190f18aa}.dm-auto-panel label{font-size:11px;color:#f1d59a}.dm-auto-panel input{width:100%;min-width:0;height:38px;padding:0 7px;border:1px solid #9d703d;border-radius:8px;background:#21171b;color:#ffe7a7;text-align:center;font:700 15px Kanit,sans-serif}.dm-auto-panel button{min-height:38px;border:1px solid #ffe28b;border-radius:9px;background:linear-gradient(135deg,#f3d47e,#bd792d);color:#35200c;font:700 12px Kanit,sans-serif}.dm-auto-panel button:disabled{opacity:.55}.dm-demo-ribbon{margin:0 0 9px;padding:8px 10px;text-align:center;border:1px solid #ffe28b;border-radius:9px;background:linear-gradient(90deg,#4b2615,#986020,#4b2615);color:#fff0b4;font:700 11px Kanit,sans-serif;box-shadow:0 0 12px #e8b94a44}.dm-demo-reset{display:block;width:100%;margin-top:10px;padding:10px;border:1px solid #ffe28b;border-radius:10px;background:linear-gradient(135deg,#f3d47e,#bd792d);color:#35200c;font:800 13px Kanit,sans-serif}.dm-speed{margin-top:15px;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:10px;background:#190f18aa;border:1px solid #9d703d;color:#f1d59a;font-size:12px}.dm-speed small{font-size:10px;color:#d8bd87}.dm-lightning{width:52px;height:48px;border:1px solid #9c793e;border-radius:13px;background:linear-gradient(145deg,#29202a,#100d14);color:#8e8a82;font-size:30px;line-height:1;text-shadow:none;cursor:pointer;transition:all .2s}.dm-lightning.is-fast{color:#fff39a;border-color:#ffe477;background:linear-gradient(145deg,#ffe28a,#c66b17);text-shadow:0 0 12px #fff,0 0 22px #ffb12c;box-shadow:0 0 18px #ffc34caa,inset 0 0 8px #fff9;transform:scale(1.04)}.dm-rules{display:flex;justify-content:center;flex-wrap:wrap;gap:6px 14px;padding:12px 0 2px;color:#e0c18a;font-size:10px}.dm-dragon{position:absolute;z-index:5;inset:70px 8px 85px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#1a100bd9;backdrop-filter:blur(3px);border-radius:15px;animation:dragonPass 2.6s ease both}.dragon-art{font-size:clamp(90px,24vw,150px);filter:drop-shadow(0 0 22px #ffb52b);animation:dragonFly 2.6s ease both}.dm-dragon strong{font:800 clamp(22px,6vw,34px) Cinzel,serif;color:#ffe17e;text-shadow:0 3px #8e3611}.dm-dragon b{margin-top:5px;color:#fff0ba;font:800 19px Cinzel,serif}.dm-dragon small{color:#f4c879}@keyframes dragonFly{0%{transform:translate(-130vw,40px) scale(.55) rotate(-15deg);opacity:0}30%{opacity:1}65%{transform:translate(0,-10px) scale(1.1)}100%{transform:translate(130vw,-30px) scale(.65);opacity:0}}@keyframes dragonPass{0%,100%{opacity:0}15%,80%{opacity:1}}.dm-result{position:absolute;z-index:8;inset:0;display:grid;place-items:center;padding:15px;background:#100b0de8;backdrop-filter:blur(5px)}.dm-result-card{width:95%;padding:28px 12px;text-align:center;border:2px solid #f7d66d;border-radius:18px;background:linear-gradient(145deg,#71371b,#2d3022);box-shadow:0 0 35px #f5c45c77}.dm-result-card span{display:block;color:#ffe7a4;font:700 10px Cinzel,serif;letter-spacing:2px}.dm-result-card small{display:block;margin:14px 0 3px;color:#f3d6a0}.dm-result-card strong{display:block;color:#ffdf78;font:800 clamp(40px,12vw,64px) Cinzel,serif;overflow-wrap:anywhere}.dm-result-card button{margin-top:18px;padding:9px 28px;border:1px solid #ffe49b;border-radius:24px;background:linear-gradient(#f4d77f,#bd792d);color:#35200c;font:700 14px Kanit,sans-serif}footer{text-align:center;padding:18px;color:#bd9d6a;font:700 9px Cinzel,serif;letter-spacing:2px}footer span{color:#f5cf68;padding:0 6px}@media(max-width:390px){.dm-machine{padding:8px}.dm-board{gap:3px;padding:5px}.dm-col{gap:3px}.dm-glyph{font-size:clamp(21px,6.5vw,31px)}.dm-win{flex-direction:column;gap:2px}.dm-auto-panel{grid-template-columns:1fr 78px}.dm-auto-panel button{grid-column:1/-1}.dm-top{font-size:8px}}
    `}</style>
  </main>;
}
