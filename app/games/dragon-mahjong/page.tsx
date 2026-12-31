"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
const SYMBOLS = ["中","🀄","🧧","🔴","🈶","發","🪷","🐢","🍀","🌿","萬","🏯","🪙","🟡","🌕","筒","🔵","💧","🌊","🌀","索","🐢","🎋","🪭","🐉","🐲","🔥","🐉‍🟩","金","💰","👑","✨","🔗"] as const;
const RESULT_VARIANTS: Record<number, string[]> = { 1:["中","🀄","🧧","🔴","🈶"], 2:["發","🪷","🐢","🍀","🌿"], 3:["萬","🏯","🪙","🟡","🌕"], 4:["筒","🔵","💧","🌊","🌀"], 5:["索","🎋","🪭","🐢","🧧"], 6:["🐉","🐲","🔥","🐉‍🟩"], 7:["金","💰","👑","✨"] , 8:["🔗"] };
const visualSymbol = (value: number, index: number, salt: number) => { const choices = RESULT_VARIANTS[value] || ["🀄"]; return choices[(index + salt) % choices.length]; };
type Tile = { symbol: string; id: number; code?: number };
const randomGrid = (): Tile[][] => { let scatterCount = 0; return Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => { let code = Math.floor(Math.random() * 8) + 1; if (code === 6) { if (scatterCount >= 4) code = Math.floor(Math.random() * 5) + 1; else scatterCount++; } const index = c * 4 + r; return { symbol: visualSymbol(code, index, Math.floor(Math.random() * 7)), id: index, code }; })); };
const winningPositions = (reels: number[]) => {
  const marked = new Set<number>();
  for (let target = 1; target <= 5; target++) {
    let run = 0;
    for (let col = 0; col < 5; col++) {
      let count = 0;
      for (let row = 0; row < 4; row++) {
        const symbol = reels[col * 4 + row];
        if (symbol === target || symbol === 6) count++;
      }
      if (count === 0) break;
      run++;
    }
    if (run >= 3) {
      for (let col = 0; col < run; col++) {
        for (let row = 0; row < 4; row++) {
          const symbol = reels[col * 4 + row];
          if (symbol === target || symbol === 6) marked.add(col * 4 + row);
        }
      }
    }
  }
  return [...marked];
};

