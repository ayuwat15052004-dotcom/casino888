"use client";

import { useMemo, useRef, useState } from "react";

type Side = "PLAYER" | "BANKER" | "TIE";
type Card = { rank: string; suit: string; value: number };
const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const CHIP_VALUES = [10, 25, 100, 500];

function drawCard(): Card {
  const rankIndex = Math.floor(Math.random() * 13);
  const suit = SUITS[Math.floor(Math.random() * 4)];
  return { rank: RANKS[rankIndex], suit, value: rankIndex === 0 ? 1 : rankIndex >= 9 ? 0 : rankIndex + 1 };
}
function total(cards: Card[]) { return cards.reduce((sum, card) => sum + card.value, 0) % 10; }
function dealRound() {
  const player = [drawCard(), drawCard()];
  const banker = [drawCard(), drawCard()];
  if (total(player) < 8 && total(banker) < 8) {
    if (total(player) <= 5) player.push(drawCard());
    if (total(banker) <= 5) banker.push(drawCard());
  }
  const p = total(player), b = total(banker);
  return { player, banker, winner: p > b ? "PLAYER" as Side : b > p ? "BANKER" as Side : "TIE" as Side };
}
function CardFace({ card }: { card: Card }) {
  const red = card.suit === "♥" || card.suit === "♦";
  return <div className={`baccarat-card ${red ? "red" : "black"}`}><b>{card.rank}</b><span>{card.suit}</span><i>{card.suit}</i></div>;
}

