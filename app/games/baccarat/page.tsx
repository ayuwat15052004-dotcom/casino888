"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
type Side = "PLAYER" | "BANKER" | "TIE";
type Card = { rank: string; suit: string; value: number };
type GameResult = { winner: Side; player_cards: Card[]; banker_cards: Card[]; player_total: number; banker_total: number; payout: number; bet_total: number; balance_after: number };
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const CHIPS = [10, 25, 100, 500];
const emptyBets = (): Record<Side, number> => ({ PLAYER: 0, BANKER: 0, TIE: 0 });
function cardTotal(cards: Card[]) { return cards.reduce((sum, card) => sum + card.value, 0) % 10; }
function chip(amount: number, color: "red" | "green" | "gold") {
  if (!amount) return null;
  return <span className={`baccarat-table-chip ${color}`}><i>♛</i><small>{amount.toLocaleString()}</small></span>;
}
function CardFace({ card, revealed }: { card: Card; revealed: boolean }) {
  const red = card.suit === "♥" || card.suit === "♦";
  return <div className={`baccarat-card ${revealed ? "revealed" : "face-down"} ${red ? "red" : "black"}`}>
    <div className="baccarat-card-inner">
      <div className="baccarat-card-front"><b>{card.rank}</b><span>{card.suit}</span><i>{card.suit}</i></div>
      <div className="baccarat-card-back"><span>♛</span><small>CASINO888</small></div>
    </div>
  </div>;
}