export default function DragonMahjongPage() {
  const [grid, setGrid] = useState<Tile[][]>(() => randomGrid());
  const [balance, setBalance] = useState<number | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [winProbability, setWinProbability] = useState(0.10);
  const [ready, setReady] = useState(false);
  const [bet, setBet] = useState("10");
  const [speed, setSpeed] = useState(1);
  const [musicVolume, setMusicVolume] = useState(180);
  const [lightningMode, setLightningMode] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [autoCountInput, setAutoCountInput] = useState("20");
  const [autoSpinsRemaining, setAutoSpinsRemaining] = useState(0);
  const [cascadePhase, setCascadePhase] = useState<"idle" | "win" | "clear" | "drop">("idle");
  const [winningTileIds, setWinningTileIds] = useState<number[]>([]);
  const [droppingTileIds, setDroppingTileIds] = useState<number[]>([]);
  const [tileMultiplier, setTileMultiplier] = useState(0);
  const [multiplierIndex, setMultiplierIndex] = useState(-1);
  const [lastMultiplierRound, setLastMultiplierRound] = useState(-100);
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
  const musicTimerRef = useRef<number | null>(null);
  const musicNodesRef = useRef<OscillatorNode[]>([]);
  const audioCompressorRef = useRef<DynamicsCompressorNode | null>(null);

  function playSound(kind: "spin" | "stop" | "win" | "free") {
    try {
      const AudioCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = audioRef.current ?? (audioRef.current = new AudioCtor());
      if (ctx.state === "suspended") void ctx.resume();
      if (!audioCompressorRef.current) {
        const compressor = ctx.createDynamicsCompressor(); compressor.threshold.value = -20; compressor.knee.value = 18; compressor.ratio.value = 8; compressor.attack.value = 0.004; compressor.release.value = 0.18; compressor.connect(ctx.destination); audioCompressorRef.current = compressor;
      }
      const now = ctx.currentTime;
      const tone = (frequency: number, start: number, duration: number, volume: number, wave: OscillatorType = "sine", endFrequency?: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(frequency, now + start);
        if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + start + duration);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.exponentialRampToValueAtTime(volume * 1.25, now + start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
        osc.connect(gain); gain.connect(audioCompressorRef.current ?? ctx.destination);
        osc.start(now + start); osc.stop(now + start + duration + 0.04);
      };
      if (kind === "spin") {
        tone(190, 0, 0.22, 0.055, "triangle", 95);
        tone(520, 0.08, 0.2, 0.035, "sine", 260);
        tone(880, 0.28, 0.28, 0.07, "sine", 620);
        tone(1320, 0.48, 0.32, 0.045, "triangle", 900);
      } else if (kind === "stop") {
        tone(740, 0, 0.28, 0.08, "triangle", 520);
        tone(1110, 0.045, 0.36, 0.045, "sine", 880);
      } else if (kind === "win") {
        [523, 659, 784, 1047].forEach((hz, i) => tone(hz, i * 0.085, 0.42, 0.07, "triangle"));
        tone(1568, 0.3, 0.55, 0.035, "sine", 1175);
      } else {
        // Grand golden-dragon free-spin fanfare: impact, rising brass-like chord and bell cascade.
        tone(72, 0, 0.85, 0.16, "sawtooth", 38);
        tone(110, 0.04, 0.75, 0.09, "triangle", 55);
        [130.81, 164.81, 196, 261.63, 329.63].forEach((hz, i) => tone(hz, 0.45 + i * 0.09, 1.65, 0.055, "sawtooth", hz * 1.5));
        [523, 659, 784, 1047, 1319, 1568].forEach((hz, i) => tone(hz, 1.05 + i * 0.16, 1.2, 0.075, "sine"));
        tone(1960, 2.0, 1.05, 0.035, "triangle", 1200);
      }
    } catch { /* Audio is optional; gameplay must continue if the device blocks sound. */ }
  }

  function startBackgroundMusic() {
    try {
      const AudioCtor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = audioRef.current ?? (audioRef.current = new AudioCtor());
      // Resume the audio context from the user's tap before starting the music clock.
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
      if (musicTimerRef.current !== null) return;
      if (!audioCompressorRef.current) {
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -18; compressor.knee.value = 18; compressor.ratio.value = 4;
        compressor.attack.value = 0.012; compressor.release.value = 0.28;
        compressor.connect(ctx.destination); audioCompressorRef.current = compressor;
      }
      // New original dragon-war theme: minor-pentatonic melody, bowed pulse and
      // taiko-style low hits. This is a new phrase and arrangement, not a sped-up loop.
      const master = ctx.createGain();
      master.gain.value = Math.min(2, musicVolume / 100);
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass"; filter.frequency.value = 2600; filter.Q.value = 0.65;
      master.connect(filter); filter.connect(audioCompressorRef.current);
      const melody = [110,146.83,164.81,220,246.94,220,164.81,146.83,130.81,164.81,220,261.63,293.66,261.63,220,164.81];
      const bass = [73.42,73.42,98,98,65.41,65.41,87.31,87.31];
      let beat = 0;
      const voice = (hz: number, duration: number, level: number, wave: OscillatorType, end?: number, pan = 0) => {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator(), env = ctx.createGain(), panner = ctx.createStereoPanner();
        osc.type = wave; osc.frequency.setValueAtTime(hz,t);
        if (end) osc.frequency.exponentialRampToValueAtTime(end,t+duration);
        env.gain.setValueAtTime(0.0001,t);
        env.gain.exponentialRampToValueAtTime(level,t+0.018);
        env.gain.exponentialRampToValueAtTime(0.0001,t+duration);
        panner.pan.value = pan;
        osc.connect(env); env.connect(panner); panner.connect(master);
        osc.start(t); osc.stop(t+duration+0.04);
      };
      const padA = ctx.createOscillator(), padB = ctx.createOscillator(), padGain = ctx.createGain();
      padA.type = "triangle"; padB.type = "sine";
      padA.frequency.value = 73.42; padB.frequency.value = 110;
      padGain.gain.value = 0.035;
      padA.connect(padGain); padB.connect(padGain); padGain.connect(master);
      padA.start(); padB.start(); musicNodesRef.current = [padA,padB];
      musicTimerRef.current = window.setInterval(() => {
        // Mobile browsers may finish resuming AudioContext after the first tap.
        if (ctx.state === "suspended") { void ctx.resume().catch(() => {}); return; }
        if (ctx.state !== "running") return;
        const n = beat % melody.length;
        // A new rising/falling motif with a plucked-string attack and warm sustain.
        voice(melody[n],0.24,0.19,"sawtooth",undefined,n%2===0?-0.18:0.18);
        voice(melody[n]*2,0.12,0.055,"triangle",undefined,n%2===0?0.2:-0.2);
        if (beat % 2 === 0) {
          const root = bass[(beat/2)%bass.length];
          voice(root,0.32,0.22,"sawtooth",root*0.58);
          voice(root*2,0.18,0.065,"triangle");
          padA.frequency.setTargetAtTime(root,ctx.currentTime,0.08);
          padB.frequency.setTargetAtTime(root*1.5,ctx.currentTime,0.08);
        }
        // Deep taiko-like impacts and restrained bronze-gong accents.
        if (beat % 4 === 0) {
          voice(118,0.2,0.24,"sawtooth",42);
          voice(587.33,0.55,0.065,"triangle",440);
        } else if (beat % 4 === 2) voice(92,0.13,0.13,"sawtooth",55);
        if (beat % 16 === 15) {
          voice(880,0.65,0.08,"triangle",659);
          voice(1108.73,0.42,0.05,"triangle",880);
        }
        beat += 1;
      },285);
    } catch { /* Audio is optional; gameplay must continue if the device blocks sound. */ }
  }
  function stopBackgroundMusic() {
    if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current);
    musicTimerRef.current = null;
    for (const node of musicNodesRef.current) { try { node.stop(); } catch {} }
    musicNodesRef.current = [];
  }

  useEffect(() => () => { stopBackgroundMusic(); }, []);

  useEffect(() => {
    let live = true;
    // Isolated visual/gameplay sandbox: never calls wallet RPCs or changes member balances.
    const params = new URLSearchParams(window.location.search);
    if (params.get("test") === "1") {
      setTestMode(true);
      setBalance(100000);
      setReady(true);
      setMessage("โหมดทดสอบ: เครดิตจำลอง 100,000 ไม่เกี่ยวกับยอดเงินจริง");
      return () => { live = false; };
    }
    (async () => {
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
  }, []);

  useEffect(() => {
    if (!spinning) return;
    const free = freeSpins > 0;
    const duration = lightningMode ? 180 : Math.max(420, 1050 / speed);
    const timer = window.setTimeout(async () => {
      try {
        if (testMode) {
          const mockBet = free ? 0 : Number(bet);
          // Keep test wins occasional and make the displayed board agree with the payout.
          const didWin = Math.random() < Math.max(0, Math.min(0.08, winProbability));
          let mockGrid = randomGrid();
          if (didWin) {
            const cells = mockGrid.map(col => col.map(tile => ({ ...tile })));
            for (let c = 0; c < 3; c++) cells[c][0] = { symbol: visualSymbol(1, c * 4, round + 1), id: c * 4, code: 1 };
            mockGrid = cells;
          } else {
            let attempts = 0;
            while (winningPositions(mockGrid.flat().map(tile => Number(tile.code))).length > 0 && attempts < 100) {
              mockGrid = randomGrid();
              attempts++;
            }
          }
          const mockWinning = didWin ? winningPositions(mockGrid.flat().map(tile => Number(tile.code))) : [];
          const multiplierAllowed = round - lastMultiplierRound >= 12;
          const mockMultiplierIndex = multiplierAllowed && Math.random() < 0.02 ? Math.floor(Math.random() * 20) : -1;
          if (mockMultiplierIndex >= 0) setLastMultiplierRound(round);
          const mockTileMultiplier = mockMultiplierIndex >= 0 ? [2, 4, 6, 8, 10][Math.floor(Math.random() * 5)] : 0;
          const baseMockPayout = didWin ? mockBet * (2 + Math.floor(Math.random() * 5)) : 0;
          const mockPayout = baseMockPayout > 0 && mockTileMultiplier > 0 ? baseMockPayout * mockTileMultiplier : baseMockPayout;
          setMultiplierIndex(mockMultiplierIndex);
          setTileMultiplier(mockTileMultiplier);
          setGrid(mockGrid);
          if (mockWinning.length > 0) {
            setWinningTileIds(mockWinning);
            setCascadePhase("win");
            await new Promise(resolve => window.setTimeout(resolve, 700));
            setCascadePhase("clear");
            await new Promise(resolve => window.setTimeout(resolve, 450));
            // Only winning cells disappear; every other tile stays visible.
            setGrid(current => current.map((col, c) => col.map((tile, r) =>
              mockWinning.includes(c * 4 + r) ? { ...tile, symbol: "", code: 0 } : tile
            )));
            setWinningTileIds([]);
            setCascadePhase("idle");
            await new Promise(resolve => window.setTimeout(resolve, 400));
            const replacements = mockGrid.map((col, c) => col.map((tile, r) =>
              mockWinning.includes(c * 4 + r) ? { ...tile, id: 1000 + c * 4 + r } : grid[c][r]
            ));
            setGrid(replacements);
            setDroppingTileIds(mockWinning);
            setCascadePhase("drop");
            await new Promise(resolve => window.setTimeout(resolve, 1450));
            setDroppingTileIds([]);
            setCascadePhase("idle");
          } else {
            setWinningTileIds([]);
            setCascadePhase("idle");
          }
          setWin(mockPayout);
          setBalance(current => Math.max(0, (current ?? 100000) - mockBet) + mockPayout);
          playSound(mockPayout > 0 ? "win" : "stop");
          setMessage("โหมดทดสอบเท่านั้น · ผลจำลอง ไม่กระทบกระเป๋าสมาชิก");
          setRound(v => v + 1);
          return;
        }
        const { data, error } = await supabase.rpc("c8_dragon_mahjong_play_cascade", {
          p_bet: Number(bet),
          p_request_id: requestRef.current ?? (requestRef.current = crypto.randomUUID()),
        });
        if (error || !data) throw new Error(error?.message || "ไม่สามารถบันทึกผลได้");
        if (!Array.isArray(data.reels) || data.reels.length !== 20) throw new Error("ข้อมูลผลเกมไม่ถูกต้อง");
        requestRef.current = null;
        const names = ["中", "發", "萬", "筒", "索", "🐉", "金", "🔗"];
        const next = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => ({
          symbol: visualSymbol(Number(data.reels[c * 4 + r]), c * 4 + r, round), id: c * 4 + r, code: Number(data.reels[c * 4 + r]),
        })));
        const payout = Number(data.payout || 0);
        setMultiplierIndex(Number(data.multiplier_index ?? -1));
        setTileMultiplier(Number(data.tile_multiplier || 0));
        setWinningTileIds(winningPositions(data.reels.map(Number)));
        const remaining = Number(data.spins_remaining || 0);
        const cascadeFrames = Array.isArray(data.cascade_frames) ? data.cascade_frames as { reels: number[]; payout: number; stage: number }[] : [];
        for (const frame of cascadeFrames) {
          if (!Array.isArray(frame.reels) || frame.reels.length !== 20) continue;
          const frameGrid = Array.from({ length: 5 }, (_, c) => Array.from({ length: 4 }, (_, r) => ({
            symbol: visualSymbol(Number(frame.reels[c * 4 + r]), c * 4 + r, frame.stage),
            id: frame.stage * 100 + c * 4 + r, code: Number(frame.reels[c * 4 + r]),
          })));
          const previousReels = frame === cascadeFrames[0]
            ? (Array.isArray(data.initial_reels) ? data.initial_reels.map(Number) : data.reels.map(Number))
            : (cascadeFrames[cascadeFrames.indexOf(frame) - 1]?.reels ?? data.initial_reels ?? data.reels).map(Number);
          const winning = winningPositions(previousReels);
          const changed = frame.reels.map((value, index) => Number(value) !== previousReels[index] ? index : -1).filter(index => index >= 0);
          setWinningTileIds(winning);
          setCascadePhase("win");
          await new Promise((resolve) => window.setTimeout(resolve, 620));
          setCascadePhase("clear");
          await new Promise((resolve) => window.setTimeout(resolve, 480));
          // First show a real empty gap where the winning tiles disappeared.
          setGrid(current => current.map((col, c) => col.map((tile, r) =>
            winning.includes(c * 4 + r) ? { ...tile, symbol: "", code: 0 } : tile
          )));
          setWinningTileIds([]);
          setCascadePhase("idle");
          await new Promise((resolve) => window.setTimeout(resolve, 400));
          // Only after the gap is visible do the replacement tiles enter from above.
          setGrid(frameGrid);
          setDroppingTileIds(changed);
          setCascadePhase("drop");
          await new Promise((resolve) => window.setTimeout(resolve, 1500));
          setDroppingTileIds([]);
          setCascadePhase("idle");
        }
        setGrid(next); setCascadePhase("idle"); setWinningTileIds([]); setDroppingTileIds([]); setWin(payout); setBalance(Number(data.coins_after || 0));
        playSound(payout > 0 ? "win" : "stop");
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
  }, [spinning, speed, lightningMode, bet, freeSpins, testMode]);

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
    startBackgroundMusic();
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
    startBackgroundMusic(); playSound("spin"); setWin(0); setMessage("วงล้อกำลังหมุน..."); setSpinning(true);
  }

  return <main className="dm-page">
    <div className="dm-wrap">
      <a className="dm-back" href="/">‹ กลับหน้าสมาชิก</a>
      <header className="dm-head"><div className="dm-kicker">GOLDEN DRAGON • 1024 WAYS</div><h1>DRAGON <span>MAHJONG</span></h1><p>มหาสมบัติมังกรทอง</p></header>
      <section className="dm-machine">
        <div className="dm-top"><span>🐉 1024 WAYS</span><b>5 REELS · 4 ROWS</b><span>ROUND {String(round + 1).padStart(4, "0")}</span></div>
        <div className={`dm-mult ${freeSpins > 0 ? "active" : ""}`}><span>FREE SPIN MULTIPLIER</span><strong>×{multiplier}</strong><small>{freeSpins > 0 ? `เหลือฟรีสปิน ${freeSpins} รอบ · เพิ่มตัวคูณอัตโนมัติ` : "ตัวคูณจะเพิ่มอัตโนมัติเมื่อเข้าฟรีสปิน"}</small></div>
        <div className={`dm-board ${spinning ? "spinning" : ""} dm-cascade-${cascadePhase}`}>
          {grid.map((col, c) => <div className="dm-col" key={c} style={{ gridTemplateRows: (["1.45fr .72fr 1.18fr .65fr", ".68fr 1.42fr .72fr 1.18fr", "1.2fr .62fr 1.48fr .7fr", ".72fr 1.18fr .68fr 1.42fr", "1.38fr .78fr .66fr 1.18fr"] as string[])[c] }}>{col.map((tile, r) => <div className={`dm-tile tile-symbol-${SYMBOLS.indexOf(tile.symbol as typeof SYMBOLS[number])} ${winningTileIds.includes(c * 4 + r) ? "dm-winner" : ""} ${cascadePhase === "clear" && winningTileIds.includes(c * 4 + r) ? "dm-clearing" : ""} ${!tile.symbol ? "dm-empty" : ""} ${droppingTileIds.includes(c * 4 + r) ? "dm-dropping" : ""}`} key={tile.id} style={{ animationDelay: `${c * .12 + r * .045}s` }}>{tile.symbol ? <span>{tile.symbol}</span> : null}{tileMultiplier > 0 && multiplierIndex === c * 4 + r ? <strong className={`dm-board-mult dm-board-mult-${tileMultiplier}`}>×{tileMultiplier}</strong> : null}{tile.symbol && winningTileIds.includes(c * 4 + r) ? <small className="dm-tile-tag dm-win-tag">WIN</small> : tile.symbol && tile.code === 6 ? <small className="dm-tile-tag dm-scatter-tag">SCATTER</small> : null}</div>)}</div>)}
        </div>
        {testMode && <div className="dm-test-banner">TEST MODE · เครดิตจำลอง 100,000 · ไม่แตะยอดเงินจริง</div>}
        <div className="dm-win"><span>{message}</span><strong>{win.toLocaleString()} เครดิต</strong></div>
        <div className="dm-stats"><div><small>{testMode ? "เครดิตทดสอบ" : "ยอดเงินคงเหลือ"}</small><b>{balance === null ? "—" : balance.toLocaleString()} <i>เครดิต</i></b></div><div><small>ชนะรอบนี้</small><b>{win.toLocaleString()}</b></div><div><small>ฟรีสปิน</small><b>{freeSpins}</b></div></div>
        <div className="dm-controls">
          <div className="dm-bet"><label htmlFor="bet">BET / เครดิต</label><input id="bet" type="number" min="1" max="5000" step="1" inputMode="numeric" value={bet} disabled={spinning || freeSpins > 0} onChange={e => setBet(e.target.value)} /></div>
          <button className="dm-spin" onClick={startSpin} disabled={!ready || spinning || freeSpins > 0 || resultOpen}>{spinning ? "กำลังหมุน…" : freeSpins > 0 ? "ฟรีสปินอัตโนมัติ" : "⟳ หมุน"}</button>
        </div>
        <div className="dm-auto-panel">
          <label htmlFor="dm-auto-count">หมุนอัตโนมัติ · จำนวนรอบ</label>
          <input id="dm-auto-count" type="number" min="1" max="999999" step="1" value={autoCountInput} disabled={autoSpinsRemaining > 0 || spinning} onChange={e => setAutoCountInput(e.target.value)} />
          <button type="button" onClick={autoSpinsRemaining > 0 ? stopAutoSpin : startAutoSpin} disabled={!ready || (autoSpinsRemaining <= 0 && (spinning || freeSpins > 0 || resultOpen))}>{autoSpinsRemaining > 0 ? `หยุด (${autoSpinsRemaining.toLocaleString()} รอบ)` : "เริ่มหมุนอัตโนมัติ"}</button>
        </div>
        <div className="dm-speed"><label>ความเร็วหมุน <b>{lightningMode ? "⚡ สายฟ้า" : "ปกติ"}</b></label><button type="button" className={`dm-lightning-btn ${lightningMode ? "active" : ""}`} aria-label={lightningMode ? "ปิดความเร็วสายฟ้า" : "เปิดความเร็วสายฟ้า"} title={lightningMode ? "ปิดความเร็วสายฟ้า" : "เปิดความเร็วสายฟ้า"} aria-pressed={lightningMode} onClick={() => setLightningMode(value => !value)}>⚡</button><div className="dm-volume"><label htmlFor="dm-music-volume">ระดับเสียงเพลง <b>{musicVolume}%</b></label><input id="dm-music-volume" type="range" min="0" max="200" step="5" value={musicVolume} onChange={e => setMusicVolume(Number(e.target.value))} /></div><small className="dm-audio-note">เพลงแอ็กชันธีมมังกร · ปรับเสียงได้สูงสุด 200%</small></div>
        <div className="dm-rules"><span>โอกาสออกผลรอบที่จ่ายรางวัล {(winProbability * 100).toFixed(1)}%</span><span>มังกร 4 ตัวขึ้นไป = ฟรีสปิน 12 รอบ</span><span>ตัวคูณฟรีสปิน: ×1 → ×2 → ×3 → ×5</span><span>เดิมพัน 1–5,000 เครดิต</span></div>
        {dragon && <div className="dm-dragon"><div className="dragon-art">🐉</div><strong>GOLDEN DRAGON</strong><b>12 FREE SPINS</b><small>มังกรทองนำโชค</small></div>}
        {resultOpen && <div className="dm-result"><div className="dm-result-card"><span>✦ FREE SPINS COMPLETE ✦</span><small>ยอดชนะรวมฟรีสปิน</small><strong>{freeTotal.toLocaleString()}</strong><button onClick={() => { setResultOpen(false); setFreeTotal(0); }}>รับทราบ</button></div></div>}
      </section>
      <footer>DRAGON MAHJONG 1024 <span>◆</span> CASINO888</footer>
    </div>
    <style jsx>{`
      @import url('https://fonts.googleapis.com/css2?family=Kanit:wght@400;500;600;700;800&family=Cinzel:wght@600;700;800&display=swap');
      *{box-sizing:border-box}.dm-page{min-height:100svh;padding:8px 8px 16px;color:#fff1c8;background:radial-gradient(ellipse at 50% 8%,#693c20,#301a20 45%,#100e19 100%);font-family:Kanit,Arial,sans-serif}.dm-wrap{max-width:620px;margin:auto}.dm-back{color:#e8c98b;text-decoration:none;font-size:14px}.dm-head{text-align:center;padding:8px 0 10px}.dm-kicker{font:700 10px Cinzel,serif;letter-spacing:3px;color:#e8bd62}.dm-head h1{margin:5px 0;font:800 clamp(32px,8vw,54px)/1 Cinzel,serif;color:#ffe18b;text-shadow:0 3px #783a18,0 0 18px #ffcf6580}.dm-head h1 span{color:#fff4d8}.dm-head p{margin:7px 0;color:#e5b976;letter-spacing:3px}.dm-test-banner{margin:0 2px 8px;padding:7px 10px;text-align:center;border:1px dashed #70e6a0;border-radius:8px;background:#073d2a;color:#baffd5;font:700 11px Kanit,sans-serif;letter-spacing:.3px}.dm-machine{position:relative;overflow:hidden;padding:12px;border:3px solid #d7a84e;border-radius:22px;background:linear-gradient(145deg,#6a321c,#341e23 50%,#1a2423);box-shadow:0 0 0 4px #402319,0 18px 45px #000b,inset 0 0 25px #ffd16a22}.dm-top{display:flex;justify-content:space-between;gap:6px;align-items:center;color:#ffe3a1;font:700 9px Cinzel,serif;padding:1px 3px 10px}.dm-top b{color:#fff1cc}.dm-mult{text-align:center;padding:8px 4px 9px;border-radius:10px;background:linear-gradient(90deg,#4a241b,#9a4a20,#4a241b);border:1px solid #d5a14b;margin-bottom:10px}.dm-mult span,.dm-mult small{display:block;font:700 8px Cinzel,serif;letter-spacing:1.3px;color:#f4d69a}.dm-mult strong{display:block;font:800 34px/1.1 Cinzel,serif;color:#ffe178;text-shadow:0 2px #75320d}.dm-mult small{font:500 10px Kanit,sans-serif;letter-spacing:0}.dm-mult.active{box-shadow:0 0 18px #ffce55a8;animation:pulse 1s infinite alternate}.dm-board{height:clamp(280px,40svh,410px);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;padding:7px;border:2px solid #d5a34e;border-radius:12px;background:linear-gradient(135deg,#143e2b,#276337,#143b2b);box-shadow:inset 0 0 18px #000b}.dm-col{display:grid;grid-template-rows:repeat(4,minmax(0,1fr));gap:5px;min-width:0;min-height:0}.dm-col .dm-tile{min-height:0;height:100%;aspect-ratio:auto}
      .dm-board{position:relative;overflow:hidden}
      .dm-board-mult{position:absolute;z-index:3;inset:5px;display:grid;place-items:center;border:2px solid currentColor;border-radius:9px;background:#17100bdc;font:900 clamp(19px,5vw,32px)/1 Cinzel,serif;letter-spacing:-1px;pointer-events:none;animation:dmMultiplierDrop .55s cubic-bezier(.18,.8,.25,1) both}.dm-board-mult-2{color:#d9f4ff;text-shadow:0 0 4px #b5eaff;box-shadow:0 0 5px #b5eaff,inset 0 0 5px #b5eaff}.dm-board-mult-4{color:#a9f5ff;text-shadow:0 0 7px #67eaff;box-shadow:0 0 8px #67eaff,inset 0 0 7px #67eaff}.dm-board-mult-6{color:#c7a7ff;text-shadow:0 0 9px #9d5cff;box-shadow:0 0 11px #9d5cff,inset 0 0 9px #9d5cff}.dm-board-mult-8{color:#ffb4df;text-shadow:0 0 12px #ff4cbd;box-shadow:0 0 14px #ff4cbd,inset 0 0 11px #ff4cbd}.dm-board-mult-10{color:#ffe68a;background:#482900eF;text-shadow:0 0 5px #fff,0 0 14px #ffce32,0 0 24px #ffae00;box-shadow:0 0 10px #ffdf55,0 0 24px #ffae00,inset 0 0 15px #ffd34d;animation:dmMultiplierDrop .55s cubic-bezier(.18,.8,.25,1) both,dmGoldPulse 1s ease-in-out .55s infinite alternate}@keyframes dmMultiplierDrop{from{transform:translateY(-130%) scale(.7);opacity:0}to{transform:translateY(0) scale(1);opacity:1}}@keyframes dmGoldPulse{from{filter:brightness(1);box-shadow:0 0 10px #ffdf55,0 0 18px #ffae00,inset 0 0 12px #ffd34d}to{filter:brightness(1.8);box-shadow:0 0 18px #fff0a0,0 0 34px #ffae00,inset 0 0 22px #ffd34d}}.dm-cascade-win .dm-tile.dm-winner{animation:dmWinPulse .62s ease-in-out both;filter:brightness(1.5) saturate(1.35);box-shadow:0 0 20px #ffe477,inset 0 0 16px #fff8}.dm-cascade-drop .dm-tile.dm-dropping{animation:tileFall 1.05s cubic-bezier(.18,.72,.3,1) both}.dm-cascade-callout{position:absolute;z-index:4;top:50%;left:50%;transform:translate(-50%,-50%);padding:7px 20px;border:2px solid #ffe27c;border-radius:30px;color:#fff4bd;background:#41220ddd;box-shadow:0 0 24px #ffcf58;font:800 clamp(20px,5vw,32px) Cinzel,serif;text-shadow:0 2px #8a3b10;pointer-events:none;animation:dmWinLabel .62s ease both}@keyframes dmWinPulse{0%{transform:scale(1);filter:brightness(1)}35%{transform:scale(1.07);filter:brightness(1.8)}100%{transform:scale(1.03);filter:brightness(1.5)}}@keyframes dmTileClear{0%{opacity:1;transform:scale(1);filter:brightness(1.5)}45%{opacity:.85;transform:scale(1.12);filter:brightness(2)}100%{opacity:0;transform:scale(.12) rotate(12deg);filter:blur(7px)}}@keyframes dmWinLabel{0%{opacity:0}100%{opacity:0}}.dm-tile{position:relative;aspect-ratio:1/1.05;display:grid;place-items:center;border-radius:12px;border:2px solid #fff8d7;background:linear-gradient(145deg,#fffef0 0%,#f5e4b9 22%,#d7b879 72%,#95602d 100%);box-shadow:inset 0 4px 5px #fff,inset 0 -5px 8px #70431b66,0 3px 0 #68421f,0 7px 10px #000b,0 0 12px #fff4;overflow:hidden;transform:translateY(-2px);transition:filter .2s,transform .2s,box-shadow .2s}.dm-tile:before{content:"";position:absolute;z-index:0;top:-35%;left:-65%;width:55%;height:170%;transform:rotate(25deg);background:linear-gradient(90deg,transparent,#ffffff8a,transparent);animation:tileShine 4.8s ease-in-out infinite;pointer-events:none}.dm-tile:after{content:"";position:absolute;inset:4px;border:1px solid #ffffffa6;border-radius:8px;box-shadow:inset 0 1px 3px #fff8;pointer-events:none}.dm-board:not(.spinning) .dm-tile{animation:tileFloat 3.2s ease-in-out infinite;animation-delay:calc(var(--tile-index, 0) * -0.13s)}.dm-tile:active{transform:translateY(2px) scale(.97);box-shadow:inset 0 3px 8px #0005,0 1px 0 #68421f,0 2px 4px #0009}.dm-tile span{position:relative;z-index:1;display:grid;place-items:center;width:100%;max-width:100%;font-family:Kanit,Arial,sans-serif;font-size:clamp(32px,8vw,54px);font-weight:800;line-height:1;white-space:nowrap;transform:scaleX(1.12);text-shadow:0 2px 0 #fff,0 4px 5px #28140088;filter:drop-shadow(0 0 5px #fff8)}.tile-symbol-0{background:linear-gradient(145deg,#fff0e7 0%,#ffaaa3 15%,#e43c43 58%,#8d172c 100%);border-color:#ffd4ae;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #6b0b2d88,0 3px 0 #74192b,0 7px 10px #000a,0 0 13px #ff7c7c55}.tile-symbol-0 span{color:#fff8e8;text-shadow:0 2px #9d1520,0 0 12px #fff}.tile-symbol-1{background:linear-gradient(145deg,#effff4 0%,#b8ffd2 15%,#16a66b 58%,#07583f 100%);border-color:#b9ffdc;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #03402e99,0 3px 0 #064a39,0 7px 10px #000a,0 0 13px #5affb155}.tile-symbol-1 span{color:#f3fff5;text-shadow:0 2px #07583f,0 0 12px #c7ffde}.tile-symbol-2{background:linear-gradient(145deg,#fff5ff 0%,#d8c0ff 15%,#8752e8 58%,#49228c 100%);border-color:#e9d9ff;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #32105f99,0 3px 0 #48217d,0 7px 10px #000a,0 0 13px #c18aff66}.tile-symbol-2 span{color:#fff5ff;text-shadow:0 2px #51218c,0 0 12px #e8cfff}.tile-symbol-3{background:linear-gradient(145deg,#f1fcff 0%,#b9e9ff 15%,#258bd8 58%,#174a91 100%);border-color:#c9f1ff;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #103a7799,0 3px 0 #164477,0 7px 10px #000a,0 0 13px #70d7ff66}.tile-symbol-3 span{color:#f5fdff;text-shadow:0 2px #164b91,0 0 12px #d5f5ff}.tile-symbol-4{background:linear-gradient(145deg,#fffce5 0%,#fff0a5 15%,#e5a42d 58%,#a64a12 100%);border-color:#fff0b6;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #71320c99,0 3px 0 #88420f,0 7px 10px #000a,0 0 13px #ffd45c77}.tile-symbol-4 span{color:#fffdf0;text-shadow:0 2px #9d4a10,0 0 12px #fff0a5}.tile-symbol-5{background:radial-gradient(circle at 35% 25%,#fffbd1 0%,#fff5a5 18%,#ef8e19 58%,#8e260e 100%);border:2px solid #ffe48b;box-shadow:inset 0 5px 9px #fff,inset 0 -7px 12px #78210caa,0 4px 0 #78320d,0 8px 14px #000c,0 0 22px #ff9d21}.tile-symbol-5 span{font-size:clamp(38px,10vw,64px);filter:drop-shadow(0 0 8px #ffdf58)}.tile-symbol-6{background:linear-gradient(145deg,#fffde1 0%,#fff7bd 15%,#f1c34e 58%,#a66b16 100%);border-color:#fff0a3;box-shadow:inset 0 4px 5px #fff9,inset 0 -6px 8px #75450c99,0 3px 0 #895817,0 7px 10px #000a,0 0 13px #ffdf6b77}.tile-symbol-6 span{color:#8a3c12;text-shadow:0 1px #fff,0 3px 4px #6b3700}.tile-symbol-7 span,.tile-symbol-8 span,.tile-symbol-9 span,.tile-symbol-10 span,.tile-symbol-11 span,.tile-symbol-12 span,.tile-symbol-13 span{color:#fff2c7;text-shadow:0 2px 4px #6b3500,0 0 10px #ffe08a}.spinning .dm-tile{animation:tileFall .42s cubic-bezier(.18,.72,.3,1) both}.spinning .dm-col:nth-child(2){animation-delay:.06s}.spinning .dm-col:nth-child(3){animation-delay:.12s}.spinning .dm-col:nth-child(4){animation-delay:.18s}.spinning .dm-col:nth-child(5){animation-delay:.24s}@keyframes tileFloat{0%,100%{translate:0 0}50%{translate:0 -3px}}@keyframes tileShine{0%,65%,100%{left:-65%;opacity:0}72%{opacity:.8}88%{left:130%;opacity:0}}@keyframes tileFall{0%{transform:translateY(-115%);opacity:.25}72%{transform:translateY(5%);opacity:1}88%{transform:translateY(-2%)}100%{transform:translateY(0);opacity:1}}@keyframes pulse{to{box-shadow:0 0 28px #ffcf77}}.dm-win{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:10px 2px;padding:10px 12px;border:1px solid #d6a84f;border-radius:9px;background:linear-gradient(90deg,#651e19,#a8321f,#651e19);font-size:11px}.dm-win span{color:#ffe8b1}.dm-win strong{color:#ffdf77;white-space:nowrap}.dm-stats{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}.dm-stats div{text-align:center;padding:9px 3px;border-radius:8px;background:#160f18aa;border:1px solid #9d703d}.dm-stats small{display:block;color:#d6b77c;font-size:9px}.dm-stats b{display:block;color:#ffe18c;font-size:clamp(12px,3.2vw,17px);overflow-wrap:anywhere}.dm-stats i{font:500 8px Kanit,sans-serif;color:#e3c99a}.dm-controls{display:grid;grid-template-columns:1fr 1.2fr;gap:10px;align-items:end;margin-top:13px}.dm-bet label{display:block;color:#f0d49a;font-size:11px;margin-bottom:5px}.dm-bet input{width:100%;height:48px;border:1px solid #d5a34e;border-radius:9px;padding:0 12px;background:#21171b;color:#ffe7a7;font:700 20px Kanit,sans-serif}.dm-spin{height:54px;border:2px solid #ffe28b;border-radius:30px;background:radial-gradient(circle at 35% 20%,#ffe99b,#d78a25 62%,#773b17);color:#40200b;font:800 18px Kanit,sans-serif;box-shadow:0 5px #5d2b12,0 8px 14px #0008;cursor:pointer}.dm-spin:disabled{opacity:.65}.dm-auto-panel{display:grid;grid-template-columns:1fr 92px 1.2fr;align-items:center;gap:8px;margin-top:10px;padding:9px;border:1px solid #9d703d;border-radius:10px;background:#190f18aa}.dm-auto-panel label{font-size:11px;color:#f1d59a}.dm-auto-panel input{width:100%;min-width:0;height:38px;padding:0 7px;border:1px solid #9d703d;border-radius:8px;background:#21171b;color:#ffe7a7;text-align:center;font:700 15px Kanit,sans-serif}.dm-auto-panel button{min-height:38px;border:1px solid #ffe28b;border-radius:9px;background:linear-gradient(135deg,#f3d47e,#bd792d);color:#35200c;font:700 12px Kanit,sans-serif}.dm-auto-panel button:disabled{opacity:.55}.dm-speed{margin-top:15px;padding:10px 12px;border-radius:10px;background:#190f18aa;border:1px solid #9d703d}.dm-speed label{display:flex;justify-content:space-between;color:#f1d59a;font-size:11px}.dm-speed label b{color:#ffe078}.dm-speed input{width:100%;accent-color:#e5ad45;margin:9px 0 0}.dm-speed div{display:flex;justify-content:space-between;color:#bda27a;font-size:9px}.dm-rules{display:flex;justify-content:center;flex-wrap:wrap;gap:6px 14px;padding:12px 0 2px;color:#e0c18a;font-size:10px}.dm-dragon{position:absolute;z-index:5;inset:70px 8px 85px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#1a100bd9;backdrop-filter:blur(3px);border-radius:15px;animation:dragonPass 2.6s ease both}.dragon-art{font-size:clamp(90px,24vw,150px);filter:drop-shadow(0 0 22px #ffb52b);animation:dragonFly 2.6s ease both}.dm-dragon strong{font:800 clamp(22px,6vw,34px) Cinzel,serif;color:#ffe17e;text-shadow:0 3px #8e3611}.dm-dragon b{margin-top:5px;color:#fff0ba;font:800 19px Cinzel,serif}.dm-dragon small{color:#f4c879}@keyframes dragonFly{0%{transform:translate(-130vw,40px) scale(.55) rotate(-15deg);opacity:0}30%{opacity:1}65%{transform:translate(0,-10px) scale(1.1)}100%{transform:translate(130vw,-30px) scale(.65);opacity:0}}@keyframes dragonPass{0%,100%{opacity:0}15%,80%{opacity:1}}.dm-result{position:absolute;z-index:8;inset:0;display:grid;place-items:center;padding:15px;background:#100b0de8;backdrop-filter:blur(5px)}.dm-result-card{width:95%;padding:28px 12px;text-align:center;border:2px solid #f7d66d;border-radius:18px;background:linear-gradient(145deg,#71371b,#2d3022);box-shadow:0 0 35px #f5c45c77}.dm-result-card span{display:block;color:#ffe7a4;font:700 10px Cinzel,serif;letter-spacing:2px}.dm-result-card small{display:block;margin:14px 0 3px;color:#f3d6a0}.dm-result-card strong{display:block;color:#ffdf78;font:800 clamp(40px,12vw,64px) Cinzel,serif;overflow-wrap:anywhere}.dm-result-card button{margin-top:18px;padding:9px 28px;border:1px solid #ffe49b;border-radius:24px;background:linear-gradient(#f4d77f,#bd792d);color:#35200c;font:700 14px Kanit,sans-serif}footer{text-align:center;padding:18px;color:#bd9d6a;font:700 9px Cinzel,serif;letter-spacing:2px}footer span{color:#f5cf68;padding:0 6px}@media(max-width:600px){.dm-page{padding:5px 6px 12px}.dm-head{padding:5px 0 7px}.dm-head p{margin:3px 0;letter-spacing:1px}.dm-board{height:clamp(250px,35svh,320px)}.dm-col .dm-tile{height:100%;aspect-ratio:auto}.dm-mult{padding:5px 4px 6px;margin-bottom:7px}.dm-mult strong{font-size:29px}.dm-machine{padding:8px}.dm-win{margin:7px 1px;padding:7px 9px}.dm-stats div{padding:6px 2px}.dm-controls{margin-top:8px}.dm-auto-panel{margin-top:7px}.dm-speed{margin-top:8px}.dm-rules{padding:7px 0 1px}}@media(max-width:390px){.dm-machine{padding:8px}.dm-board{gap:3px;padding:5px}.dm-col{gap:3px}.dm-tile span{font-size:clamp(23px,7vw,31px)}.dm-win{flex-direction:column;gap:2px}.dm-auto-panel{grid-template-columns:1fr 78px}.dm-auto-panel button{grid-column:1/-1}.dm-top{font-size:8px}}
      /* Premium mahjong tile treatment: beveled jade-gold frame, inner glass face and deeper sidewall. */
      .dm-tile{border-width:2px;border-radius:10px;background:linear-gradient(150deg,#fffef2 0%,#f6e7c6 18%,#d8bd83 62%,#79502a 100%);box-shadow:inset 0 2px 0 #fff,inset 0 0 0 2px #fff7d2,inset 0 -8px 12px #57371866,0 2px 0 #68421f,0 5px 0 #3d291b,0 8px 12px #000b,0 0 9px #ffe5a044;}
      .dm-tile:after{inset:5px;border:1px solid #fff9d8;border-radius:6px;box-shadow:inset 0 1px 4px #fff9,0 0 0 1px #8d642c55;}
      .dm-tile span{transform:scaleX(1.08);text-shadow:0 1px 0 #fff,0 3px 1px #42280d99,0 5px 8px #28140077;filter:drop-shadow(0 1px 2px #fff9);}
      .tile-symbol-32{background:radial-gradient(circle at 35% 22%,#fffbd4 0%,#f4d66e 22%,#b67a22 64%,#57300e 100%);border-color:#ffe9a2;box-shadow:inset 0 2px 0 #fff,inset 0 0 0 2px #fff0bd,inset 0 -8px 12px #4a260b99,0 2px 0 #744313,0 5px 0 #3c220e,0 8px 13px #000c,0 0 18px #ffcf4f99;}
      .tile-symbol-32 span{color:#fff7cf;text-shadow:0 2px 2px #6c3a08,0 0 10px #fff2a5;filter:drop-shadow(0 0 5px #ffd65b);}
      .dm-tile.dm-empty{background:linear-gradient(145deg,#092c20,#061b16);border:1px dashed #9bce9b55;box-shadow:inset 0 0 16px #000b;opacity:.92;transform:none}.dm-tile.dm-empty:before,.dm-tile.dm-empty:after{display:none}.dm-tile.dm-winner{filter:brightness(1.35) saturate(1.3);box-shadow:0 0 16px #ffe477,inset 0 0 13px #fff9;border-color:#fff1a4;}
      .dm-tile.dm-clearing{animation:dmTileClear .46s ease-in both;}
      .dm-tile.dm-dropping{animation:tileFall 1.05s cubic-bezier(.16,.72,.25,1) both;animation-delay:calc(var(--tile-index, 0) * .045s);}
      .dm-col:nth-child(2) .dm-tile.dm-dropping{animation-delay:calc(.12s + var(--tile-index, 0) * .045s)}
      .dm-col:nth-child(3) .dm-tile.dm-dropping{animation-delay:calc(.24s + var(--tile-index, 0) * .045s)}
      .dm-col:nth-child(4) .dm-tile.dm-dropping{animation-delay:calc(.36s + var(--tile-index, 0) * .045s)}
      .dm-col:nth-child(5) .dm-tile.dm-dropping{animation-delay:calc(.48s + var(--tile-index, 0) * .045s)}
      .dm-lightning-btn{display:grid;place-items:center;width:46px;height:46px;min-height:46px;margin:8px auto 5px;padding:0;border:1px solid #ffe27c;border-radius:50%;background:linear-gradient(135deg,#fff0a8,#d78a25 60%,#7b3515);color:#3c1c08;font:900 24px/1 Kanit,sans-serif;box-shadow:0 3px 0 #5b2b12,0 0 12px #ffcf5866;cursor:pointer}.dm-volume{margin-top:9px;padding:7px 9px;border-radius:8px;background:#100d18aa}.dm-volume label{display:flex;justify-content:space-between;color:#f5dca8;font-size:11px}.dm-volume label b{color:#ffe17b}.dm-volume input{width:100%;accent-color:#e8b94f;margin:5px 0 0}.dm-audio-note{display:block;margin-top:7px;color:#d9c49b;text-align:center;font-size:10px}.dm-lightning-btn.active{background:linear-gradient(135deg,#fff8c9,#ffb52b 55%,#a93613);box-shadow:0 0 20px #ffcb45,inset 0 0 10px #fff8}.dm-lightning-btn:focus-visible{outline:2px solid #fff;outline-offset:3px}
      .dm-tile-tag{position:absolute;z-index:3;top:4px;left:50%;transform:translateX(-50%);padding:1px 5px;border-radius:4px;font:800 clamp(7px,1.7vw,9px)/1.35 Kanit,Arial,sans-serif;letter-spacing:.35px;white-space:nowrap;box-shadow:0 1px 4px #0009;pointer-events:none}.dm-win-tag{color:#251304;background:linear-gradient(180deg,#fff6a9,#f0b72e);border:1px solid #fff0a2}.dm-scatter-tag{top:auto;bottom:5px;padding:2px 7px;border-radius:3px;color:#5b2600;background:linear-gradient(180deg,#fff8bf 0%,#f5c84d 38%,#b87312 100%);border:1px solid #fff0a1;box-shadow:0 0 0 1px #8a4b08,0 2px 7px #2c1600;text-shadow:0 1px #fff3b0,0 -1px #8a4b08;letter-spacing:.55px;font-size:clamp(8px,2vw,10px)}.dm-tile.tile-symbol-6{border:2px solid #fff0a0;background:radial-gradient(ellipse at 50% 25%,#fff5a9 0%,#e7a82d 32%,#9b4b0d 72%,#4c2108 100%);box-shadow:inset 0 0 0 2px #8c4a0b,inset 0 0 14px #fff2a5,0 0 16px #ffc83d,0 4px 0 #6e3609}.dm-tile.tile-symbol-6 span{font-size:clamp(38px,10vw,62px);filter:sepia(.45) saturate(1.8) drop-shadow(0 0 8px #ffe27a);text-shadow:0 2px #fff0a0,0 4px 5px #4c2108}.dm-tile.dm-winner .dm-tile-tag{animation:none;filter:none}
    `}</style>
  </main>;
}
