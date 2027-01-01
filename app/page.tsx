"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
type PublicGameStatus = { game_key: string; is_open: boolean; maintenance_message: string };

export default function Home() {
  const [active, setActive] = useState("ภาพรวม");
  const [balance, setBalance] = useState<number | null>(null);
  const [gameStatuses, setGameStatuses] = useState<PublicGameStatus[]>([]);
  const [fourLightsWinRate, setFourLightsWinRate] = useState<number | null>(null);
  const [isPersonalAccount, setIsPersonalAccount] = useState(false);
  const [balanceError, setBalanceError] = useState("กำลังตรวจสอบบัญชี...");
  const [withdrawBank, setWithdrawBank] = useState("ธนาคารกสิกรไทย");
  const [withdrawName, setWithdrawName] = useState("");
  const [withdrawNumber, setWithdrawNumber] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawMessage, setWithdrawMessage] = useState("");
  const [withdrawError, setWithdrawError] = useState("");
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const banks = ["ธนาคารกรุงเทพ","ธนาคารกสิกรไทย","ธนาคารกรุงไทย","ธนาคารไทยพาณิชย์","ธนาคารกรุงศรีอยุธยา","ธนาคารทหารไทยธนชาต","ธนาคารออมสิน","ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร","ธนาคารซีไอเอ็มบีไทย","ธนาคารยูโอบี","ธนาคารเกียรตินาคินภัทร","ธนาคารแลนด์ แอนด์ เฮ้าส์","ธนาคารอาคารสงเคราะห์","ธนาคารอิสลามแห่งประเทศไทย"];

  useEffect(() => {
    let active = true;
    let loading = false;
    let refreshPending = false;

    async function loadBalance() {
      if (loading) {
        refreshPending = true;
        return;
      }
      loading = true;
      refreshPending = false;
      setBalanceError("กำลังตรวจสอบบัญชี...");
      try {
        // Read the persisted browser session first; getUser alone can briefly
        // return no user while the SSR cookie session is being hydrated.
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (!active) return;
        if (sessionError) throw sessionError;
        const user = sessionData.session?.user ?? null;

        if (!user) {
          setIsPersonalAccount(false);
          setBalance(null);
          setBalanceError("ยังไม่ได้เข้าสู่ระบบสมาชิก");
          return;
        }

        setIsPersonalAccount(user.id === "dbd19796-7b8f-404d-9c02-a66a52eef039");
        const { data, error } = await supabase.rpc("c8_cave_queen_get_status");
        if (!active) return;
        if (error || !data) throw error || new Error("ไม่พบข้อมูลยอดเงิน");
        setBalance(Number(data.coins ?? 0));
        setBalanceError("");
      } catch (error) {
        if (!active) return;
        setBalanceError("โหลดยอดเงินไม่สำเร็จ: " + (error instanceof Error ? error.message : "กรุณาลองใหม่"));
      } finally {
        loading = false;
        // If the page became visible/focused while a request was in flight,
        // run one more read so the member home cannot keep an older balance.
        if (active && refreshPending) void loadBalance();
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(() => {
      void loadBalance();
    });
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadBalance();
    };
    void loadBalance();
    window.addEventListener("focus", loadBalance);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      window.removeEventListener("focus", loadBalance);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    async function loadGameStatuses() {
      const [{ data }, { data: fourConfig }] = await Promise.all([
        supabase.rpc("c8_game_maintenance_public"),
        supabase.rpc("c8_four_lights_public_config"),
      ]);
      if (active && Array.isArray(data)) setGameStatuses(data as PublicGameStatus[]);
      if (active && fourConfig) setFourLightsWinRate(Number(fourConfig.win_probability ?? 0.25) * 100);
    }
    void loadGameStatuses();
    timer = setInterval(() => { if (document.visibilityState === "visible") void loadGameStatuses(); }, 15000);
    window.addEventListener("focus", loadGameStatuses);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
      window.removeEventListener("focus", loadGameStatuses);
    };
  }, []);
  const menu = ["ภาพรวม", "บัญชีของฉัน", "รายรับ", "รายจ่าย", "ฝากเงิน", "ถอนเงิน", "ประวัติรายการ"];

  async function loadWithdrawals() {
    const { data, error } = await supabase.rpc("c8_member_list_withdrawals");
    if (error) { setWithdrawError(error.message); return; }
    setWithdrawals(Array.isArray(data) ? data : []);
  }

  async function submitWithdrawal() {
    setWithdrawError(""); setWithdrawMessage("");
    const amount = Number(withdrawAmount);
    if (!withdrawName.trim() || !/^[0-9]{8,20}$/.test(withdrawNumber) || !Number.isSafeInteger(amount) || amount < 100) {
      setWithdrawError("กรุณากรอกชื่อบัญชี เลขบัญชี 8–20 หลัก และจำนวนถอนขั้นต่ำ 100");
      return;
    }
    setWithdrawBusy(true);
    const { error } = await supabase.rpc("c8_member_request_withdrawal", {
      p_bank_name: withdrawBank,
      p_account_name: withdrawName.trim(),
      p_account_number: withdrawNumber,
      p_amount: amount
    });
    setWithdrawBusy(false);
    if (error) { setWithdrawError(error.message); return; }
    setWithdrawMessage("ส่งคำขอถอนเงินแล้ว");
    setWithdrawAmount("");
    await loadWithdrawals();
    const { data } = await supabase.rpc("c8_cave_queen_get_status");
    if (data) setBalance(Number(data.coins ?? 0));
  }

  const navColors = [
    { bg: "linear-gradient(135deg,#7c3aed,#4c1d95)", color: "#f5eaff", border: "#c4b5fd" },
    { bg: "linear-gradient(135deg,#0f766e,#134e4a)", color: "#ccfbf1", border: "#5eead4" },
    { bg: "linear-gradient(135deg,#be123c,#881337)", color: "#ffe4e6", border: "#fda4af" },
    { bg: "linear-gradient(135deg,#1d4ed8,#1e3a8a)", color: "#dbeafe", border: "#93c5fd" },
    { bg: "linear-gradient(135deg,#a16207,#713f12)", color: "#fef3c7", border: "#fcd34d" },
    { bg: "linear-gradient(135deg,#c2410c,#7c2d12)", color: "#ffedd5", border: "#fdba74" },
    { bg: "linear-gradient(135deg,#0e7490,#164e63)", color: "#cffafe", border: "#67e8f9" },
  ];
  const summaryColors = [
    { bg: "linear-gradient(145deg,#312e81,#1e1b4b)", border: "#818cf8", label: "#c7d2fe", value: "#eef2ff" },
    { bg: "linear-gradient(145deg,#831843,#500724)", border: "#f472b6", label: "#fbcfe8", value: "#fff1f2" },
    { bg: "linear-gradient(145deg,#14532d,#052e16)", border: "#4ade80", label: "#bbf7d0", value: "#f0fdf4" },
  ];

  return (
    <main style={{ minHeight: "100vh", background: "linear-gradient(125deg,#10152f,#172554,#3b164f,#102f35)", backgroundSize: "300% 300%", animation: "memberHueFlow 18s ease infinite", color: "#f8fafc", padding: 24, fontFamily: "Arial, sans-serif" }}>
      <style>{`@keyframes memberHueFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } } .game-lobby-title-wrap { position:relative;display:flex;align-items:center;justify-content:center;width:100%;margin:0 auto 14px;padding:0; } .game-lobby-title { position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;width:fit-content;max-width:min(100%,430px);min-height:54px;padding:7px 18px;border:2px solid #fff0ad;border-radius:999px;background:linear-gradient(110deg,#ffcb7a 0%,#ff9fbd 32%,#dc80e9 66%,#9b78ff 100%);background-size:220% 220%;animation:memberHueFlow 8s ease-in-out infinite,gameTitleFloat 4s ease-in-out infinite;box-shadow:0 0 0 2px #7136a8,0 0 14px #ffb6f6,0 0 24px #f5a6ff66,inset 0 2px 6px #fff9,inset 0 -3px 8px #6d248866;color:#3d124e;font-size:clamp(18px,4vw,27px);font-weight:1000;letter-spacing:.2px;text-align:center;text-shadow:0 2px 0 #fff8,0 2px 0 #ffd5f4; } .supawadee-games-wordmark{font-family:Arial,sans-serif;font-weight:1000;letter-spacing:.65px;color:#fffdf5;text-shadow:0 1px 0 #fff,0 0 5px #fff,0 0 11px #ffe7ff,0 0 18px #e879f9,0 0 28px #a855f7;animation:supawadeeTextGlow 2.4s ease-in-out infinite alternate;}@keyframes supawadeeTextGlow{from{filter:brightness(1);text-shadow:0 1px 0 #fff,0 0 5px #fff,0 0 10px #f0abfc,0 0 17px #c084fc}to{filter:brightness(1.25);text-shadow:0 1px 0 #fff,0 0 8px #fff,0 0 16px #f0abfc,0 0 25px #d946ef,0 0 34px #9333ea}} .game-lobby-title::after {content:"";position:absolute;inset:-30% auto -30% -42%;width:30%;transform:skewX(-18deg);background:linear-gradient(90deg,transparent,#ffffffb8,transparent);animation:titleShimmer 6.5s ease-in-out infinite;z-index:-1;pointer-events:none;} @keyframes gameTitleFloat{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-2px) scale(1.012)}} .game-lobby-pad {font-size:clamp(23px,4.5vw,32px);filter:drop-shadow(0 2px 2px #6d2b6b66)} .game-lobby-spark {position:absolute;top:50%;transform:translateY(-50%);color:#ffe45e;font-size:clamp(22px,4vw,30px);font-weight:900;text-shadow:0 0 6px #fff4a8,0 0 12px #ffb52e;animation:lobbySparkPulse 1.8s ease-in-out infinite alternate;z-index:1}.game-lobby-spark-left{left:calc(50% - 250px);transform:translateY(-50%) rotate(-18deg)}.game-lobby-spark-right{right:calc(50% - 250px);transform:translateY(-50%) rotate(18deg)}@keyframes lobbySparkPulse{from{filter:brightness(.9);scale:.9}to{filter:brightness(1.45);scale:1.12}} @media(max-width:440px){.game-lobby-title{min-height:48px;padding:6px 12px;gap:6px;font-size:clamp(17px,4.5vw,22px)}.game-lobby-pad{font-size:24px}.game-lobby-spark{font-size:21px}.game-lobby-spark-left{left:calc(50% - 174px)}.game-lobby-spark-right{right:calc(50% - 174px)}} @keyframes coverFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } } @keyframes coverShine { 0% { transform: translateX(-140%) skewX(-18deg); opacity: 0; } 20% { opacity: .55; } 55%,100% { transform: translateX(160%) skewX(-18deg); opacity: 0; } } @keyframes gameCardBorderOrbit { to { transform: rotate(360deg); } } @keyframes lineContactPulse { 0%,100% { filter: brightness(1); box-shadow: 0 4px 14px #0008, 0 0 10px #06c755aa, 0 0 20px #06c75566; } 50% { filter: brightness(1.22); box-shadow: 0 4px 16px #0008, 0 0 18px #5cff9b, 0 0 32px #06c755cc; } } .game-cover-card { position: relative; isolation: isolate; overflow: hidden; display: block; min-width: 0; border-radius: 14px; border: 1px solid #fcd34d; box-shadow: 0 7px 20px #0008, 0 0 12px #fbbf2433; animation: coverFloat 5s ease-in-out infinite; } .game-cover-card::before { content: ""; position: absolute; inset: -2px; z-index: 3; border-radius: inherit; padding: 2px; background: conic-gradient(from 0deg, transparent 0deg 245deg, #fffbd1 266deg, #ffffff 280deg, #45f5ff 296deg, #ffdc70 315deg, transparent 340deg 360deg); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; animation: gameCardBorderOrbit 1.05s linear infinite; pointer-events: none; } .game-cover-card:nth-child(2n) { animation-delay: -2.5s; } .game-cover-card::after { content: \"\"; pointer-events: none; position: absolute; inset: -20% auto -20% -35%; width: 35%; background: linear-gradient(90deg,transparent,#fff9,transparent); animation: coverShine 7s ease-in-out infinite; } .game-cover-art { width: 100%; background-repeat: no-repeat; background-color: #241044; filter: saturate(1.22) contrast(1.08) brightness(1.16); transform-origin: center; transform-style: preserve-3d; backface-visibility: hidden; will-change: transform, filter; animation: coverArtMotion 6s ease-in-out infinite; } @keyframes coverArtMotion { 0%,100% { transform: perspective(900px) translate3d(0,0,0) scale(1.015); filter: saturate(1.22) contrast(1.08) brightness(1.16); } 50% { transform: perspective(900px) translate3d(0,-1.2%,0) scale(1.065); filter: saturate(1.34) contrast(1.1) brightness(1.22); } } .game-cover-card[data-game-key="dragon-mahjong"] .game-cover-art { animation: dragonCoverMotion 4.8s ease-in-out infinite; } @keyframes dragonCoverMotion { 0%,100% { transform: perspective(850px) rotateY(-1.2deg) rotateZ(-.35deg) scale(1.025); } 50% { transform: perspective(850px) rotateY(2deg) rotateZ(.45deg) translateY(-1.1%) scale(1.075); } } .game-cover-card[data-game-key="royal-hilo"] .game-cover-art { animation: hiloCoverMotion 3.4s ease-in-out infinite; } @keyframes hiloCoverMotion { 0%,100% { transform: perspective(850px) rotateY(0) translateY(0) scale(1.02); } 25% { transform: perspective(850px) rotateY(-1deg) translateY(-1.4%) scale(1.05); } 50% { transform: perspective(850px) rotateY(1deg) translateY(.3%) scale(1.065); } 75% { transform: perspective(850px) rotateY(-.5deg) translateY(-.8%) scale(1.04); } } .game-cover-card[data-game-key="four-lights"] .game-cover-art { animation: luckyCoverMotion 5.2s ease-in-out infinite; } @keyframes luckyCoverMotion { 0%,100% { transform: perspective(850px) rotateZ(-.25deg) scale(1.02); filter: saturate(1.25) contrast(1.08) brightness(1.15); } 50% { transform: perspective(850px) rotateZ(.4deg) translateY(-1.2%) scale(1.075); filter: saturate(1.4) contrast(1.1) brightness(1.24); } } .game-cover-card[data-game-key="baccarat"] .game-cover-art { animation: baccaratCoverMotion 6.4s ease-in-out infinite; } @keyframes baccaratCoverMotion { 0%,100% { transform: perspective(850px) rotateY(-.6deg) scale(1.02); filter: saturate(1.22) contrast(1.08) brightness(1.16); } 50% { transform: perspective(850px) rotateY(.8deg) translateY(-.7%) scale(1.055); filter: saturate(1.34) contrast(1.1) brightness(1.22); } } .game-cover-card[aria-disabled="true"] .game-cover-art { animation: none; transform: none; filter: none; } .game-cover-art { position:relative; overflow:hidden; filter:saturate(1.32) contrast(1.12) brightness(1.3) !important; } .game-cover-art::before { content:""; position:absolute; inset:0; z-index:2; pointer-events:none; background:inherit; background-size:inherit; background-position:inherit; background-repeat:inherit; filter:drop-shadow(0 0 5px #ffd76a99); transform-origin:50% 45%; will-change:transform; } .game-cover-card[data-game-key="dragon-mahjong"] .game-cover-art::before { clip-path:polygon(0 0,94% 0,100% 28%,95% 57%,83% 62%,70% 59%,59% 56%,48% 58%,35% 53%,22% 52%,8% 43%,0 34%); animation:dragonSubjectMove 3.8s ease-in-out infinite; } @keyframes dragonSubjectMove { 0%,100% { transform:translate3d(0,0,0) rotate(0) scale(1); } 50% { transform:translate3d(0,-5px,0) rotate(-.7deg) scale(1.018); } } .game-cover-card[data-game-key="hilo"] .game-cover-art::before { clip-path:polygon(0 0,94% 0,100% 40%,93% 55%,82% 59%,70% 55%,58% 61%,45% 60%,32% 58%,17% 57%,0 49%); animation:hiloSubjectMove 2.7s ease-in-out infinite; } @keyframes hiloSubjectMove { 0%,100% { transform:translate3d(0,0,0) rotate(0); } 25% { transform:translate3d(0,-4px,0) rotate(-.45deg); } 65% { transform:translate3d(0,2px,0) rotate(.4deg); } } .game-cover-card[data-game-key="four-lights"] .game-cover-art::before { clip-path:polygon(3% 10%,96% 4%,100% 66%,92% 73%,78% 72%,66% 68%,52% 73%,38% 70%,22% 68%,7% 62%); animation:luckySubjectMove 3.3s ease-in-out infinite; } @keyframes luckySubjectMove { 0%,100% { transform:translate3d(0,0,0) rotate(0) scale(1); } 50% { transform:translate3d(0,-5px,0) rotate(.65deg) scale(1.018); } } .game-cover-card[data-game-key="baccarat"] .game-cover-art::before { clip-path:polygon(48% 0,100% 0,100% 100%,54% 100%,48% 75%,52% 53%,50% 28%); animation:baccaratSubjectMove 4.1s ease-in-out infinite; } @keyframes baccaratSubjectMove { 0%,100% { transform:translate3d(0,0,0) rotate(0); } 50% { transform:translate3d(-4px,-3px,0) rotate(-.55deg); } } .game-cover-card[data-game-key="cave-queen"] .game-cover-art::before { clip-path:polygon(0 0,94% 0,100% 62%,84% 68%,70% 63%,55% 65%,42% 63%,26% 58%,10% 52%,0 40%); animation:caveSubjectMove 4.4s ease-in-out infinite; } @keyframes caveSubjectMove { 0%,100% { transform:translate3d(0,0,0) rotate(0); } 50% { transform:translate3d(3px,-4px,0) rotate(.45deg); } } .game-cover-card[aria-disabled="true"] .game-cover-art::before { animation:none !important; } .casino-brand-title { position:relative;isolation:isolate;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;width:fit-content;max-width:100%;margin:0;padding:8px 24px 10px;border:2px solid #ffe7a3;border-radius:20px;background:linear-gradient(110deg,#075b66 0%,#087e8b 28%,#16b8b0 52%,#d39a42 78%,#8d5424 100%);background-size:240% 240%;animation:memberHueFlow 7s ease-in-out infinite,brandTitleFloat 4.5s ease-in-out infinite;box-shadow:0 0 0 2px #073b46,0 0 15px #31d4cf99,0 0 28px #e4b75a66,inset 0 2px 8px #fff9,inset 0 -4px 10px #063b4677;color:#fff9df;font-size:clamp(27px,6vw,42px);font-weight:1000;letter-spacing:1.8px;line-height:1.2;text-shadow:0 2px 0 #16444b,0 0 10px #fff9; } .casino-brand-title::before {content:"";position:absolute;inset:-3px;border-radius:inherit;padding:3px;background:conic-gradient(from 0deg,transparent 0deg 245deg,#fff9c4 270deg,#ffffff 286deg,#43f5ed 302deg,#f7c65e 320deg,transparent 345deg 360deg);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:casinoBorderOrbit 1.15s linear infinite;pointer-events:none;z-index:2;} @keyframes casinoBorderOrbit{to{transform:rotate(360deg)}} .casino-brand-title::after {content:"";position:absolute;inset:-30% auto -30% -45%;width:35%;transform:skewX(-18deg);background:linear-gradient(90deg,transparent,#ffffffaa,transparent);animation:titleShimmer 5.8s ease-in-out infinite;z-index:-1;pointer-events:none;} @keyframes brandTitleFloat{0%,100%{transform:translateY(0);filter:brightness(1)}50%{transform:translateY(-2px);filter:brightness(1.12)}} @keyframes titleShimmer{0%,18%{left:-45%;opacity:0}30%{opacity:.9}58%,100%{left:125%;opacity:0}} .line-contact-button { position: relative; isolation: isolate; overflow: hidden; border-color: #d1ffe0 !important; animation: lineContactPulse 1.15s ease-in-out infinite; } .line-contact-button::before { content: ""; position: absolute; inset: -2px; z-index: 2; border-radius: inherit; padding: 2px; background: conic-gradient(from 0deg, transparent 0deg 235deg, #ffffff 258deg, #baffd0 278deg, #fff6a8 300deg, #ffffff 320deg, transparent 345deg 360deg); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask-composite: exclude; animation: gameCardBorderOrbit .9s linear infinite; pointer-events: none; } .line-contact-button::after { content: ""; position: absolute; inset: -35% auto -35% -45%; width: 30%; transform: skewX(-18deg); background: linear-gradient(90deg, transparent, #ffffffbb, transparent); animation: titleShimmer 2.4s ease-in-out infinite; pointer-events: none; } @media (prefers-reduced-motion: reduce) { .casino-brand-title, .casino-brand-title::before, .line-contact-button, .line-contact-button::before, .line-contact-button::after { animation: none !important; } }`}</style>
      <header style={{ maxWidth: 1100, margin: "auto" }}>
        <h1 className="casino-brand-title">CASINO888</h1>
        <p style={{ color: "#94a3b8" }}>ระบบจัดการบัญชีส่วนบุคคล</p>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "28px 0" }}>
          {menu.map((item, index) => {
            const color = navColors[index];
            return (
              <button key={item} onClick={() => { setActive(item); if (item === "ถอนเงิน") void loadWithdrawals(); }} style={{ padding: 11, borderRadius: 9, background: color.bg, color: color.color, border: `1px solid ${color.border}`, fontWeight: 700, boxShadow: active === item ? "0 0 0 2px #ffffff, 0 8px 22px #0008" : "0 4px 12px #0005", transform: active === item ? "translateY(-2px)" : "none" }}>{item}</button>
            );
          })}
        </nav>
        <section style={{ marginBottom: 22 }}>
          <div className="game-lobby-title-wrap"><span className="game-lobby-spark game-lobby-spark-left">✦</span><div className="game-lobby-title"><span className="game-lobby-pad">🎮</span><span className="supawadee-games-wordmark">Supawadee Games</span></div><span className="game-lobby-spark game-lobby-spark-right">✦</span></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12, width: "100%", alignItems: "start" }}>
            {[
              { href: "/games/cave-queen", gameKey: "cave-queen", title: "CAVE QUEEN • สาวถ้ำ", position: "0% 0%" },
              { href: "/games/dragon-mahjong", gameKey: "dragon-mahjong", title: "DRAGON MAHJONG 1024", position: "100% 0%" },
              { href: "/games/hilo", gameKey: "hilo", title: "ROYAL HILO • ไฮโล", position: "0% 56%" },
              { href: "/games/four-lights", gameKey: "four-lights", title: "LUCKY FOUR • 4 ดวงนำโชค", position: "100% 56%" },
              { href: "/games/baccarat", gameKey: "baccarat", title: "IMPERIAL BACCARAT • บาคาร่า", position: "center bottom", wide: true },
            ].map((game) => {
              const status = gameStatuses.find(item => item.game_key === game.gameKey);
              const closed = status?.is_open === false;
              return (
                <a key={game.href} href={game.href} onClick={event => { if (closed) event.preventDefault(); }} aria-disabled={closed} className="game-cover-card" data-game-key={game.gameKey} aria-label={game.title} style={{ gridColumn: game.wide ? "1 / -1" : "auto", cursor: closed ? "not-allowed" : "pointer", filter: closed ? "grayscale(.85)" : "none" }}>
                  <div className="game-cover-art" role="img" aria-label={game.title} style={{ aspectRatio: game.wide ? "3.42 / 1" : "1.22 / 1", backgroundImage: "url('/game-covers/game-covers-collage.webp')", backgroundSize: game.wide ? "100% auto" : "200% 280%", backgroundPosition: game.position }} />
                  {game.gameKey === "four-lights" && fourLightsWinRate !== null && !closed && <div style={{position:"absolute",left:0,right:0,bottom:0,padding:"5px 8px",background:"#090b18d9",color:"#fde68a",fontSize:11,fontWeight:800,textAlign:"center"}}>選んだシンボルが揃う確率 {fourLightsWinRate.toLocaleString("th-TH",{maximumFractionDigits:1})}%／1スピン</div>}
                  {closed && <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:6,padding:12,textAlign:"center",background:"#090b18dd",color:"#fbbf24",fontWeight:900}}><span style={{fontSize:18}}>🛠 ปิดปรับปรุง</span><span style={{fontSize:12,color:"#fff"}}>{status?.maintenance_message}</span></div>}
                </a>
              );
            })}
          </div>
        </section>
        <a
          href="https://line.me/ti/p/FFdUTEd3wb"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="ติดต่อแอดมิน @มิน ผ่าน LINE"
          className="line-contact-button"
          style={{ position: "fixed", right: 12, bottom: 12, zIndex: 50, display: "flex", alignItems: "center", gap: 6, padding: "8px 11px", borderRadius: 999, background: "linear-gradient(135deg,#06c755,#079447)", color: "#fff", textDecoration: "none", fontWeight: 800, fontSize: 12, border: "1px solid #b7f7ca", boxShadow: "0 4px 14px #0008" }}
        >
          <span style={{ fontSize: 15 }}>LINE</span>
          <span>ติดต่อแอดมิน @มิน</span>
        </a>
        <h2>{active}</h2>
        {balance === null && <p><a href="/member-login" style={{ color: "#38bdf8", textDecoration: "underline" }}>เข้าสู่ระบบสมาชิก (อีเมลหรือเบอร์โทรศัพท์)</a></p>}
        {active === "ถอนเงิน" && (
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 16 }}>
            <div style={{ background: "linear-gradient(145deg,#3b0764,#1e1b4b)", border: "1px solid #c084fc", padding: 22, borderRadius: 14 }}>
              <h3>ถอนเงิน</h3>
              <p style={{ color: "#fbbf24" }}>ถอนเงินขั้นต่ำ 100</p>
              <label>เลือกธนาคาร</label>
              <select value={withdrawBank} onChange={e => setWithdrawBank(e.target.value)} style={{ display:"block",width:"100%",padding:12,margin:"8px 0 16px",borderRadius:8,background:"#0b1120",color:"white",border:"1px solid #475569" }}>
                {banks.map(bank => <option key={bank} value={bank}>{bank}</option>)}
              </select>
              <label>ชื่อบัญชี</label>
              <input value={withdrawName} onChange={e => setWithdrawName(e.target.value)} placeholder="ชื่อเจ้าของบัญชี" style={{ display:"block",width:"100%",boxSizing:"border-box",padding:12,margin:"8px 0 16px",borderRadius:8,background:"#0b1120",color:"white",border:"1px solid #475569" }} />
              <label>เลขบัญชี</label>
              <input inputMode="numeric" value={withdrawNumber} onChange={e => setWithdrawNumber(e.target.value.replace(/\D/g,"").slice(0,20))} placeholder="เลขบัญชีธนาคาร" style={{ display:"block",width:"100%",boxSizing:"border-box",padding:12,margin:"8px 0 16px",borderRadius:8,background:"#0b1120",color:"white",border:"1px solid #475569" }} />
              <label>จำนวนเงิน</label>
              <input type="number" min="100" step="1" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} placeholder="ขั้นต่ำ 100" style={{ display:"block",width:"100%",boxSizing:"border-box",padding:12,margin:"8px 0 16px",borderRadius:8,background:"#0b1120",color:"white",border:"1px solid #475569" }} />
              {withdrawError && <p style={{ color:"#fca5a5" }}>{withdrawError}</p>}
              {withdrawMessage && <p style={{ color:"#86efac" }}>{withdrawMessage}</p>}
              <button disabled={withdrawBusy} onClick={submitWithdrawal} style={{ width:"100%",padding:13,border:0,borderRadius:9,background:"#0284c7",color:"white" }}>{withdrawBusy ? "กำลังส่งคำขอ..." : "ยืนยันถอนเงิน"}</button>
            </div>
            <div style={{ background: "linear-gradient(145deg,#164e63,#082f49)", border: "1px solid #67e8f9", padding: 22, borderRadius: 14 }}>
              <h3>ประวัติคำขอถอนเงิน</h3>
              {withdrawals.length === 0 ? <p style={{color:"#94a3b8"}}>ยังไม่มีคำขอถอนเงิน</p> : withdrawals.map(item => (
                <div key={item.id} style={{ borderBottom:"1px solid #334155",padding:"12px 0" }}>
                  <strong>{Number(item.amount).toLocaleString()} เครดิต</strong>
                  <p style={{margin:"5px 0",color:"#94a3b8"}}>{item.bank_name} · {item.account_number}</p>
                  <p style={{margin:"5px 0",color:item.status==="approved"?"#86efac":item.status==="rejected"?"#fca5a5":"#fbbf24"}}>{item.status==="pending"?"รอตรวจสอบ":item.status==="approved"?"อนุมัติแล้ว":"ปฏิเสธ"}</p>
                  <small style={{color:"#94a3b8"}}>{new Date(item.created_at).toLocaleString("th-TH")}</small>
                </div>
              ))}
            </div>
          </section>
        )}
        {active !== "ฝากเงิน" && (
        <>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
          {["ยอดเงินคงเหลือ", "รายรับทั้งหมด", "รายจ่ายทั้งหมด"].map((item, index) => {
            const color = summaryColors[index];
            return (
              <div key={item} style={{ background: color.bg, border: `1px solid ${color.border}`, padding: 22, borderRadius: 14, boxShadow: "0 10px 28px #0005" }}>
                <p style={{ color: color.label, fontWeight: 700 }}>{item}</p>
                <h2 style={{ color: color.value }}>{item === "ยอดเงินคงเหลือ" ? (balance === null ? (balanceError || "กำลังโหลด...") : `${balance.toLocaleString()} เครดิต`) : item === "รายรับทั้งหมด" ? (isPersonalAccount ? "฿55,670.00" : "฿0.00") : (isPersonalAccount ? "฿12,321.00" : "฿0.00")}</h2>
              </div>
            );
          })}
        </section>
        <section style={{ background: "linear-gradient(120deg,#422006,#7c2d12,#3f1d5a)", border: "1px solid #f59e0b", padding: 22, borderRadius: 14, marginTop: 20 }}>
          <h3>ยินดีต้อนรับสู่ CASINO888</h3>
          <p style={{ color: "#94a3b8" }}>จัดการบัญชี ติดตามรายรับรายจ่าย และตรวจสอบยอดเงินของคุณได้ในที่เดียว</p>
          <p style={{ color: "#fbbf24" }}>สมาชิกสามารถเข้าสู่ระบบด้วยอีเมลหรือเบอร์โทรศัพท์ที่ผูกกับบัญชี เพื่อโหลดข้อมูลยอดเงิน</p>
        </section>
        </>
        )}
      </header>
    </main>
  );
}