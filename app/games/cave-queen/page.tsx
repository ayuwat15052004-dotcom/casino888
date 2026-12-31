"use client";

import { useEffect, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

type SymbolName = "mask" | "idol" | "gem" | "crown" | "temple" | "wild" | "scatter" | "coin" | "letter" | "maskRune" | "jadeTotem" | "scarab" | "ancientEye" | "link";
type Cell = { symbol: SymbolName; id: number };

const SYMBOLS: SymbolName[] = ["mask", "idol", "gem", "crown", "temple", "coin", "letter", "letter", "letter", "maskRune", "jadeTotem", "scarab", "ancientEye", "wild", "scatter"];
const SYMBOL_ART: Record<SymbolName, string[]> = { mask:["🎭","👹","🗿"], idol:["🧝","🧞","🪬"], gem:["💎","🔮","💠"], crown:["👑","⚜️"], temple:["🏛️","⛩️","🛕"], coin:["🪙","💰","🏵️"], letter:["📜","🔠","🪶"], maskRune:["🎴","🧿"], jadeTotem:["🪷","🍀"], scarab:["🪲","🦋"], ancientEye:["👁️","🌟"], wild:["🌠","✨"], scatter:["☀️","🌞"], link:["🔗"] };
const META: Record<SymbolName, { label: string; value: string; tone: string }> = {
  mask: { label: "หน้ากาก", value: "MASK", tone: "#38b7a5" },
  idol: { label: "เทวรูป", value: "IDOL", tone: "#e7ae45" },
  gem: { label: "อัญมณี", value: "GEM", tone: "#55c8df" },
  crown: { label: "มงกุฎ", value: "CROWN", tone: "#d88bd5" },
  temple: { label: "วิหาร", value: "TEMPLE", tone: "#c8a16c" },
  wild: { label: "WILD", value: "WILD", tone: "#f3c85d" },
  scatter: { label: "SCATTER", value: "SCATTER", tone: "#ffd34f" },
  coin: { label: "เหรียญทอง", value: "GOLD", tone: "#e9bb50" },
  letter: { label: "อักษรโบราณ", value: "RUNE", tone: "#9a9bc9" },
  maskRune: { label: "หน้ากากรูน", value: "RUNE MASK", tone: "#4bd2c4" },
  jadeTotem: { label: "หยกโบราณ", value: "JADE", tone: "#7ed7a0" },
  scarab: { label: "แมลงสคารับ", value: "SCARAB", tone: "#67b6d8" },
  ancientEye: { label: "ดวงตาโบราณ", value: "ANCIENT EYE", tone: "#d59be8" },
  link: { label: "ตัวเชื่อม", value: "LINK BONUS", tone: "#70f5ff" },
};

function pickSymbol(): SymbolName {
  const r = Math.random();
  if (r < 0.045) return "scatter";
  if (r < 0.105) return "wild";
  return SYMBOLS[Math.floor(Math.random() * 13)];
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

function visualVariant(symbol: SymbolName, index: number): SymbolName {
  if (symbol === "wild" || symbol === "scatter") return symbol;
  const variants: Partial<Record<SymbolName, SymbolName[]>> = {
    mask: ["mask", "maskRune"], idol: ["idol", "jadeTotem"], gem: ["gem", "scarab"], crown: ["crown", "ancientEye"],
  };
  const choices = variants[symbol];
  return choices ? choices[index % choices.length] : symbol;
}

function makeGrid(): Cell[][] {
  return Array.from({ length: 6 }, (_, reel) => Array.from({ length: 5 }, (_, row) => ({ symbol: pickSymbol(), id: reel * 5 + row })));
}

function findWinningCellIds(grid: Cell[][]): number[] {
  // Match the server's Cave Queen rule: every left-to-right row with 3+ matching
  // symbols (wild substitutes), marking only the cells actually removed.
  const winning = new Set<number>();
  for (let row = 0; row < 5; row++) {
    const first = grid[0]?.[row]?.symbol;
    const target = first === "wild"
      ? grid.find((column) => column[row]?.symbol !== "wild" && column[row]?.symbol !== "scatter")?.[row]?.symbol
      : first;
    if (!target || target === "scatter") continue;
    const line: number[] = [];
    for (let reel = 0; reel < 6; reel++) {
      const cell = grid[reel]?.[row];
      if (cell && (cell.symbol === target || cell.symbol === "wild")) line.push(cell.id);
      else break;
    }
    if (line.length >= 3) for (const id of line) winning.add(id);
  }
  return [...winning];
}

export default function CaveQueenPage() {
  const [grid, setGrid] = useState<Cell[][]>(() => makeGrid());
  const [spinning, setSpinning] = useState(false);
  const [stoppedReels, setStoppedReels] = useState<number[]>([]);
  const [autoCountInput, setAutoCountInput] = useState("20");
  const [autoSpinsRemaining, setAutoSpinsRemaining] = useState(0);
  const [spinFlash, setSpinFlash] = useState(false);
  const [fastSpin, setFastSpin] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [cascadePhase, setCascadePhase] = useState<"idle" | "win" | "clear" | "drop">("idle");
  const [bet, setBet] = useState(10);
  const [balance, setBalance] = useState(0);
  const [accountReady, setAccountReady] = useState(false);
  const [demoMode] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1");
  const [winningCells, setWinningCells] = useState<number[]>([]);
  const [droppingCells, setDroppingCells] = useState<number[]>([]);
  const [win, setWin] = useState(0);
  const [freeSpins, setFreeSpins] = useState(0);
  const [message, setMessage] = useState("แตะปุ่มหมุนเพื่อเริ่มการผจญภัย");
  const [round, setRound] = useState(0);
  const [multiplier, setMultiplier] = useState(0);
  // Keep the same id after an uncertain network response to prevent charging twice.
  const requestIdRef = useRef<string | null>(null);
  const autoSpinsRemainingRef = useRef(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const sfxGainRef = useRef<GainNode | null>(null);

  // Cave Queen tribal soundtrack and cinematic spin / free-spin effects.
  const musicTimerRef = useRef<number | null>(null);
  const musicStepRef = useRef(0);

  function startTribalMusic() {
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current ?? (audioContextRef.current = new AudioContextClass());
      if (ctx.state === "suspended") void ctx.resume();
      if (!musicGainRef.current) {
        musicGainRef.current = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-14, ctx.currentTime);
        limiter.knee.setValueAtTime(8, ctx.currentTime);
        limiter.ratio.setValueAtTime(10, ctx.currentTime);
        limiter.attack.setValueAtTime(0.003, ctx.currentTime);
        limiter.release.setValueAtTime(0.22, ctx.currentTime);
        musicGainRef.current.connect(limiter);
        limiter.connect(ctx.destination);
      }
      const musicBus = musicGainRef.current;
      // Strong pre-limiter boost: the previous 0.8 gain left the generated soundtrack far too quiet.
      musicBus.gain.setValueAtTime(3.2, ctx.currentTime);
      if (musicTimerRef.current !== null) return;

      // A repeating, original cave-adventure rhythm: deep hand drums, wooden hits and a short pentatonic motif.
      const beat = () => {
        if (!audioContextRef.current || audioContextRef.current.state !== "running") return;
        const audio = audioContextRef.current;
        const now = audio.currentTime + 0.015;
        const step = musicStepRef.current++ % 8;
        const drum = (frequency: number, duration: number, volume: number) => {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(frequency, now);
          osc.frequency.exponentialRampToValueAtTime(Math.max(34, frequency * 0.42), now + duration);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(volume * 0.78, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          osc.connect(gain); gain.connect(musicBus);
          osc.start(now); osc.stop(now + duration + 0.02);
        };
        const wood = (frequency: number, volume: number) => {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(frequency, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          osc.connect(gain); gain.connect(musicBus);
          osc.start(now); osc.stop(now + 0.12);
        };
        if ([0, 3, 4, 7].includes(step)) drum(step === 4 ? 82 : 68, 0.24, 0.12);
        if ([0, 4].includes(step)) drum(54, 0.38, 0.07);
        if ([2, 6].includes(step)) drum(112, 0.13, 0.07);
        if ([1, 5].includes(step)) wood(step === 1 ? 390 : 330, 0.045);
        if ([3, 7].includes(step)) wood(520, 0.04);
        const melody = [146.83, 174.61, 196, 220, 196, 174.61, 130.81, 146.83];
        if ([0, 2, 4, 6].includes(step)) {
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          const filter = audio.createBiquadFilter();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(melody[step], now);
          filter.type = "lowpass"; filter.frequency.setValueAtTime(850, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(0.042, now + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
          osc.connect(filter); filter.connect(gain); gain.connect(musicBus);
          osc.start(now); osc.stop(now + 0.36);
        }
      };
      beat();
      musicTimerRef.current = window.setInterval(beat, 285);
    } catch { /* Sound is optional on devices that block audio. */ }
  }

  useEffect(() => {
    // Attempt autoplay on entry; mobile browsers may defer audio until the first user gesture.
    startTribalMusic();
    const resumeMusic = () => {
      if (musicTimerRef.current !== null) {
        const ctx = audioContextRef.current;
        if (ctx?.state === "suspended") void ctx.resume();
      } else if (musicEnabled) startTribalMusic();
    };
    window.addEventListener("pointerdown", resumeMusic, { once: true });
    window.addEventListener("keydown", resumeMusic, { once: true });
    return () => {
      window.removeEventListener("pointerdown", resumeMusic);
      window.removeEventListener("keydown", resumeMusic);
      stopTribalMusic();
    };
  }, []);

  function stopTribalMusic() {
    if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current);
    musicTimerRef.current = null;
  }

  function toggleMusic() {
    if (musicEnabled) { stopTribalMusic(); setMusicEnabled(false); return; }
    startTribalMusic();
    setMusicEnabled(true);
  }

  function playSound(kind: "spin" | "stop" | "win" | "bigwin" | "bonus" | "anticipation") {
    try {
      const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = audioContextRef.current ?? (audioContextRef.current = new AudioContextClass());
      if (ctx.state === "suspended") void ctx.resume();
      if (!sfxGainRef.current) { sfxGainRef.current = ctx.createGain(); sfxGainRef.current.connect(ctx.destination); }
      const sfxBus = sfxGainRef.current;
      sfxBus.gain.setValueAtTime(0.6, ctx.currentTime);
      const now = ctx.currentTime;

      const drumHit = (at: number, frequency: number, volume: number, length: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(frequency, at);
        osc.frequency.exponentialRampToValueAtTime(38, at + length);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume * 0.88, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        osc.connect(gain); gain.connect(sfxBus);
        osc.start(at); osc.stop(at + length + 0.02);
      };

      if (kind === "bonus") {
        // Long rising "fiiiiiew" sweep, then a powerful cinematic boom as FREE SPINS land.
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.64, now);
        master.connect(sfxBus);

        const whooshLength = 2.05;
        const noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * whooshLength), ctx.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseData.length; i++) noiseData[i] = (Math.random() * 2 - 1) * (1 - i / noiseData.length * 0.35);
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.setValueAtTime(0.7, now);
        filter.frequency.setValueAtTime(260, now);
        filter.frequency.exponentialRampToValueAtTime(3600, now + 1.85);
        const swell = ctx.createGain();
        swell.gain.setValueAtTime(0.0001, now);
        swell.gain.exponentialRampToValueAtTime(0.2, now + 1.45);
        swell.gain.exponentialRampToValueAtTime(0.0001, now + whooshLength);
        noise.connect(filter); filter.connect(swell); swell.connect(master);
        noise.start(now); noise.stop(now + whooshLength);

        const rising = ctx.createOscillator();
        const risingGain = ctx.createGain();
        rising.type = "sawtooth";
        rising.frequency.setValueAtTime(150, now);
        rising.frequency.exponentialRampToValueAtTime(1450, now + 1.92);
        risingGain.gain.setValueAtTime(0.0001, now);
        risingGain.gain.exponentialRampToValueAtTime(0.065, now + 1.55);
        risingGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.08);
        rising.connect(risingGain); risingGain.connect(master);
        rising.start(now); rising.stop(now + 2.1);

        drumHit(now + 1.92, 105, 0.9, 1.0);
        drumHit(now + 2.02, 72, 0.58, 1.25);
        drumHit(now + 2.18, 58, 0.38, 1.5);

        [196, 261.63, 311.13, 392, 523.25, 659.25].forEach((frequency, index) => {
          const at = now + 2.12 + index * 0.085;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(frequency, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.083, at + 0.035);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.35);
          osc.connect(gain); gain.connect(master);
          osc.start(at); osc.stop(at + 1.38);
        });
        return;
      }

      if (kind === "anticipation") {
        // Rising original treasure-search cue with accelerating toms and a suspense sweep.
        [0, 0.24, 0.48, 0.72, 0.96, 1.2].forEach((offset, index) => {
          drumHit(now + offset, 62 + index * 13, 0.18 + index * 0.025, 0.22);
          const osc = ctx.createOscillator(); const gain = ctx.createGain();
          osc.type = "triangle"; osc.frequency.setValueAtTime(180 + index * 82, now + offset);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.035 + index * 0.006, now + offset + 0.035);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
          osc.connect(gain); gain.connect(sfxBus); osc.start(now + offset); osc.stop(now + offset + 0.3);
        });
        const sweep = ctx.createOscillator(); const sweepGain = ctx.createGain();
        sweep.type = "sawtooth"; sweep.frequency.setValueAtTime(240, now + 0.12);
        sweep.frequency.exponentialRampToValueAtTime(1250, now + 1.72);
        sweepGain.gain.setValueAtTime(0.0001, now); sweepGain.gain.exponentialRampToValueAtTime(0.04, now + 1.3);
        sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
        sweep.connect(sweepGain); sweepGain.connect(sfxBus); sweep.start(now); sweep.stop(now + 1.9);
        return;
      }

      if (kind === "spin") {
        // Four strong, low hand-drum thumps with a quick wooden rattle.
        [0, 0.105, 0.22, 0.36].forEach((offset, index) => {
          drumHit(now + offset, index === 2 ? 92 : 72, index === 2 ? 0.38 : 0.3, 0.2);
        });
        [0.04, 0.18, 0.31].forEach((offset, index) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(index === 1 ? 420 : 310, now + offset);
          gain.gain.setValueAtTime(0.0001, now + offset);
          gain.gain.exponentialRampToValueAtTime(0.055, now + offset + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.1);
          osc.connect(gain); gain.connect(sfxBus);
          osc.start(now + offset); osc.stop(now + offset + 0.12);
        });
        return;
      }

      if (kind === "win" || kind === "bigwin") {
        // Original treasure chime; larger wins add a deeper impact and longer fanfare.
        const notes = kind === "bigwin" ? [392, 493.88, 587.33, 783.99, 987.77, 1174.66] : [523.25, 659.25, 783.99, 1046.5];
        if (kind === "bigwin") { drumHit(now, 92, 0.48, 0.8); drumHit(now + 0.12, 58, 0.32, 1.1); }
        notes.forEach((note, index) => {
          const at = now + index * (kind === "bigwin" ? 0.115 : 0.085);
          const osc = ctx.createOscillator(); const gain = ctx.createGain();
          const shimmer = ctx.createOscillator(); const shimmerGain = ctx.createGain();
          osc.type = "triangle"; osc.frequency.setValueAtTime(note, at);
          shimmer.type = "sine"; shimmer.frequency.setValueAtTime(note * 2.01, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(kind === "bigwin" ? 0.092 : 0.066, at + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + (kind === "bigwin" ? 1.05 : 0.48));
          shimmerGain.gain.setValueAtTime(0.0001, at);
          shimmerGain.gain.exponentialRampToValueAtTime(kind === "bigwin" ? 0.025 : 0.012, at + 0.04);
          shimmerGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
          osc.connect(gain); gain.connect(sfxBus); shimmer.connect(shimmerGain); shimmerGain.connect(ctx.destination);
          osc.start(at); osc.stop(at + (kind === "bigwin" ? 1.08 : 0.5)); shimmer.start(at); shimmer.stop(at + 0.72);
        });
      } else if (kind === "stop") {
        // Crisp wooden reel-settle click with a soft low-end thump.
        drumHit(now, 118, 0.16, 0.16);
        const click = ctx.createOscillator(); const clickGain = ctx.createGain();
        click.type = "triangle"; click.frequency.setValueAtTime(740, now);
        clickGain.gain.setValueAtTime(0.0001, now);
        clickGain.gain.exponentialRampToValueAtTime(0.045, now + 0.004);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        click.connect(clickGain); clickGain.connect(ctx.destination); click.start(now); click.stop(now + 0.08);
      }
    } catch { /* Audio is optional; gameplay must continue if the device blocks it. */ }
  }

  useEffect(() => () => {
    if (musicTimerRef.current !== null) window.clearInterval(musicTimerRef.current);
    musicTimerRef.current = null;
  }, []);

  const [bonusFlash, setBonusFlash] = useState(false);
  const [freeSpinTotal, setFreeSpinTotal] = useState(0);
  const [showFreeSpinResult, setShowFreeSpinResult] = useState(false);
  const [freeSpinResult, setFreeSpinResult] = useState(0);
  const [publishedRules, setPublishedRules] = useState({ scatter: 4.5, wild: 6, win: 10, m3: 2, m4: 5, m5: 10, m6: 20 });

  useEffect(() => {
    let active = true;
    async function loadAccount() {
      if (demoMode) {
        setBalance(50000);
        setBet(10);
        setAccountReady(true);
        setMessage("โหมดทดลองฟรี • เครดิตจำลอง 50,000 CR • ไม่เชื่อมกระเป๋าสมาชิก");
        return;
      }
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
  }, [demoMode]);

  useEffect(() => {
    if (!spinning) return;
    const usedFreeSpin = freeSpins > 0;
    const timer = window.setTimeout(async () => {
      try {
        if (demoMode) {
          const demoGrid = makeGrid();
          if (Math.random() < 0.68) {
            const row = Math.floor(Math.random() * 5);
            const symbol = (["mask", "idol", "gem", "crown", "temple", "coin"] as SymbolName[])[Math.floor(Math.random() * 6)];
            for (let reel = 0; reel < 3; reel++) demoGrid[reel][row] = { symbol, id: reel * 5 + row };
          }
          setGrid(demoGrid);
          setStoppedReels([]);
          for (let reel = 0; reel < 6; reel++) {
            await new Promise((resolve) => window.setTimeout(resolve, fastSpin ? 95 : 145));
            setStoppedReels((current) => [...current, reel]);
          }
          const matched = findWinningCellIds(demoGrid);
          setWinningCells(matched);
          setCascadePhase(matched.length ? "win" : "idle");
          await new Promise((resolve) => window.setTimeout(resolve, 620));
          if (matched.length) {
            setCascadePhase("clear");
            await new Promise((resolve) => window.setTimeout(resolve, 850));
            const dropped = demoGrid.map((column, reel) => {
              const survivors = column.filter((cell) => !matched.includes(cell.id));
              const refill = Array.from({ length: 5 - survivors.length }, (_, index) => ({ symbol: pickSymbol(), id: 1000 + reel * 5 + index }));
              return [...refill, ...survivors].map((cell, row) => ({ ...cell, id: 1000 + reel * 5 + row }));
            });
            setGrid(dropped);
            setCascadePhase("drop");
            await new Promise((resolve) => window.setTimeout(resolve, 2300));
          }
          const payout = matched.length ? bet * (matched.length >= 5 ? 10 : 2) : 0;
          setBalance((current) => current - bet + payout);
          setWin(payout);
          setMultiplier(payout ? payout / bet : 0);
          setMessage(payout ? "DEMO CASCADE! สัญลักษณ์เชื่อมกันแตกและไหลลงมา" : "โหมดทดลอง: รอบนี้ยังไม่เกิดชุดเชื่อม");
          setRound((current) => current + 1);
          setWinningCells([]);
          setCascadePhase("idle");
          return;
        }
        const { data, error } = await supabase.rpc("c8_cave_queen_play_cascade", {
          p_bet: bet,
          p_request_id: requestIdRef.current ?? (requestIdRef.current = crypto.randomUUID()),
        });
        if (error || !data) throw new Error(error?.message || "ไม่สามารถบันทึกผลเกมได้");
        const result = data as { reels?: number[]; initial_reels?: number[]; payout?: number; coins_after?: number; spins_remaining?: number; free_spins_awarded?: number; multiplier?: number; cascade_frames?: { reels: number[]; payout: number; stage: number }[]; cascade_count?: number };
        const symbolNames: SymbolName[] = ["mask", "idol", "gem", "crown", "temple", "wild", "scatter", "coin", "letter", "link"];
        if (!Array.isArray(result.reels) || result.reels.length !== 30) throw new Error("ข้อมูลผลเกมไม่ถูกต้อง");
        const initialReels = Array.isArray(result.initial_reels) ? result.initial_reels : result.reels!;
        const next = Array.from({ length: 6 }, (_, reel) =>
          Array.from({ length: 5 }, (_, row) => ({
            symbol: visualVariant(symbolNames[Number(initialReels[reel * 5 + row]) - 1], reel * 5 + row),
            id: reel * 5 + row,
          }))
        );
        if (next.some((column) => column.some((cell) => !cell.symbol))) throw new Error("ข้อมูลสัญลักษณ์ไม่ถูกต้อง");
        // The server returned a valid, persisted result; the next spin gets a fresh id.
        requestIdRef.current = null;
        const payout = Number(result.payout || 0);
        playSound(Number(result.free_spins_awarded || 0) > 0 ? "bonus" : payout >= bet * 10 ? "bigwin" : payout > 0 ? "win" : "stop");
        const nextFreeSpins = Number(result.spins_remaining || 0);
        const cascadeFrames = Array.isArray(result.cascade_frames) ? result.cascade_frames : [];

        // Render the actual starting reels first. The database frames are the
        // authoritative post-cascade boards after the server removed the winners
        // and applied gravity; never infer wins from the already-final result grid.
        setGrid(next);
        setStoppedReels([]);
        for (let reel = 0; reel < 6; reel++) {
          await new Promise((resolve) => window.setTimeout(resolve, fastSpin ? 95 : 145));
          setStoppedReels((current) => [...current, reel]);
        }
        let workingGrid = next;
        for (const frame of cascadeFrames) {
          const currentWins = findWinningCellIds(workingGrid);
          if (currentWins.length === 0) break;
          setCascadePhase("win");
          for (const id of currentWins) {
            setWinningCells([id]);
            await new Promise((resolve) => window.setTimeout(resolve, 170));
          }
          setWinningCells(currentWins);
          setCascadePhase("clear");
          await new Promise((resolve) => window.setTimeout(resolve, 650));

          if (!Array.isArray(frame.reels) || frame.reels.length !== 30) break;
          const frameGrid = Array.from({ length: 6 }, (_, reel) =>
            Array.from({ length: 5 }, (_, row) => ({
              symbol: visualVariant(symbolNames[Number(frame.reels![reel * 5 + row]) - 1], reel * 5 + row + frame.stage),
              id: reel * 5 + row,
            }))
          );
          if (frameGrid.some((column) => column.some((cell) => !cell.symbol))) break;

          // Clear only the matched cells, then apply the server's gravity result
          // one cell at a time from the bottom upward. Unchanged survivors never
          // get re-rendered as a full-board replacement.
          setWinningCells([]);
          setCascadePhase("drop");
          const stagedGrid = workingGrid.map((column) => column.map((cell) => ({ ...cell })));
          for (let reel = 0; reel < 6; reel++) {
            for (let row = 4; row >= 0; row--) {
              const before = stagedGrid[reel]?.[row]?.symbol;
              const after = frameGrid[reel]?.[row]?.symbol;
              if (before === after) continue;
              const id = reel * 5 + row;
              stagedGrid[reel][row] = { ...frameGrid[reel][row] };
              setDroppingCells((current) => [...current, id]);
              setGrid(stagedGrid.map((column) => column.map((cell) => ({ ...cell }))));
              await new Promise((resolve) => window.setTimeout(resolve, 145));
            }
          }
          workingGrid = frameGrid.map((column) => column.map((cell) => ({ ...cell })));
           await new Promise((resolve) => window.setTimeout(resolve, 360));
           setDroppingCells([]);
        }
        setWinningCells([]);
        setDroppingCells([]);
        setCascadePhase("idle");
        setWin(payout);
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
        autoSpinsRemainingRef.current = 0;
        setAutoSpinsRemaining(0);
        setMessage("บันทึกผลเกมไม่สำเร็จ: " + (error instanceof Error ? error.message : "กรุณาลองใหม่"));
      } finally {
        if (!usedFreeSpin && autoSpinsRemainingRef.current > 0) {
          autoSpinsRemainingRef.current -= 1;
          setAutoSpinsRemaining(autoSpinsRemainingRef.current);
        }
        setSpinning(false);
      }
    }, fastSpin ? 850 : 1250);
    return () => window.clearTimeout(timer);
  }, [spinning, bet, freeSpins, freeSpinTotal, demoMode, fastSpin]);

  // Automatically continue the 12 awarded demo free spins until the counter reaches zero.
  useEffect(() => {
    if (spinning || freeSpins <= 0) return;
    const timer = window.setTimeout(() => { setWin(0); setMessage("กำลังค้นหาสมบัติ..."); setStoppedReels([]); setSpinning(true); }, 1250);
    return () => window.clearTimeout(timer);
  }, [spinning, freeSpins]);

  useEffect(() => {
    if (!accountReady || spinning || freeSpins > 0 || showFreeSpinResult || autoSpinsRemaining <= 0) return;
    const timer = window.setTimeout(() => {
      setSpinFlash(true);
      window.setTimeout(() => setSpinFlash(false), 900);
      startTribalMusic();
      playSound("anticipation");
      setWin(0);
      setMultiplier(0);
      setMessage("กำลังค้นหาสมบัติ...");
      setStoppedReels([]);
      setSpinning(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [accountReady, spinning, freeSpins, showFreeSpinResult, autoSpinsRemaining]);

  function startAutoSpin() {
    const count = Number(autoCountInput);
    if (!accountReady || spinning || freeSpins > 0 || showFreeSpinResult) return;
    if (!Number.isSafeInteger(count) || count < 1 || count > 999999) {
      setMessage("กรุณากำหนดจำนวนหมุน 1–999,999 รอบ");
      return;
    }
    if (balance < bet) { setMessage("เครดิตคงเหลือไม่พอ ลดเดิมพันเพื่อเล่นต่อ"); return; }
    autoSpinsRemainingRef.current = count;
    setAutoSpinsRemaining(count);
    setMessage(`เริ่มหมุนอัตโนมัติ ${count.toLocaleString()} รอบ`);
  }

  function stopAutoSpin() {
    autoSpinsRemainingRef.current = 0;
    setAutoSpinsRemaining(0);
    setMessage("หยุดหมุนอัตโนมัติแล้ว");
  }

  function spin() {
    if (!accountReady || spinning || freeSpins > 0 || showFreeSpinResult) return;
    if (freeSpins <= 0 && balance < bet) {
      setMessage("เครดิตคงเหลือไม่พอ ลดเดิมพันเพื่อเล่นต่อ");
      return;
    }
    setSpinFlash(true);
    window.setTimeout(() => setSpinFlash(false), 900);
    startTribalMusic();
    playSound("anticipation");
    setWin(0);
    setMultiplier(0);
    setMessage("กำลังค้นหาสมบัติ...");
    setStoppedReels([]);
    setSpinning(true);
  }

  return (
    <main className="cq-page">
      <div className="cq-shell">
        <a className="cq-back" href="/">‹ กลับหน้าหลัก</a>
        <header className="cq-heading"><button type="button" className={`cq-music-icon ${musicEnabled ? "is-on" : ""}`} onClick={toggleMusic} aria-label={musicEnabled ? "ปิดเพลง" : "เปิดเพลง"} title={musicEnabled ? "ปิดเพลง" : "เปิดเพลง"}>{musicEnabled ? "♫" : "♪"}<span>{musicEnabled ? "ON" : "OFF"}</span></button>
          <div className="cq-eyebrow">THE LOST TEMPLE • ADVENTURE SLOT</div>
          <h1>CAVE <span>QUEEN</span></h1>
          <p>คำสาปแห่งวิหารทองคำ</p>
        </header>

        <section className={`cq-machine ${bonusFlash ? "cq-bonus-active" : ""}`}>
          {demoMode && <div className="cq-demo-ribbon">DEMO MODE · เครดิตทดลอง 50,000 CR · ไม่หักเงินจริง</div>}
          <div className="cq-machine-top">
            <span className="cq-live"><i /> LIVE PLAY</span>
            <div className="cq-ways">6 REELS <b>•</b> 5 ROWS <b>•</b> 30 SYMBOLS</div>
            <span className="cq-round">ROUND {String(round + 1).padStart(4, "0")}</span>
          </div>
          <div className={`cq-reels ${spinning ? "is-spinning" : ""} ${fastSpin ? "cq-fast-spin" : "cq-slow-spin"} cq-cascade-${cascadePhase}`}>
            
            {grid.map((column, reel) => <div className={`cq-reel-column ${stoppedReels.includes(reel) ? "cq-reel-stopped" : ""}`} key={reel}>
              {column.map((cell, row) => {
                const coveredByScatter = column.some((prev, prevRow) =>
                  prev.symbol === "scatter" && prevRow < row && row < prevRow + Math.min(4, 5 - prevRow)
                );
                if (coveredByScatter) return null;
                const meta = META[cell.symbol];
                const scatterSpan = cell.symbol === "scatter" ? Math.min(4, 5 - row) : 1;
                return <div className={`cq-cell cq-${cell.symbol} ${winningCells.includes(cell.id) ? "cq-winning" : ""} ${droppingCells.includes(cell.id) ? "cq-dropping" : ""}`} key={cell.id} style={{ "--symbol-tone": meta.tone, gridRow: cell.symbol === "scatter" ? `${row + 1} / span ${scatterSpan}` : `${row + 1}`, animationDelay: cascadePhase === "drop" ? `${row * 0.18 + reel * 0.025}s` : spinning ? `${reel * 0.18 + row * 0.075}s` : "0s" } as React.CSSProperties}>
                  <div className="cq-cell-inner" style={{ animationDelay: `${(reel * 5 + row) * 0.035}s` }}><span aria-label={META[cell.symbol].label} style={{fontSize:"clamp(27px,7vw,44px)",filter:"drop-shadow(0 0 7px var(--symbol-tone))"}}>{SYMBOL_ART[cell.symbol][cell.id % SYMBOL_ART[cell.symbol].length]}</span></div>
                  <span>{meta.value}</span>
                </div>;
              })}
            </div>)}
          </div>
          {bonusFlash && <div className="cq-bonus-overlay"><div className="cq-bonus-card"><span>✦ ✦ ✦ BONUS ✦ ✦ ✦</span><strong className="cq-scatter-stack"><span>SCATTER</span><span>SCATTER</span><span>SCATTER</span><span>SCATTER</span></strong><b>12 FREE SPINS</b><small>THE TEMPLE HAS AWAKENED</small></div></div>}
          <div className="cq-round-win"><span>รอบนี้ชนะ</span><strong>+{win.toLocaleString()}</strong></div>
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
            <div className="cq-spin-stack"><button className={`cq-spin ${spinFlash ? "cq-spin-burst" : ""}`} onClick={spin} disabled={!accountReady || spinning || freeSpins > 0 || showFreeSpinResult}>{spinning ? <span className="cq-spinner" /> : freeSpins > 0 ? <span className="cq-spinner" /> : <span>⟳</span>}</button><button type="button" className={`cq-speed-toggle ${fastSpin ? "is-fast" : "is-slow"}`} onClick={() => setFastSpin((value) => !value)} disabled={spinning} aria-pressed={fastSpin}><span>⚡</span>{fastSpin ? "เร็ว" : "ช้า"}</button></div>
            <div className="cq-free"><small>FREE SPINS</small><strong>{freeSpins}</strong>{freeSpins > 0 && <small className="cq-autoplay">AUTO PLAY</small>}</div>
          </div>
          <div className="cq-auto-panel">
            <label htmlFor="cq-auto-count">หมุนอัตโนมัติ · จำนวนรอบ</label>
            <input id="cq-auto-count" type="number" min="1" max="999999" step="1" value={autoCountInput} disabled={autoSpinsRemaining > 0 || spinning} onChange={(e) => setAutoCountInput(e.target.value)} />
            <button type="button" onClick={autoSpinsRemaining > 0 ? stopAutoSpin : startAutoSpin} disabled={!accountReady || (autoSpinsRemaining <= 0 && (spinning || freeSpins > 0 || showFreeSpinResult))}>{autoSpinsRemaining > 0 ? `หยุด (${autoSpinsRemaining.toLocaleString()} รอบ)` : "เริ่มหมุนอัตโนมัติ"}</button>
          </div>
          <div className="cq-rules"><span><b>SCATTER</b> 4+ = 12 FREE SPINS</span><span><b>WILD</b> substitutes symbols</span><span>3/4/5/6 MATCH = {publishedRules.m3}×/{publishedRules.m4}×/{publishedRules.m5}×/{publishedRules.m6}×</span><span>SCATTER {publishedRules.scatter}% • WILD {publishedRules.wild}% ต่อช่อง</span><span>โอกาสออกชุดจ่ายรางวัล {publishedRules.win}% ต่อรอบ</span><span>MEMBER CREDITS</span></div>
        </section>
        <footer className="cq-footer">CAVE QUEEN <span>◆</span> A CASINO888 ORIGINAL CONCEPT</footer>
      </div>
      <style jsx>{`
        @import url('https://fonts.googleapis.com/css2?family=Kanit:wght@400;500;600;700;800&family=Cinzel:wght@500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .cq-page { min-height:100vh; padding:20px 14px 38px; color:#f8e9c7; background:radial-gradient(ellipse at 50% 8%,#398b72 0,#174c49 27%,#0b2732 66%,#030e18 100%); font-family:'Kanit',Arial,sans-serif; overflow:hidden; }
        .cq-shell { max-width:760px; margin:0 auto; }
        .cq-back { color:#b9d8ca; text-decoration:none; font-size:14px; }
        .cq-heading { position:relative;text-align:center; padding:18px 0 20px; }.cq-music-icon{position:absolute;right:2px;top:0;display:flex;align-items:center;gap:5px;padding:7px 10px;border:1px solid #c69c53;border-radius:22px;background:linear-gradient(145deg,#174c43,#09232a);color:#b7c9b8;font:700 19px Kanit,sans-serif;box-shadow:0 3px 10px #0006;cursor:pointer}.cq-music-icon span{font:700 8px Cinzel,serif;letter-spacing:.8px}.cq-music-icon.is-on{color:#ffe39a;border-color:#f4d27c;box-shadow:0 0 13px #e9c66a55}.cq-music-icon:active{transform:scale(.95)}
        .cq-eyebrow { color:#8ed1bd; font:600 10px 'Cinzel',serif; letter-spacing:3px; }
        h1 { margin:5px 0 0; font:800 clamp(36px,9vw,62px)/1 'Cinzel',serif; letter-spacing:1px; color:#f8d477; text-shadow:0 3px 0 #744317,0 6px 20px #0009; }
        h1 span { color:#f4eee0; }
        .cq-heading p { margin:7px 0 0; color:#d2b67c; letter-spacing:3px; font-size:13px; }
        .cq-machine { position:relative; overflow:hidden; padding:clamp(10px,3vw,20px); border:3px solid #bd873b; border-radius:25px; background:linear-gradient(145deg,#1a514b,#102e35 52%,#0b252d); box-shadow:0 0 0 5px #3c2819,0 18px 50px #0009,0 0 42px #39d7b52b,inset 0 0 35px #5ac7a51c,inset 0 2px 0 #fff3; }
        .cq-machine-top { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:0 3px 12px; color:#d7c69d; font:600 9px 'Cinzel',serif; letter-spacing:1px; }
        .cq-live { color:#9ce3bb; white-space:nowrap; }.cq-live i { display:inline-block;width:7px;height:7px;border-radius:50%;background:#7be4a6;box-shadow:0 0 9px #7be4a6;margin-right:5px; }
        .cq-ways { color:#f0d08a; text-align:center; }.cq-ways b { color:#4ec4aa; padding:0 3px; }
        .cq-round { color:#9db8aa; white-space:nowrap; }
        .cq-reels { display:grid; grid-template-columns:.88fr 1.12fr .94fr 1.08fr .9fr 1.18fr; gap:5px; padding:8px; border:2px solid #d3a75d; border-radius:12px; background:linear-gradient(135deg,#071c22,#153b3a); box-shadow:inset 0 0 20px #000b,0 4px 12px #0007; }
         .cq-reel-column { min-width:0; display:grid; grid-template-rows:1.12fr .9fr 1.04fr .88fr 1.06fr; gap:5px; }
        .cq-reel-column:nth-child(2) { grid-template-rows:.88fr 1.12fr .94fr 1.08fr .98fr; }
        .cq-reel-column:nth-child(3) { grid-template-rows:1.02fr .86fr 1.16fr .92fr 1.04fr; }
        .cq-reel-column:nth-child(4) { grid-template-rows:.92fr 1.08fr .88fr 1.14fr .98fr; }
        .cq-reel-column:nth-child(5) { grid-template-rows:1.08fr .92fr 1.12fr .86fr 1.02fr; }
        .cq-reel-column:nth-child(6) { grid-template-rows:.9fr 1.14fr .92fr 1.06fr .98fr; }
        .cq-cell { position:relative; min-width:0; aspect-ratio:auto; min-height:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; overflow:hidden; border:1px solid color-mix(in srgb,var(--symbol-tone),#241a13 45%); border-radius:9px; background:radial-gradient(ellipse at 32% 18%,color-mix(in srgb,var(--symbol-tone),#fff 30%),transparent 48%),linear-gradient(145deg,color-mix(in srgb,var(--symbol-tone),#fff 15%),color-mix(in srgb,var(--symbol-tone),#071b25 76%)); color:var(--symbol-tone); box-shadow:inset 0 2px 2px #ffffff65,inset 0 -9px 15px #0007,0 3px 5px #0009,0 0 9px color-mix(in srgb,var(--symbol-tone),transparent 70%); }
        .cq-cell:before { content:'';position:absolute;inset:3px;border:1px solid #ffffff35;border-radius:6px;pointer-events:none;box-shadow:inset 0 0 10px #fff2; }\n        .cq-cell:after { content:'';position:absolute;top:-45%;left:-70%;width:45%;height:190%;transform:rotate(28deg);background:linear-gradient(90deg,transparent,#ffffff24,transparent);pointer-events:none; }\n        .cq-cell:hover:after {left:130%;transition:left .45s ease;}\n        .cq-cell-inner { position:relative;z-index:1;filter:drop-shadow(0 4px 3px #000b) drop-shadow(0 0 5px color-mix(in srgb,var(--symbol-tone),transparent 55%)); }\n        .cq-cell span { position:relative;z-index:1; }
        .cq-cell-inner { width:67%; aspect-ratio:1; filter:drop-shadow(0 3px 2px #0009); }.cq-cell svg { width:100%;height:100%; }
        .cq-cell span { font:700 clamp(6px,1.7vw,10px) 'Cinzel',serif; letter-spacing:.5px; color:#fff0c9;text-shadow:0 2px 2px #000; }.cq-cell.cq-scatter{border:1px solid #ffe37a;background:radial-gradient(ellipse at 50% 25%,#fff4b8,#b97916 65%,#4b2a09);box-shadow:0 0 10px #ffd34f,inset 0 0 14px #fff3;animation:cqGoldGlow 1.4s ease-in-out infinite alternate}.cq-cell.cq-scatter span{font-size:clamp(5px,1.2vw,8px);letter-spacing:.2px;color:#fff8c8;text-shadow:0 0 7px #fff1a6,0 1px 2px #4b2200}.cq-cell.cq-scatter .cq-cell-inner{filter:drop-shadow(0 0 7px #fff1a6)}@keyframes cqGoldGlow{from{filter:brightness(1);box-shadow:0 0 7px #ffcf43,inset 0 0 8px #fff3}to{filter:brightness(1.35);box-shadow:0 0 18px #ffdf62,inset 0 0 18px #fff8}}
        .cq-wild { background:linear-gradient(145deg,#f3d17b,#8b4a20 78%);color:#fff0a3; }.cq-scatter { background:linear-gradient(145deg,#ffdb7b,#9c4d16 78%);color:#fff2b4;animation:glow 2s ease-in-out infinite alternate; }
        /* Keep each tile fixed inside its own clipped cell; animate only the symbol. */
        .is-spinning .cq-reel-column { animation:none; }
        .is-spinning .cq-cell { overflow:hidden; }
         .is-spinning .cq-reel-column:not(.cq-reel-stopped) .cq-cell-inner { animation:cqSymbolSpin .42s linear infinite; will-change:transform,filter; }
         .cq-fast-spin.is-spinning .cq-reel-column:not(.cq-reel-stopped) .cq-cell-inner { animation-duration:.32s!important; }
         .cq-slow-spin.is-spinning .cq-reel-column:not(.cq-reel-stopped) .cq-cell-inner { animation-duration:.52s!important; }
         .is-spinning .cq-reel-column.cq-reel-stopped .cq-cell-inner { animation:reelSettle .28s ease both; }
         @keyframes cqSymbolSpin { 0%{transform:translateY(-38%);filter:blur(1px)} 50%{transform:translateY(38%);filter:blur(2px)} 100%{transform:translateY(-38%);filter:blur(1px)} } 72%{transform:translateY(4%);opacity:1} 100%{transform:translateY(0);opacity:1} }
        .cq-cell.cq-scatter { min-height:100%; }
        .cq-cell.cq-winning { z-index:2; animation:cqWinPulse .52s ease-in-out infinite alternate; outline:2px solid #fff2a1; outline-offset:-3px; }
        .cq-demo-ribbon { margin:-4px 0 12px; padding:7px 10px; border:1px solid #f4d27c; border-radius:8px; background:linear-gradient(90deg,#51300c,#a86a1d,#51300c); color:#fff0bd; text-align:center; font:700 10px Cinzel,serif; letter-spacing:1px; box-shadow:0 0 14px #f3c65b55; }
        @keyframes cqCellDrop { 0%{transform:translateY(-125%);opacity:.35} 72%{transform:translateY(7%);opacity:1} 88%{transform:translateY(-2%)} 100%{transform:translateY(0);opacity:1} }
        .cq-reels.is-spinning:after { content:'';position:absolute;pointer-events:none;inset:0;background:repeating-linear-gradient(180deg,transparent 0 18px,#b9f7e522 22px,transparent 28px);background-size:100% 65px;animation:waterShimmer .32s linear infinite;opacity:.65; }
        .cq-reels { position:relative; overflow:hidden; }
        .cq-cascade-win .cq-cell.cq-winning { animation: cqWinPulse .62s ease-in-out both; filter:brightness(1.45) saturate(1.35); box-shadow:0 0 18px #ffe477, inset 0 0 16px #fff7; }
        .cq-cascade-clear .cq-cell.cq-winning { animation: cqSymbolClear .72s cubic-bezier(.22,.68,.28,1) both; }
        .cq-cascade-clear .cq-cell:not(.cq-winning) { animation:none; opacity:1; transform:none; filter:none; }
        .cq-cascade-drop .cq-cell { animation:none; }
        .cq-cascade-drop .cq-cell.cq-dropping { animation: waterDrop .34s cubic-bezier(.16,.58,.22,1) both; }\n        .cq-cascade-drop .cq-cell:nth-child(1) { animation-delay:0s; }\n        .cq-cascade-drop .cq-cell:nth-child(2) { animation-delay:.14s; }\n        .cq-cascade-drop .cq-cell:nth-child(3) { animation-delay:.28s; }\n        .cq-cascade-drop .cq-cell:nth-child(4) { animation-delay:.42s; }\n        .cq-cascade-drop .cq-cell:nth-child(5) { animation-delay:.56s; }
        .cq-cascade-callout { position:absolute; z-index:4; top:50%; left:50%; transform:translate(-50%,-50%); padding:7px 20px; border:2px solid #ffe27c; border-radius:30px; color:#fff4bd; background:#41220ddd; box-shadow:0 0 24px #ffcf58; font:800 clamp(20px,5vw,32px) Cinzel,serif; text-shadow:0 2px #8a3b10; pointer-events:none; animation:cqWinLabel .62s ease both; }
        @keyframes cqWinPulse { 0%{transform:scale(1);filter:brightness(1)} 35%{transform:scale(1.07);filter:brightness(1.8)} 100%{transform:scale(1.03);filter:brightness(1.5)} }
        @keyframes cqSymbolClear { 0%{opacity:1;transform:scale(1);filter:brightness(1.5)} 45%{opacity:.85;transform:scale(1.12);filter:brightness(2)} 100%{opacity:0;transform:scale(.12) rotate(12deg);filter:brightness(.65)} }
        @keyframes cqWinLabel { 0%{opacity:0;transform:translate(-50%,-50%) scale(.55)} 35%{opacity:1;transform:translate(-50%,-50%) scale(1.12)} 100%{opacity:1;transform:translate(-50%,-50%) scale(1)} }
        @keyframes reelSettle { 0%{transform:translateY(-9px);filter:blur(2px);opacity:.55} 55%{transform:translateY(3px);filter:blur(.6px);opacity:1} 78%{transform:translateY(-2px)} 100%{transform:translateY(0);filter:blur(0);opacity:1} }
        @keyframes waterDrop { 0%{transform:translateY(-115%);opacity:.2;filter:none} 68%{transform:translateY(4%);opacity:1;filter:none} 88%{transform:translateY(-2%)} 100%{transform:translateY(0);opacity:1;filter:none} } 42%{opacity:.45;filter:none} 72%{opacity:.9;filter:none} 88%{transform:translateY(5%);opacity:1;filter:none} 95%{transform:translateY(-1%)} 100%{transform:translateY(0);opacity:1;filter:none} }
        @keyframes waterShimmer { from{background-position-y:0}to{background-position-y:65px} }\n        @media (prefers-reduced-motion: reduce) { .cq-spin-burst:before,.cq-spin-burst:after,.is-spinning .cq-reel-column,.is-spinning .cq-cell,.cq-reels.is-spinning:after,.cq-spin:not(:disabled),.cq-scatter { animation-duration:.01ms !important; animation-iteration-count:1 !important; } }
        @keyframes reel { 0%{transform:translateY(-5px);filter:blur(1px)}50%{transform:translateY(5px);filter:blur(2px)}100%{transform:translateY(-5px);filter:blur(1px)} }
        @keyframes glow { from{box-shadow:inset 0 0 12px #ffdc7a55,0 0 2px #f5bd56}to{box-shadow:inset 0 0 20px #ffdc7aaa,0 0 12px #f5bd56} }
        .cq-bonus-active { animation: bonusPulse .45s ease-in-out 3; }
        .cq-bonus-overlay { position:absolute; z-index:5; inset:48px 8px 100px; display:grid; place-items:center; background:#061a20c9; backdrop-filter:blur(3px); border-radius:14px; animation:bonusFade 1.8s ease both; }
        .cq-bonus-card { width:min(90%,360px); padding:24px 12px; text-align:center; border:2px solid #ffdc7b; border-radius:16px; background:linear-gradient(145deg,#8b4b1d,#193f3a 75%); box-shadow:0 0 35px #f6c45c99,inset 0 0 20px #fff2; animation:bonusPop .35s cubic-bezier(.2,1.5,.5,1); }
        .cq-bonus-card span { display:block; color:#ffe6a0; font:700 11px Cinzel,serif; letter-spacing:2px; }
        .cq-bonus-card strong { display:block; margin:8px 0 3px; color:#fff1a3; font:800 clamp(27px,7vw,54px) Cinzel,serif; letter-spacing:.12em; white-space:nowrap; text-shadow:0 0 8px #ffd34f,0 0 22px #ffb21c,0 4px 2px #4a2400; animation:cqGoldGlow 1s ease-in-out infinite alternate; }
        .cq-bonus-card .cq-scatter-stack { display:flex; flex-direction:column; align-items:center; gap:0; margin:7px auto 9px; line-height:.88; font-size:clamp(18px,5vw,31px); letter-spacing:.12em; white-space:normal; }
        .cq-bonus-card .cq-scatter-stack span { color:#fff4b0; font-family:Cinzel,serif; font-weight:800; letter-spacing:.12em; line-height:.95; text-shadow:0 0 7px #fff1a6,0 0 16px #ffd34f,0 2px 2px #4a2400; animation:cqGoldGlow 1s ease-in-out infinite alternate; }
        .cq-bonus-card b { display:block;margin:0 0 10px;color:#ffdc7a;font:700 17px Cinzel,serif;letter-spacing:2px;text-shadow:0 0 12px #ffcf57; }
        .cq-bonus-card small { color:#bde0c9; font:600 9px Cinzel,serif; letter-spacing:1px; }
        @keyframes bonusPop { from{transform:scale(.5) rotate(-5deg);opacity:0}to{transform:scale(1);opacity:1} }
        @keyframes bonusFade { 0%,85%{opacity:1}100%{opacity:0;pointer-events:none} }
        @keyframes bonusPulse { 50%{box-shadow:0 0 0 5px #f4d078,0 0 38px #f4c45c99} }
        .cq-round-win { margin:9px 2px 0;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;color:#b9d8ca;font-size:11px; }
        .cq-round-win strong { color:#ffe09a;font:700 15px 'Cinzel',serif;white-space:nowrap; }.cq-round-win small {font:500 9px 'Kanit',sans-serif;color:#a9c6b5}
        .cq-total-overlay { position:absolute;z-index:8;inset:0;display:grid;place-items:center;padding:18px;background:#031419df;backdrop-filter:blur(5px); }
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
        .cq-spin-stack { display:flex;flex-direction:column;align-items:center;gap:7px;justify-self:center; }.cq-speed-toggle {display:flex;align-items:center;justify-content:center;gap:4px;min-width:66px;padding:4px 9px;border:1px solid #d4b56c;border-radius:16px;background:linear-gradient(145deg,#173c3a,#0a242b);color:#d9c99e;font:700 10px Kanit,sans-serif;cursor:pointer}.cq-speed-toggle span{font-size:13px;color:#8a9b9a}.cq-speed-toggle.is-fast{border-color:#ffda65;background:linear-gradient(145deg,#a96a18,#58330e);color:#fff0b2;box-shadow:0 0 12px #ffc94c66}.cq-speed-toggle.is-fast span{color:#ffe36a}.cq-speed-toggle:disabled{opacity:.55}.cq-fast-spin.is-spinning .cq-reel-column{animation-duration:.42s!important}.cq-fast-spin.is-spinning .cq-reel-column:nth-child(2){animation-duration:.48s!important}.cq-fast-spin.is-spinning .cq-reel-column:nth-child(3){animation-duration:.54s!important}.cq-fast-spin.is-spinning .cq-reel-column:nth-child(4){animation-duration:.60s!important}.cq-fast-spin.is-spinning .cq-reel-column:nth-child(5){animation-duration:.66s!important}.cq-fast-spin.is-spinning .cq-reel-column:nth-child(6){animation-duration:.72s!important}.cq-slow-spin.is-spinning .cq-reel-column{animation-duration:2.25s!important}.cq-slow-spin.is-spinning .cq-reel-column:nth-child(2){animation-duration:2.55s!important}.cq-slow-spin.is-spinning .cq-reel-column:nth-child(3){animation-duration:2.85s!important}.cq-slow-spin.is-spinning .cq-reel-column:nth-child(4){animation-duration:3.15s!important}.cq-slow-spin.is-spinning .cq-reel-column:nth-child(5){animation-duration:3.45s!important}.cq-slow-spin.is-spinning .cq-reel-column:nth-child(6){animation-duration:3.8s!important}.cq-music-toggle{display:flex;align-items:center;justify-content:center;gap:4px;min-width:66px;padding:4px 9px;border:1px solid #6b9c8d;border-radius:16px;background:linear-gradient(145deg,#173c3a,#0a242b);color:#a9c8b8;font:700 10px Kanit,sans-serif;cursor:pointer}.cq-music-toggle.is-on{border-color:#8fe4ad;color:#d7ffdf;background:linear-gradient(145deg,#1d6747,#0a332a);box-shadow:0 0 12px #71e69a55}.cq-spin { position:relative;isolation:isolate;overflow:visible;width:clamp(60px,15vw,84px);height:clamp(60px,15vw,84px);justify-self:center;border:5px solid #f5d16d;border-radius:50%;background:radial-gradient(circle at 35% 25%,#ffdc79,#e17b22 58%,#8c3e13);box-shadow:0 5px 0 #633014,0 8px 16px #0008,inset 0 2px 5px #fff9;color:#fff2bd;font-size:52px;line-height:1;text-shadow:0 3px 3px #77320d;cursor:pointer; }.cq-spin:before,.cq-spin:after {content:"";position:absolute;inset:-7px;border:2px solid #ffe69a;border-radius:50%;opacity:0;pointer-events:none;z-index:-1}.cq-spin-burst:before {animation:cqSpinRing .85s ease-out both}.cq-spin-burst:after {inset:-15px;border-color:#fff3b5;box-shadow:0 0 18px #ffd66b,0 0 38px #ffb52f;animation:cqSpinFlash .72s ease-out both}.cq-spin-burst {animation:cqSpinPress .9s ease-out both!important}.cq-spin:active {transform:translateY(3px);box-shadow:0 2px 0 #633014,0 4px 8px #0008}.cq-spin:disabled {opacity:.7}.cq-spin:not(:disabled) {animation:spinAura 2s ease-in-out infinite alternate}@keyframes spinAura {from{filter:drop-shadow(0 0 3px #f9bd55)}to{filter:drop-shadow(0 0 13px #ffe49a)}}.cq-spinner {display:inline-block;width:27px;height:27px;border:4px solid #fff8;border-top-color:#fff;border-radius:50%;animation:turn .6s linear infinite}@keyframes turn{to{transform:rotate(360deg)}}@keyframes cqSpinRing{0%{transform:scale(.72);opacity:.95}100%{transform:scale(2.65);opacity:0}}@keyframes cqSpinFlash{0%{transform:scale(.7);opacity:1}55%{opacity:.75}100%{transform:scale(1.8);opacity:0}}@keyframes cqSpinPress{0%,100%{filter:brightness(1)}18%{filter:brightness(1.8) drop-shadow(0 0 18px #fff0a6)}45%{filter:brightness(1.35) drop-shadow(0 0 25px #ffc247)}}
        .cq-autoplay {display:block;color:#8ee0bb;font:600 7px Cinzel,serif;letter-spacing:1px;animation:glow 1s ease-in-out infinite alternate}.cq-free strong {display:block;font:700 22px 'Cinzel',serif;color:#ffdb7b;margin-top:2px}
        .cq-auto-panel{display:grid;grid-template-columns:1fr 92px 1.2fr;align-items:center;gap:8px;margin-top:10px;padding:9px;border:1px solid #b58a50;border-radius:12px;background:#09242ecc}.cq-auto-panel label{font-size:11px;color:#f6d995}.cq-auto-panel input{width:100%;min-width:0;height:38px;padding:0 7px;border:1px solid #b58a50;border-radius:8px;background:#0b292d;color:#ffe09a;text-align:center;font:700 15px Kanit,sans-serif}.cq-auto-panel button{min-height:38px;border:1px solid #f4d27c;border-radius:9px;background:linear-gradient(135deg,#e9bd60,#9a511c);color:#2e1a0c;font:700 12px Kanit,sans-serif}.cq-auto-panel button:disabled{opacity:.55}.cq-rules {display:flex;justify-content:center;flex-wrap:wrap;gap:8px 16px;padding:12px 0 0;color:#a9c6b5;font-size:10px}.cq-rules b {color:#f6ce78}
        .cq-reel-column { min-width:0; display:grid; grid-template-rows:repeat(5,minmax(0,1fr)); gap:5px; }
        .cq-footer {padding:22px 0 0;text-align:center;color:#7da99b;font:600 9px 'Cinzel',serif;letter-spacing:2px}.cq-footer span {color:#d4a64d;padding:0 6px}
        @media(max-width:440px){.cq-page{padding:14px 8px 28px}.cq-machine{padding:8px;border-width:2px}.cq-reels{gap:3px;padding:5px}.cq-controls{gap:3px;padding:10px 4px}.cq-auto-panel{grid-template-columns:1fr 78px;gap:6px}.cq-auto-panel button{grid-column:1/-1}.cq-winbar{flex-direction:column;gap:2px}.cq-machine-top{font-size:8px}.cq-ways{letter-spacing:0}}
      `}</style>
    </main>
  );
}