export default function BaccaratPage() {
  const [balance, setBalance] = useState(1000);
  const [selected, setSelected] = useState(25);
  const [bets, setBets] = useState<Record<Side, number>>({ PLAYER: 0, BANKER: 0, TIE: 0 });
  const [round, setRound] = useState<ReturnType<typeof dealRound> | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Side | null>(null);
  const [sound, setSound] = useState(true);
  const audio = useRef<AudioContext | null>(null);
  const betTotal = bets.PLAYER + bets.BANKER + bets.TIE;
  const points = useMemo(() => round ? { player: total(round.player), banker: total(round.banker) } : null, [round]);

  function tone(freq: number, duration = 0.12, type: OscillatorType = "sine") {
    if (!sound || typeof window === "undefined") return;
    try {
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audio.current) audio.current = new Ctx();
      const ctx = audio.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.13, ctx.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + duration + 0.02);
    } catch {}
  }
  function addBet(side: Side) {
    if (busy || result) return;
    if (balance < selected) { tone(150, .2, "square"); return; }
    tone(520, .1, "triangle"); window.setTimeout(() => tone(760, .08, "sine"), 55);
    setBalance(v => v - selected);
    setBets(v => ({ ...v, [side]: v[side] + selected }));
  }
  function clearBets() {
    if (busy || result) return;
    setBalance(v => v + betTotal); setBets({ PLAYER: 0, BANKER: 0, TIE: 0 }); tone(320);
  }
  function deal() {
    if (busy || betTotal === 0) return;
    setBusy(true); setResult(null); setRound(null);
    tone(190, .25, "triangle");
    window.setTimeout(() => tone(320, .2, "triangle"), 180);
    window.setTimeout(() => {
      const next = dealRound();
      setRound(next); setResult(next.winner);
      const winningBet = bets[next.winner];
      const payout = next.winner === "TIE" ? winningBet * 9 : next.winner === "BANKER" ? winningBet * 1.95 : winningBet * 2;
      if (payout > 0) {
        setBalance(v => v + payout);
        [440, 554, 659, 880].forEach((f, i) => window.setTimeout(() => tone(f, .28), i * 130));
      } else {
        [240, 185].forEach((f, i) => window.setTimeout(() => tone(f, .34, "sawtooth"), i * 180));
      }
      setBusy(false);
    }, 850);
  }
  function nextRound() { setBets({ PLAYER: 0, BANKER: 0, TIE: 0 }); setRound(null); setResult(null); }

  return <main className="baccarat-shell">
    <style jsx global>{`
      *{box-sizing:border-box}.baccarat-shell{min-height:100vh;background:radial-gradient(ellipse at 50% 36%,#087344 0%,#034b30 48%,#01281d 100%);color:#f8edc5;font-family:Georgia,'Times New Roman',serif;padding:14px 14px 28px;overflow:hidden}
      .baccarat-top{max-width:1100px;margin:0 auto 12px;display:flex;justify-content:space-between;align-items:center;gap:12px}.baccarat-brand{font-size:clamp(19px,4vw,30px);letter-spacing:3px;color:#e9d28a;text-shadow:0 2px 8px #000}.baccarat-sub{font:11px Arial;letter-spacing:3px;color:#b8d8b8;margin-top:3px}.baccarat-tools{display:flex;gap:8px}.baccarat-tools button{border:1px solid #d6b45c;border-radius:9px;background:linear-gradient(#b82b24,#6f100f);color:white;font-size:20px;width:46px;height:42px}
      .baccarat-table{max-width:1100px;margin:auto;border:8px solid #4c2514;border-radius:46% 46% 24px 24px/13% 13% 24px 24px;background:radial-gradient(ellipse at 50% 40%,#087a49,#005434 68%,#003d2b);box-shadow:inset 0 0 0 3px #c4a04a,inset 0 0 38px #001b12,0 16px 40px #0009;min-height:490px;padding:22px 20px 28px;position:relative}
      .baccarat-heading{text-align:center;color:#d9c27a;font-style:italic;font-size:clamp(24px,5vw,42px);text-shadow:0 2px 3px #002}.baccarat-labels{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:12px auto 0;max-width:720px;text-align:center;color:#d7c17b;font: bold 17px Arial;letter-spacing:3px}.baccarat-hands{display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:720px;margin:10px auto 0}.baccarat-hand{min-height:130px;display:flex;justify-content:center;align-items:center;gap:8px;border-right:1px solid #b79b4a55}.baccarat-hand:last-child{border:0}.baccarat-card{width:clamp(54px,8vw,82px);height:clamp(82px,12vw,118px);background:linear-gradient(135deg,#fff,#e8e4d8);border-radius:7px;box-shadow:0 5px 12px #001b12aa;display:flex;flex-direction:column;padding:7px;font: bold 20px Georgia;position:relative}.baccarat-card span{font-size:22px}.baccarat-card i{position:absolute;right:8px;bottom:6px;font-size:26px;font-style:normal}.baccarat-card.red{color:#bd2222}.baccarat-card.black{color:#161616}.baccarat-empty{border:1px dashed #d6c37c77;border-radius:8px;width:70px;height:100px;display:grid;place-items:center;color:#c7b66b;font-size:28px}
      .baccarat-score{text-align:center;color:#fff;font:bold 22px Arial;margin:2px 0 14px;text-shadow:0 2px 4px #000}.baccarat-divider{max-width:760px;margin:0 auto 14px;border-top:1px solid #d7c17b88;border-bottom:1px solid #d7c17b33;height:12px;transform:skew(-20deg)}
      .baccarat-betrow{display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:12px;max-width:820px;margin:0 auto}.baccarat-bet{border:1px solid #d8c17c;border-radius:14px;background:linear-gradient(145deg,#087447,#03442e);min-height:116px;color:#f6e5a7;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;box-shadow:inset 0 0 18px #001b1255;cursor:pointer}.baccarat-bet strong{font: bold clamp(16px,3vw,23px) Arial;letter-spacing:1px}.baccarat-bet small{font:12px Arial;color:#e4d59b}.baccarat-bet em{font: bold 16px Arial;color:#fff}.baccarat-bet.active{outline:3px solid #f4d36d;box-shadow:0 0 18px #f5d56a88,inset 0 0 18px #001b1255}.baccarat-controls{max-width:820px;margin:18px auto 0;display:flex;justify-content:center;align-items:center;gap:9px;flex-wrap:wrap}.baccarat-chip{width:48px;height:48px;border-radius:50%;border:4px dashed #ffffffaa;box-shadow:0 3px 7px #0009;color:white;font:bold 13px Arial;cursor:pointer}.baccarat-chip.active{outline:3px solid #fff2a6;transform:translateY(-4px)}.chip-10{background:#b9272b}.chip-25{background:#138c58}.chip-100{background:#222}.chip-500{background:#d4a51d}.baccarat-action{border:1px solid #e4c46a;border-radius:9px;padding:12px 20px;background:linear-gradient(#b42a22,#68100e);color:#fff;font:bold 14px Arial;letter-spacing:1px;cursor:pointer}.baccarat-action:disabled{opacity:.45;cursor:not-allowed}.baccarat-money{max-width:820px;margin:12px auto 0;display:flex;justify-content:space-between;gap:12px;font:bold 14px Arial;color:#f4df9a}.baccarat-notice{text-align:center;color:#e6d59c;font:12px Arial;margin:14px auto 0;max-width:820px}
      .baccarat-overlay{position:fixed;inset:0;z-index:20;background:#00170edb;display:grid;place-items:center;padding:20px;animation:fadeIn .25s}.baccarat-result{width:min(92vw,650px);border:4px solid #d7b95e;border-radius:22px;background:linear-gradient(145deg,#075b39,#012d20);box-shadow:0 20px 80px #000b,inset 0 0 30px #d9bd5533;text-align:center;padding:34px 20px;animation:pop .35s}.baccarat-result h2{font-size:clamp(32px,8vw,62px);margin:0 0 12px;color:#ffe39a;text-shadow:0 4px 12px #000}.baccarat-result p{font:bold 20px Arial;color:#fff;margin:8px}.baccarat-result button{margin-top:18px}.baccarat-result.loss h2{color:#f4a7a0}@keyframes pop{from{transform:scale(.75);opacity:0}to{transform:scale(1);opacity:1}}@keyframes fadeIn{from{opacity:0}to{opacity:1}}
      @media(max-width:600px){.baccarat-shell{padding:10px 8px 22px}.baccarat-table{padding:17px 9px 20px;min-height:425px;border-width:5px;border-radius:34% 34% 18px 18px/8% 8% 18px 18px}.baccarat-hands{gap:2px}.baccarat-hand{min-height:105px}.baccarat-betrow{gap:5px}.baccarat-bet{min-height:92px;border-radius:10px}.baccarat-controls{gap:7px}.baccarat-chip{width:42px;height:42px}.baccarat-action{padding:11px 13px}.baccarat-money{font-size:12px}}
    `}</style>
    <header className="baccarat-top"><div><div className="baccarat-brand">CASINO888 · BACCARAT</div><div className="baccarat-sub">THE IMPERIAL TABLE EXPERIENCE</div></div><div className="baccarat-tools"><button aria-label="toggle sound" onClick={() => setSound(v => !v)}>{sound ? "🔊" : "🔇"}</button><button aria-label="back" onClick={() => history.back()}>✕</button></div></header>
    <section className="baccarat-table">
      <div className="baccarat-heading">Baccarat</div>
      <div className="baccarat-labels"><div>PLAYER</div><div>BANKER</div></div>
      <div className="baccarat-hands"><div className="baccarat-hand">{round ? round.player.map((c,i)=><CardFace key={i} card={c}/>) : <div className="baccarat-empty">♠</div>}</div><div className="baccarat-hand">{round ? round.banker.map((c,i)=><CardFace key={i} card={c}/>) : <div className="baccarat-empty">♥</div>}</div></div>
      <div className="baccarat-score">{points ? `${points.player}  —  ${points.banker}` : "PLACE YOUR BETS"}</div>
      <div className="baccarat-divider"/>
      <div className="baccarat-betrow">
        <button className={`baccarat-bet ${bets.PLAYER ? "active" : ""}`} onClick={()=>addBet("PLAYER")}><strong>PLAYER</strong><small>จ่าย 1 : 1</small><em>{bets.PLAYER.toLocaleString()}</em></button>
        <button className={`baccarat-bet ${bets.TIE ? "active" : ""}`} onClick={()=>addBet("TIE")}><strong>TIE</strong><small>จ่าย 8 : 1</small><em>{bets.TIE.toLocaleString()}</em></button>
        <button className={`baccarat-bet ${bets.BANKER ? "active" : ""}`} onClick={()=>addBet("BANKER")}><strong>BANKER</strong><small>จ่าย 0.95 : 1</small><em>{bets.BANKER.toLocaleString()}</em></button>
      </div>
    </section>
    <div className="baccarat-money"><span>CHIPS IN TABLE · {betTotal.toLocaleString()}</span><span>LOCAL CHIPS · {balance.toLocaleString()}</span></div>
    <div className="baccarat-controls">
      {CHIP_VALUES.map(v=><button key={v} className={`baccarat-chip chip-${v} ${selected===v?"active":""}`} onClick={()=>setSelected(v)}>{v}</button>)}
      <button className="baccarat-action" onClick={clearBets} disabled={busy || betTotal===0 || !!result}>CLEAR</button>
      {result ? <button className="baccarat-action" onClick={nextRound}>NEXT ROUND</button> : <button className="baccarat-action" onClick={deal} disabled={busy || betTotal===0}>{busy ? "DEALING…" : "DEAL CARDS"}</button>}
    </div>
    <p className="baccarat-notice">โหมดชิปทดลองภายในเกมเท่านั้น · ไม่เชื่อมต่อหรือเปลี่ยนแปลงยอดเงินสมาชิก</p>
    {result && <div className="baccarat-overlay"><div className={`baccarat-result ${betTotal>0 && bets[result]>0?"":"loss"}`}><h2>{bets[result] > 0 ? "ยินดีด้วย คุณชนะ!" : "อ่อนแอก็แพ้ไป"}</h2><p>{result==="PLAYER"?"PLAYER WINS":result==="BANKER"?"BANKER WINS":"TIE GAME"}</p><p>PLAYER {points?.player} · BANKER {points?.banker}</p><button className="baccarat-action" onClick={nextRound}>เล่นรอบต่อไป</button></div></div>}
  </main>;
}