export default function BaccaratPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [minBet, setMinBet] = useState(1);
  const [maxBet, setMaxBet] = useState(5000);
  const [disclosedWinRate, setDisclosedWinRate] = useState(25);
  const [payouts, setPayouts] = useState({ PLAYER: 2, BANKER: 1.95, TIE: 9 });
  const [selected, setSelected] = useState(25);
  const [allInMode, setAllInMode] = useState(false);
  const [bets, setBets] = useState<Record<Side, number>>(emptyBets);
  const [round, setRound] = useState<GameResult | null>(null);
  const [pendingRound, setPendingRound] = useState<GameResult | null>(null);
  const [shownPlayer, setShownPlayer] = useState(0);
  const [shownBanker, setShownBanker] = useState(0);
  const [busy, setBusy] = useState(false);
  const [sound, setSound] = useState(true);
  const [notice, setNotice] = useState("เลือกฝั่งเดิมพัน แล้วกดแจกไพ่");
  const audio = useRef<AudioContext | null>(null);
  const requestId = useRef<string | null>(null);
  const betTotal = bets.PLAYER + bets.BANKER + bets.TIE;
  const points = useMemo(() => round ? { player: round.player_total, banker: round.banker_total } : null, [round]);

  function tone(freq: number, duration = .12, type: OscillatorType = "sine", volume = .1) {
    if (!sound || typeof window === "undefined") return;
    try {
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audio.current) audio.current = new Ctx();
      const ctx = audio.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + duration + .03);
    } catch {}
  }
  function cardSound() {
    if (!sound || typeof window === "undefined") return;
    tone(720,.045,"triangle",.055);
    window.setTimeout(()=>tone(390,.07,"sine",.035),35);
  }
  function pause(ms: number) { return new Promise<void>(resolve => window.setTimeout(resolve, ms)); }
  function soundSequence(kind: "chip" | "deal" | "win" | "lose") {
    if (kind === "chip") { tone(480,.1,"triangle"); window.setTimeout(()=>tone(760,.09),55); }
    if (kind === "deal") { tone(125,.32,"triangle",.12); window.setTimeout(()=>tone(185,.26,"triangle",.09),230); }
    if (kind === "win") [523,659,784,1047,1319].forEach((f,i)=>window.setTimeout(()=>tone(f,.34,"triangle",.12),i*115));
    if (kind === "lose") [240,196,147].forEach((f,i)=>window.setTimeout(()=>tone(f,.35,"sawtooth",.08),i*160));
  }
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!active) return;
      if (!auth.user) { setNotice("กรุณาเข้าสู่ระบบสมาชิกก่อนเล่น"); return; }
      const { data, error } = await supabase.rpc("c8_baccarat_get_status");
      if (!active) return;
      if (error || !data) { setNotice(error?.message || "โหลดบัญชีสมาชิกไม่สำเร็จ"); return; }
      setBalance(Number(data.balance));
      setMinBet(Number(data.min_bet)); setMaxBet(Number(data.max_bet));
      setDisclosedWinRate(Number(data.disclosed_win_rate ?? 25));
      setPayouts({ PLAYER:Number(data.player_payout), BANKER:Number(data.banker_payout), TIE:Number(data.tie_payout) });
    })();
    return () => { active = false; };
  }, []);

  function addBet(side: Side) {
    if (busy || round) return;
    if (allInMode) {
      if (balance === null) return;
      const otherBets = betTotal - bets[side];
      const allInAmount = balance - otherBets;
      if (allInAmount < minBet) { setNotice("ยอดเงินคงเหลือไม่เพียงพอสำหรับ ALL IN"); return; }
      if (otherBets + allInAmount > maxBet) { setNotice(`ALL IN เกินวงเงินเดิมพันสูงสุด ${maxBet.toLocaleString()} เครดิต`); return; }
      setBets(v => ({ ...v, [side]: allInAmount }));
      setAllInMode(false);
      setNotice(`ALL IN · ทุ่มยอดเงินคงเหลือทั้งหมด ${balance.toLocaleString()} เครดิต ที่ ${side}`);
      soundSequence("chip");
      return;
    }
    if (balance === null || balance < betTotal + selected) { setNotice("ยอดเงินคงเหลือไม่เพียงพอ"); tone(145,.2,"square"); return; }
    if (betTotal + selected > maxBet) { setNotice(`ยอดเดิมพันรวมสูงสุด ${maxBet.toLocaleString()} เครดิต`); return; }
    setBets(v => ({...v,[side]:v[side]+selected}));
    setNotice(`เลือกเดิมพัน ${(betTotal+selected).toLocaleString()} เครดิต · ยอดจะถูกหักเมื่อกดแจกไพ่`);
    soundSequence("chip");
  }
  function clearBets() {
    if (busy || round) return;
    setBets(emptyBets()); setNotice("ล้างรายการเดิมพันแล้ว"); tone(320);
  }
  async function deal() {
    if (busy || round || betTotal < minBet) { if (betTotal < minBet) setNotice(`เดิมพันรวมขั้นต่ำ ${minBet} เครดิต`); return; }
    setBusy(true); setNotice("กำลังแจกไพ่และบันทึกผลเดิมพัน..."); soundSequence("deal");
    requestId.current = crypto.randomUUID();
    try {
      const { data, error } = await supabase.rpc("c8_baccarat_play", {
        p_bets: bets, p_request_id: requestId.current
      });
      if (error || !data) throw new Error(error?.message || "บันทึกผลการเดิมพันไม่สำเร็จ");
      const next: GameResult = {
        winner:data.winner, player_cards:data.player_cards, banker_cards:data.banker_cards,
        player_total:Number(data.player_total), banker_total:Number(data.banker_total),
        payout:Number(data.payout), bet_total:Number(data.bet_total), balance_after:Number(data.balance_after)
      };
      setBalance(next.balance_after);
      setPendingRound(next); setShownPlayer(0); setShownBanker(0);
      setNotice("กำลังเปิดไพ่… ลุ้นผลไปพร้อมกัน");
      await pause(900);
      const cardCount = Math.max(next.player_cards.length, next.banker_cards.length);
      for (let i = 0; i < cardCount; i++) {
        if (next.player_cards[i]) { setShownPlayer(i + 1); cardSound(); await pause(1650); }
        if (next.banker_cards[i]) { setShownBanker(i + 1); cardSound(); await pause(720); }
      }
      await pause(700);
      setRound(next);
      if (next.payout > 0) soundSequence("win"); else soundSequence("lose");
      setNotice(next.payout > 0 ? `ผล ${next.winner} · รับเครดิตคืนและรางวัล ${next.payout.toLocaleString()}` : `ผล ${next.winner} · รอบนี้ไม่มีเงินรางวัล`);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally { setBusy(false); requestId.current = null; }
  }
  function nextRound() { setBets(emptyBets()); setRound(null); setPendingRound(null); setShownPlayer(0); setShownBanker(0); setNotice("เลือกเดิมพันสำหรับรอบถัดไป"); }
  return <main className="baccarat-shell">
    <style jsx global>{`
      *{box-sizing:border-box}.baccarat-shell{min-height:100vh;background:repeating-linear-gradient(0deg,#17110d 0 17px,#302018 18px 21px,#100d0b 22px 38px),radial-gradient(ellipse at 50% 30%,#493023,#100c09 75%);color:#f8edc5;font-family:Georgia,'Times New Roman',serif;padding:14px 14px 30px;overflow:hidden}
      .baccarat-top{max-width:1100px;margin:0 auto 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}.baccarat-brand{font-family:Georgia,serif;font-size:clamp(22px,4.5vw,34px);font-weight:900;letter-spacing:2.5px;color:#fff1b8;background:linear-gradient(180deg,#fffef0 0%,#ffe9a0 30%,#e9bd52 62%,#fff0b5 78%,#a87520 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 0 #fff2b0) drop-shadow(0 3px 0 #80551a) drop-shadow(0 6px 7px #00150d);text-shadow:0 2px 8px #000}.baccarat-sub{font:800 11px Arial,sans-serif;letter-spacing:3.2px;color:#fff0b8;margin-top:6px;text-shadow:0 1px 0 #8b6728,0 2px 5px #00170f;opacity:.98}.baccarat-tools{display:flex;gap:8px}.baccarat-tools button{border:1px solid #d6b45c;border-radius:9px;background:linear-gradient(#b82b24,#6f100f);color:white;font-size:20px;width:46px;height:42px}
      .baccarat-table{max-width:1100px;width:100%;margin:10px auto 18px;border:16px solid #4b2616;border-radius:48% 48% 43% 43%/24% 24% 22% 22%;background:radial-gradient(ellipse at 50% 38%,#b94a35 0%,#963323 48%,#76251f 78%,#4d1717 100%);box-shadow:inset 0 0 0 4px #f2d47a,inset 0 0 0 9px #8c5726,inset 0 12px 32px #ffd9a51c,inset 0 -35px 50px #310b0b99,0 8px 0 #241208,0 22px 42px #000b;min-height:610px;padding:26px 24px 34px;position:relative;isolation:isolate;overflow:hidden;transform:perspective(1100px) rotateX(1deg)}
      .baccarat-table:before{content:"";position:absolute;inset:9px;border-radius:inherit;pointer-events:none;z-index:-1;background:repeating-linear-gradient(117deg,#ffffff08 0 1px,#001b1208 1px 3px,transparent 3px 6px),radial-gradient(ellipse at 50% 15%,#ffffff12,transparent 58%);box-shadow:inset 0 0 35px #001b1266}
      .baccarat-table:after{content:"";position:absolute;left:7%;right:7%;bottom:10px;height:2px;background:linear-gradient(90deg,transparent,#d9bd6a99,transparent);pointer-events:none}
      .baccarat-heading{text-align:center;font-family:Georgia,serif;font-weight:900;font-style:italic;font-size:clamp(30px,6vw,50px);letter-spacing:2px;color:#fff2bd;background:linear-gradient(180deg,#fffdf0 0%,#ffe9a1 35%,#dcae42 68%,#fff0b2 82%,#9b6a1b 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 0 #765018) drop-shadow(0 5px 7px #00180f);text-shadow:0 2px 1px #39250b,0 5px 12px #0009}.baccarat-labels{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:12px auto 0;max-width:720px;text-align:center;color:#fff0b2;font:900 clamp(17px,3vw,21px) Arial,sans-serif;letter-spacing:3px;text-shadow:0 1px 0 #fff5ca,0 3px 0 #98712c,0 5px 8px #001b12}.baccarat-hands{display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:720px;margin:10px auto 0;perspective:900px}.baccarat-hand{min-height:140px;display:flex;justify-content:center;align-items:center;gap:8px;border-right:1px solid #d8c47a66}.baccarat-hand:last-child{border:0}.baccarat-card{width:clamp(58px,8vw,84px);height:clamp(88px,12vw,122px);perspective:700px;flex:none;animation:cardDeal .42s cubic-bezier(.2,.8,.2,1) both}.baccarat-card-inner{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform 1.65s cubic-bezier(.16,.72,.18,1);border-radius:8px;box-shadow:1px 2px 0 #aaa,2px 4px 0 #777,0 9px 16px #00170fc9}.baccarat-card.face-down .baccarat-card-inner{transform:rotateY(180deg)}.baccarat-card.revealed .baccarat-card-inner{transform:rotateY(0deg)}.baccarat-card-front,.baccarat-card-back{position:absolute;inset:0;backface-visibility:hidden;border-radius:8px}.baccarat-card-front{background:linear-gradient(120deg,#fff 0%,#f8f6ec 48%,#d8d3c5 100%);border:1px solid #fff;box-shadow:inset 0 0 0 2px #ffffffaa;display:flex;flex-direction:column;padding:7px;font:bold 20px Georgia}.baccarat-card-front span{font-size:22px}.baccarat-card-front i{position:absolute;right:8px;bottom:6px;font-size:26px;font-style:normal}.baccarat-card.red .baccarat-card-front{color:#bd2222}.baccarat-card.black .baccarat-card-front{color:#161616}.baccarat-card-back{transform:rotateY(180deg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#f4d77e;border:4px double #e7ca79;background:repeating-linear-gradient(45deg,#75191b 0 5px,#8d2225 5px 10px,#681417 10px 15px);box-shadow:inset 0 0 0 3px #4c0d10,inset 0 0 0 6px #e7ca79}.baccarat-card-back span{font-size:34px}.baccarat-card-back small{font:bold 7px Arial;letter-spacing:1px}.baccarat-empty{border:1px solid #d8c47a99;border-radius:10px;width:70px;height:100px;display:grid;place-items:center;color:#d9c47d;font-size:28px;background:linear-gradient(145deg,#ffffff0d,#00190f33);box-shadow:inset 0 0 18px #00190f66,0 6px 14px #00190f66}.baccarat-score{text-align:center;color:#fff7d7;font:900 clamp(18px,3.5vw,24px) Arial,sans-serif;letter-spacing:.7px;margin:2px 0 14px;text-shadow:0 1px 0 #fff,0 3px 0 #89652c,0 5px 8px #000}.baccarat-divider{max-width:760px;margin:0 auto 14px;border-top:1px solid #e3cf8a99;border-bottom:1px solid #d7c17b33;height:12px}
      .baccarat-betrow{position:absolute;left:7%;right:7%;bottom:38px;display:grid;grid-template-columns:1fr 1.1fr 1fr;gap:0;max-width:900px;margin:0 auto;perspective:800px;border-top:1px solid #f5d88a99;padding-top:12px}.baccarat-bet{position:relative;isolation:isolate;overflow:visible;border:0;border-right:1px solid #f2d58a88;border-radius:0;background:linear-gradient(180deg,#ffffff08,#4b111122);min-height:112px;color:#fff0c2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;box-shadow:none;cursor:pointer;transition:transform .16s,filter .16s}.baccarat-bet:last-child{border-right:0}.baccarat-bet:active{transform:translateY(3px);filter:brightness(1.12);box-shadow:inset 0 3px 10px #2b080877}.baccarat-bet strong{font:900 clamp(16px,3vw,23px) Arial,sans-serif;letter-spacing:1.5px;color:#fff5cf;text-shadow:0 1px 0 #fff,0 2px 0 #96712f,0 4px 7px #001b12}.baccarat-bet small{font:12px Arial;color:#e4d59b}.baccarat-bet em{font:bold 16px Arial;color:#fff;text-shadow:0 2px 4px #000}.baccarat-table:before{content:"";position:absolute;inset:12px 3%;border:2px solid #f3d98a99;border-radius:48% 48% 43% 43%/24% 24% 22% 22%;pointer-events:none;z-index:-1;box-shadow:inset 0 0 35px #3b0c0c66,0 0 0 5px #5b211b66}.baccarat-table:after{content:"CASINO888  •  BACCARAT";position:absolute;bottom:13px;left:0;right:0;text-align:center;font:900 10px Arial,sans-serif;letter-spacing:5px;color:#f3d98a77;pointer-events:none}.baccarat-table-chip{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none}.baccarat-table-chip i{width:24px!important;height:24px!important;min-width:24px!important;min-height:24px!important;border-radius:50%;display:grid;place-items:center;border:2px dashed #fff;color:#fff;font:900 8px Arial;font-style:normal;text-shadow:0 1px 2px #000;box-shadow:inset 0 1px 2px #fff8,inset 0 -2px 4px #0009,0 2px 4px #0009}.baccarat-table-chip small{font:900 10px Arial;color:#fff4c5;text-shadow:0 2px 4px #000}.baccarat-table-chip.red i{background:radial-gradient(circle at 32% 25%,#ff8580,#b9272b 55%,#590d12)}.baccarat-table-chip.green i{background:radial-gradient(circle at 32% 25%,#75e4a6,#138c58 55%,#06452b)}.baccarat-table-chip.gold i{background:radial-gradient(circle at 32% 25%,#ffe78a,#d4a51d 55%,#76500a)}.baccarat-table-chip.empty{display:none}.baccarat-bet.active{outline:2px solid #ffe18a;outline-offset:-5px;background:linear-gradient(180deg,#ffdf7a22,#4b111144);box-shadow:0 0 22px #f5d56a66,inset 0 0 20px #f5d56a22}.baccarat-controls{max-width:820px;margin:18px auto 0;display:flex;justify-content:center;align-items:center;gap:9px;flex-wrap:wrap}.baccarat-chip{width:50px;height:50px;border-radius:50%;border:4px dashed #ffffffb8;box-shadow:inset 0 2px 4px #ffffff66,inset 0 -5px 8px #0008,0 5px 0 #172019,0 8px 12px #0009;color:white;font:bold 13px Arial;cursor:pointer;position:relative;text-shadow:0 1px 3px #000}.baccarat-chip:after{content:"";position:absolute;inset:5px;border:1px solid #ffffff99;border-radius:50%;box-shadow:inset 0 0 5px #0005}.baccarat-chip.active{outline:3px solid #fff2a6;transform:translateY(-5px) rotate(-8deg)}.chip-10{background:radial-gradient(circle at 32% 25%,#ff8580,#b9272b 55%,#590d12)}.chip-25{background:radial-gradient(circle at 32% 25%,#75e4a6,#138c58 55%,#06452b)}.chip-100{background:radial-gradient(circle at 32% 25%,#888,#222 55%,#050505)}.chip-500{background:radial-gradient(circle at 32% 25%,#ffe78a,#d4a51d 55%,#76500a)}.baccarat-action{border:1px solid #e4c46a;border-radius:9px;padding:12px 20px;background:linear-gradient(#b42a22,#68100e);color:#fff;font:bold 14px Arial;letter-spacing:1px;cursor:pointer}.baccarat-action:disabled{opacity:.45;cursor:not-allowed}.baccarat-action.all-in-active{background:linear-gradient(#f2d36f,#a66b13);color:#241604;border-color:#fff0a8;box-shadow:0 0 16px #f5d56a99}.baccarat-money{max-width:820px;margin:12px auto 0;display:flex;justify-content:space-between;gap:12px;font:bold 14px Arial;color:#f4df9a}.baccarat-notice{text-align:center;color:#e6d59c;font:12px Arial;margin:14px auto 0;max-width:820px}
      .baccarat-overlay{position:fixed;inset:0;z-index:20;background:#00170edb;display:grid;place-items:center;padding:20px;animation:fadeIn .25s}.baccarat-result{width:min(92vw,650px);border:4px solid #d7b95e;border-radius:22px;background:linear-gradient(145deg,#075b39,#012d20);box-shadow:0 20px 80px #000b,inset 0 0 30px #d9bd5533;text-align:center;padding:34px 20px;animation:pop .35s}.baccarat-result h2{font-family:Georgia,serif;font-weight:900;font-size:clamp(34px,8vw,66px);margin:0 0 12px;color:#fff1b5;background:linear-gradient(180deg,#fffef0 0%,#ffe9a0 36%,#d7a63d 70%,#fff0b5 86%,#94631a 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 0 #765018) drop-shadow(0 5px 8px #000)}.baccarat-result p{font:bold 20px Arial;color:#fff;margin:8px}.baccarat-result button{margin-top:18px}.baccarat-result.loss h2{background:linear-gradient(180deg,#fff2ef 0%,#ffb6a8 42%,#d45b55 72%,#ffe0d8 88%,#76201e 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}.baccarat-admin{max-width:820px;margin:18px auto;padding:14px;border:1px solid #b99d59;border-radius:12px;background:#042e22;color:#f5e4b4;font:13px Arial}.baccarat-admin h3{margin:0 0 10px}.baccarat-admin-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}.baccarat-admin label{display:flex;flex-direction:column;gap:5px}.baccarat-admin input{width:100%;min-width:0;padding:9px;border-radius:7px;border:1px solid #b9a36d;background:#f7f4e9;color:#1d2b23}@keyframes cardDeal{from{opacity:0;transform:translateY(-24px) rotateY(-28deg) scale(.88)}to{opacity:1;transform:rotateY(-5deg) rotateX(2deg) scale(1)}}@keyframes pop{from{transform:scale(.75);opacity:0}to{transform:scale(1);opacity:1}}@keyframes fadeIn{from{opacity:0}to{opacity:1}}
      @media(max-width:600px){.baccarat-shell{padding:10px 8px 22px}.baccarat-table{padding:18px 9px 20px;min-height:485px;border-width:8px;border-radius:48% 48% 30% 30%/13% 13% 16% 16%}.baccarat-heading{font-size:clamp(27px,7vw,38px)}.baccarat-labels{margin-top:8px;letter-spacing:2px}.baccarat-hands{gap:2px;margin-top:8px}.baccarat-hand{min-height:100px}.baccarat-betrow{left:4%;right:4%;bottom:34px;gap:0;padding-top:8px}.baccarat-bet{min-height:100px;gap:6px}.baccarat-bet strong{font-size:clamp(13px,3.5vw,18px);letter-spacing:.5px}.baccarat-bet small{font-size:10px}.baccarat-bet em{font-size:14px}.baccarat-table-chip{top:3px}.baccarat-controls{gap:7px}.baccarat-chip{width:42px;height:42px}.baccarat-action{padding:11px 13px}.baccarat-money{font-size:12px}.baccarat-admin-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `}</style>
    <div style={{maxWidth:1100,margin:"0 auto 12px",padding:"10px 14px",border:"1px solid #d6b45b",borderRadius:10,background:"rgba(0,0,0,.25)",color:"#ffe8a0",fontFamily:"Arial,sans-serif",fontSize:13}}>管理者が設定した純利益ベースの勝率： <b style={{fontSize:18}}>{disclosedWinRate.toLocaleString("th-TH",{maximumFractionDigits:1})}%</b> · 敗北確率 {(100-disclosedWinRate).toLocaleString("th-TH",{maximumFractionDigits:1})}% · この設定は保存後の新しいラウンドから適用されます</div>
    <header className="baccarat-top"><div><div className="baccarat-brand">CASINO888 · BACCARAT</div><div className="baccarat-sub">THE IMPERIAL TABLE EXPERIENCE</div></div><div className="baccarat-tools"><button aria-label="เสียง" onClick={()=>setSound(v=>!v)}>{sound?"🔊":"🔇"}</button><button aria-label="กลับ" onClick={()=>history.back()}>✕</button></div></header>
    <section className="baccarat-table">
      <div className="baccarat-heading">Baccarat</div>
      <div className="baccarat-labels"><div>PLAYER</div><div>BANKER</div></div>
      <div className="baccarat-hands"><div className="baccarat-hand">{pendingRound ? pendingRound.player_cards.map((c,i)=><CardFace key={i} card={c} revealed={i<shownPlayer}/>) : <div className="baccarat-empty">♠</div>}</div><div className="baccarat-hand">{pendingRound ? pendingRound.banker_cards.map((c,i)=><CardFace key={i} card={c} revealed={i<shownBanker}/>) : <div className="baccarat-empty">♥</div>}</div></div>
      <div className="baccarat-score">{round?`PLAYER ${round.player_total} — BANKER ${round.banker_total}`:busy?"DEALING…":"PLACE YOUR BETS"}</div><div className="baccarat-divider"/>
      <div className="baccarat-betrow">
        <button className={`baccarat-bet ${bets.PLAYER?"active":""}`} onClick={()=>addBet("PLAYER")}>{chip(bets.PLAYER,"red")}<strong>PLAYER</strong><small>จ่าย {payouts.PLAYER.toFixed(2)} เท่า</small><em>{bets.PLAYER.toLocaleString()}</em></button>
        <button className={`baccarat-bet ${bets.TIE?"active":""}`} onClick={()=>addBet("TIE")}>{chip(bets.TIE,"green")}<strong>TIE</strong><small>จ่าย {payouts.TIE.toFixed(2)} เท่า</small><em>{bets.TIE.toLocaleString()}</em></button>
        <button className={`baccarat-bet ${bets.BANKER?"active":""}`} onClick={()=>addBet("BANKER")}>{chip(bets.BANKER,"gold")}<strong>BANKER</strong><small>จ่าย {payouts.BANKER.toFixed(2)} เท่า</small><em>{bets.BANKER.toLocaleString()}</em></button>
      </div>
    </section>
    <div className="baccarat-money"><span>เดิมพันรวม · {betTotal.toLocaleString()} เครดิต</span><span>ยอดเงินคงเหลือ · {balance===null?"กำลังโหลด":balance.toLocaleString()} เครดิต</span></div>
    <div className="baccarat-controls">{CHIPS.map(v=><button key={v} className={`baccarat-chip chip-${v} ${selected===v?"active":""}`} onClick={()=>setSelected(v)}>{v}</button>)}
      <button className={`baccarat-action ${allInMode?"all-in-active":""}`} onClick={()=>{setAllInMode(v=>!v);setNotice(allInMode?"ยกเลิกโหมด ALL IN":"เลือกฝั่ง PLAYER, BANKER หรือ TIE เพื่อทุ่มยอดเงินทั้งหมด")}} disabled={busy||balance===null||balance<=0||!!round}> {allInMode?"ยกเลิก ALL IN":"ALL IN · ทุ่มหมดหน้าตัก"}</button>\n      <button className="baccarat-action" onClick={clearBets} disabled={busy||betTotal===0||!!round}>ล้างเดิมพัน</button>
      {round?<button className="baccarat-action" onClick={nextRound}>รอบถัดไป</button>:<button className="baccarat-action" onClick={deal} disabled={busy||betTotal<minBet||balance===null}>{busy?"กำลังแจกไพ่…":"แจกไพ่"}</button>}
    </div>
    <p className="baccarat-notice">{notice}</p>
    {round&&<div className="baccarat-overlay"><div className={`baccarat-result ${bets[round.winner]>0?"":"loss"}`}><h2>{bets[round.winner]>0?"ยินดีด้วย คุณชนะ!":"อ่อนแอก็แพ้ไป"}</h2><p>{round.winner==="PLAYER"?"PLAYER WINS":round.winner==="BANKER"?"BANKER WINS":"TIE GAME"}</p><p>PLAYER {round.player_total} · BANKER {round.banker_total}</p><p>รับเครดิต {round.payout.toLocaleString()} · คงเหลือ {round.balance_after.toLocaleString()}</p><button className="baccarat-action" onClick={nextRound}>เล่นรอบต่อไป</button></div></div>}
  </main>;
}
