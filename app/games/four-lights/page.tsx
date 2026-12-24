"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

type Pick = { id: string; label: string; short: string; icon: string; multiplier: number; tone: string };
const PICKS: Pick[] = [
  { id: "watermelon_small", label: "แตงโมเล็ก", short: "แตงโม · เล็ก", icon: "🍉", multiplier: 2, tone: "#ef476f" },
  { id: "watermelon_big", label: "แตงโมใหญ่", short: "แตงโม · ใหญ่", icon: "🍉", multiplier: 4, tone: "#16a34a" },
  { id: "apple_small", label: "แอปเปิลเล็ก", short: "แอปเปิล · เล็ก", icon: "🍎", multiplier: 2, tone: "#ef4444" },
  { id: "apple_big", label: "แอปเปิลใหญ่", short: "แอปเปิล · ใหญ่", icon: "🍎", multiplier: 4, tone: "#b91c1c" },
  { id: "orange_small", label: "ส้มเล็ก", short: "ส้ม · เล็ก", icon: "🍊", multiplier: 2, tone: "#f97316" },
  { id: "orange_big", label: "ส้มใหญ่", short: "ส้ม · ใหญ่", icon: "🍊", multiplier: 4, tone: "#c2410c" },
  { id: "bell_small", label: "กระดิ่งเล็ก", short: "กระดิ่ง · เล็ก", icon: "🔔", multiplier: 2, tone: "#eab308" },
  { id: "bell_big", label: "กระดิ่งใหญ่", short: "กระดิ่ง · ใหญ่", icon: "🔔", multiplier: 4, tone: "#a16207" },
  { id: "star_small", label: "ดาว", short: "ดาว", icon: "⭐", multiplier: 2, tone: "#facc15" },
  { id: "star_big", label: "ดาวใหญ่", short: "ดาวใหญ่", icon: "🌟", multiplier: 4, tone: "#d97706" },
  { id: "bar", label: "BAR", short: "BAR", icon: "BAR", multiplier: 10, tone: "#d4af37" },
];
const LIGHT_POSITIONS = ["top", "right", "bottom", "left"];

export default function FourLightsPage() {
  const [balance, setBalance] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string[]>(["watermelon_small"]);
  const [bet, setBet] = useState("10");
  const [spinning, setSpinning] = useState(false);
  const [lights, setLights] = useState<string[]>([]);
  const [message, setMessage] = useState("เลือกได้หลายสัญลักษณ์ แล้วกดหมุน");
  const [payout, setPayout] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data: session } = await supabase.auth.getSession();
      if (!live) return;
      if (!session.session) {
        setMessage("กรุณาเข้าสู่ระบบสมาชิกก่อนเข้าเล่น");
        return;
      }
      const { data, error } = await supabase.rpc("c8_four_lights_get_status");
      if (!live) return;
      if (error || !data) {
        setMessage(error?.message || "โหลดบัญชีสมาชิกไม่สำเร็จ");
        return;
      }
      setBalance(Number(data.balance ?? 0));
      setReady(true);
    })();
    return () => { live = false; };
  }, []);

  async function spin() {
    const amount = Number(bet) * selected.length;
    if (!ready || spinning) return;
    if (!Number.isSafeInteger(Number(bet)) || Number(bet) < 1 || Number(bet) > 500 || !Number.isSafeInteger(amount)) {
      setMessage("เดิมพันต่อตัวได้ตั้งแต่ 1 ถึง 500 เครดิต");
      return;
    }
    if ((balance ?? 0) < amount) {
      setMessage(`เครดิตคงเหลือไม่เพียงพอ (เดิมพันรวม ${amount.toLocaleString("th-TH")} เครดิต)`);
      return;
    }
    setSpinning(true);
    setPayout(null);
    setMessage("ไฟทั้ง 4 ดวงกำลังวิ่ง...");
    const requestId = crypto.randomUUID();
    const timer = window.setInterval(() => {
      setLights(Array.from({ length: 4 }, () => PICKS[Math.floor(Math.random() * PICKS.length)].id));
    }, 95);
    await new Promise(resolve => window.setTimeout(resolve, 1850));
    try {
      const { data, error } = await supabase.rpc("c8_four_lights_play", {
        p_selection: selected.join(","),
        p_bet: Number(bet),
        p_request_id: requestId,
      });
      window.clearInterval(timer);
      if (error || !data) throw new Error(error?.message || "บันทึกผลเกมไม่สำเร็จ");
      const result = data as { lights: string[]; payout: number; balance_after: number; multiplier: number };
      if (!Array.isArray(result.lights) || result.lights.length !== 4) throw new Error("ผลไฟไม่ถูกต้อง");
      setLights(result.lights);
      setBalance(Number(result.balance_after));
      setPayout(Number(result.payout));
      setRound(value => value + 1);
      const hit = result.lights.some(id => selected.includes(id));
      setMessage(hit
        ? `ยินดีด้วย! ตรงกับ ${PICKS.filter(p => result.lights.includes(p.id) && selected.includes(p.id)).map(p => p.label).join(", ")} รับ ${Number(result.payout).toLocaleString()} เครดิต`
        : "ไม่ตรงกับสัญลักษณ์ที่เลือก รอบนี้ไม่ได้รับรางวัล");
    } catch (error) {
      window.clearInterval(timer);
      setMessage(error instanceof Error ? error.message : "เกิดข้อผิดพลาด กรุณาลองใหม่");
    } finally {
      setSpinning(false);
    }
  }

  const chosen = PICKS.find(p => p.id === selected[0]) ?? PICKS[0];
  const chosenPicks = PICKS.filter(p => selected.includes(p.id));
  const iconFor = (id: string) => PICKS.find(p => p.id === id);
  return (
    <main className="fl-page">
      <div className="fl-wrap">
        <a className="fl-back" href="/">‹ กลับหน้าหลัก</a>
        <header className="fl-header">
          <div className="fl-kicker">CASINO888 • CLASSIC LIGHT MACHINE</div>
          <h1>LUCKY <span>FOUR</span></h1>
          <p>4 ดวงนำโชค</p>
        </header>

        <section className="fl-machine">
          <div className="fl-topline"><span>✦ FOUR LIGHTS ✦</span><b>ROUND {String(round + 1).padStart(4, "0")}</b></div>
          <div className={`fl-board ${spinning ? "is-spinning" : ""}`}>
            <div className="fl-center">
              <div className="fl-leopard">🐆</div>
              <div className="fl-center-title">LUCKY FOUR</div>
              <div className="fl-center-sub">เลือกให้ถูก • รับรางวัลตามอัตราจ่าย</div>
              <div className="fl-chosen"><span>{chosen.icon === "BAR" ? "BAR" : chosen.icon}</span><b>{chosen.label}</b><strong>×{chosen.multiplier}</strong></div>
            </div>
            {LIGHT_POSITIONS.map((position, i) => {
              const result = iconFor(lights[i] ?? "");
              const match = !spinning && Boolean(result && selected.includes(result.id));
              return <div key={position} className={`fl-light fl-${position} ${spinning ? "fl-flashing" : ""} ${match ? "fl-hit" : ""}`}>
                {result ? <><span>{result.icon === "BAR" ? "BAR" : result.icon}</span><small>{result.short}</small></> : <><span>✦</span><small>LIGHT {i + 1}</small></>}
              </div>;
            })}
          </div>
          <div className="fl-legend"><span><i className="fl-green"/> ไฟตรงกับที่เลือก = ชนะ</span><span><i className="fl-red"/> ไม่ตรง = เสียเดิมพัน</span></div>
        </section>

        <section className="fl-wallet">
          <div><small>MEMBER BALANCE · ยอดเงินคงเหลือ</small><strong>{balance === null ? "—" : balance.toLocaleString("th-TH")}</strong><small>เครดิตสมาชิก CASINO888</small></div>
          <div className="fl-wallet-icon">♛</div>
        </section>

        <button className="fl-spin" type="button" style={{ margin: "12px 0 15px" }} disabled={!ready || spinning} onClick={spin}>{spinning ? "ไฟกำลังวิ่ง..." : "✦ หมุน ✦"}</button>

        <section className="fl-controls">
          <div className="fl-section-head"><span>01 / CHOOSE SYMBOL</span><b>เลือกสัญลักษณ์เดิมพันได้หลายตัว</b><small style={{color:"#c4b28d"}}>แตะเพื่อเลือกหรือยกเลิก • คิดเดิมพันแยกตัว</small></div>
          <div className="fl-picks">
            {PICKS.map(p => <button type="button" key={p.id} disabled={spinning || !ready} onClick={() => { setSelected(current => current.includes(p.id) ? (current.length > 1 ? current.filter(id => id !== p.id) : current) : [...current, p.id]); setPayout(null); }} className={`fl-pick ${selected.includes(p.id) ? "selected" : ""} ${p.id === "bar" ? "fl-bar-pick" : ""}`}>
              <span className="fl-pick-icon">{p.icon}</span><b>{p.label}</b><em>×{p.multiplier}</em>
            </button>)}
          </div>
          <div className="fl-bet-row">
            <label htmlFor="fl-bet">จำนวนเดิมพัน</label>
            <div className="fl-bet-input">
              <button type="button" disabled={spinning} onClick={() => setBet(String(Math.max(1, Number(bet || 1) - 1)))}>−</button>
              <input id="fl-bet" type="number" inputMode="numeric" min="1" max="500" value={bet} onChange={e => setBet(e.target.value)} />
              <button type="button" disabled={spinning} onClick={() => setBet(String(Math.min(500, Number(bet || 0) + 1)))}>+</button>
            </div>
            <small>เดิมพันต่อตัว ขั้นต่ำ 1 · สูงสุด 500 เครดิต</small>
            <div className="fl-quick">{[10, 20, 50, 100, 500].map(n => <button type="button" key={n} disabled={spinning} onClick={() => setBet(String(n))}>{n}</button>)}</div>
            <div className="fl-preview">เลือก {chosenPicks.length} สัญลักษณ์ · เดิมพันตัวละ <b>{Number(bet || 0).toLocaleString("th-TH")}</b> · รวม <b>{(Number(bet || 0) * chosenPicks.length).toLocaleString("th-TH")}</b> เครดิต</div>
            
          </div>
          <div className={`fl-message ${payout && payout > 0 ? "fl-win" : ""}`}>{message}</div>
          {payout !== null && payout > 0 && <div className="fl-payout">+{payout.toLocaleString("th-TH")} เครดิต</div>}
        </section>
        <footer className="fl-footer">LUCKY FOUR <span>◆</span> CASINO888</footer>
      </div>
      <style jsx>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Kanit:wght@300;400;500;600;700;800&display=swap');
        *{box-sizing:border-box}.fl-page{min-height:100vh;padding:18px 12px 38px;color:#fff1c7;background:radial-gradient(ellipse at 50% 0%,#263a58 0%,#111b32 44%,#070b17 100%);font-family:Kanit,Arial,sans-serif}.fl-wrap{width:min(100%,620px);margin:auto}.fl-back{color:#e5c47a;text-decoration:none;font-size:13px}.fl-header{text-align:center;padding:24px 0 18px}.fl-kicker{font:700 9px Cinzel,serif;letter-spacing:3px;color:#d3b46e}.fl-header h1{font:800 clamp(42px,11vw,68px)/1 Cinzel,serif;letter-spacing:1px;margin:11px 0 5px;color:#f7d77d;text-shadow:0 3px #67401b,0 0 28px #f4c65b55}.fl-header h1 span{color:#fff2ce}.fl-header p{font-size:14px;letter-spacing:4px;color:#d7c08d;margin:0}.fl-machine{padding:10px;border:2px solid #d4ad57;border-radius:22px;background:linear-gradient(145deg,#3d2b20,#171a24 50%,#090d17);box-shadow:0 18px 45px #000a,inset 0 1px #fff5c555}.fl-topline{display:flex;justify-content:space-between;align-items:center;padding:3px 5px 11px;color:#f6d77e;font:700 10px Cinzel,serif;letter-spacing:1.5px}.fl-topline b{font-size:9px;color:#b9a77e}.fl-board{height:410px;position:relative;border:5px ridge #e6c46f;border-radius:12px;background:radial-gradient(ellipse at 50% 44%,#244f69,#142c4b 64%,#0b1b31);box-shadow:inset 0 0 35px #000b,0 0 18px #eacb7740;overflow:hidden}.fl-board:before{content:"";position:absolute;inset:17px;border:2px solid #e4bd61;border-radius:8px;box-shadow:inset 0 0 18px #0008,0 0 0 4px #402b19}.fl-board:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 15%,#ffffff0a 35%,transparent 55%);pointer-events:none}.fl-center{position:absolute;inset:85px 70px;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;border:1px solid #d6b66a88;border-radius:50%;background:radial-gradient(ellipse,#3c5570,#172c48 70%);box-shadow:0 0 30px #0008,inset 0 0 24px #0008;z-index:1}.fl-leopard{font-size:80px;line-height:1;filter:drop-shadow(0 7px 7px #0009)}.fl-center-title{font:800 clamp(18px,5vw,26px) Cinzel,serif;color:#f8d77f;text-shadow:0 2px #59330f}.fl-center-sub{font-size:10px;color:#d8d1bc}.fl-chosen{display:flex;align-items:center;gap:7px;margin-top:10px;padding:5px 12px;border-radius:999px;background:#080f1dcc;border:1px solid #d6b56c}.fl-chosen span{font-size:19px}.fl-chosen b{font-size:11px}.fl-chosen strong{color:#ffe17c;font:800 14px Cinzel}.fl-light{position:absolute;z-index:3;width:91px;height:68px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border:3px solid #8b6634;border-radius:13px;background:linear-gradient(145deg,#fff5d6,#b78b44 45%,#3a2516);color:#261b12;box-shadow:0 4px 0 #26180e,0 0 13px #0008,inset 0 2px #fff9}.fl-light span{font-size:25px;font-weight:900;line-height:1}.fl-light small{font-size:9px;font-weight:800;max-width:85px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fl-top{top:9px;left:50%;transform:translateX(-50%)}.fl-right{right:9px;top:50%;transform:translateY(-50%)}.fl-bottom{bottom:9px;left:50%;transform:translateX(-50%)}.fl-left{left:9px;top:50%;transform:translateY(-50%)}.fl-flashing{animation:flPulse .28s ease-in-out infinite alternate;border-color:#fff2a6;box-shadow:0 0 8px #fff5a0,0 0 24px #ffca45,inset 0 0 14px #fff}.fl-hit{border-color:#a7ffc2;box-shadow:0 0 10px #78ffab,0 0 30px #2bff87;background:linear-gradient(145deg,#eaffef,#7bdc9a 55%,#1c7446)}@keyframes flPulse{from{filter:brightness(.85)}to{filter:brightness(1.8);transform:scale(1.06)}}.fl-legend{display:flex;justify-content:space-around;gap:8px;padding:12px 2px 3px;font-size:10px;color:#d6c7a2}.fl-legend span{display:flex;align-items:center;gap:6px}.fl-legend i{width:8px;height:8px;border-radius:50%;display:inline-block}.fl-green{background:#4ade80;box-shadow:0 0 8px #4ade80}.fl-red{background:#f87171;box-shadow:0 0 8px #f87171}.fl-wallet{display:flex;justify-content:space-between;align-items:center;margin:15px 0;padding:13px 17px;border:1px solid #a98146;border-radius:13px;background:linear-gradient(110deg,#211a17,#3a2a1d,#17191a);box-shadow:0 8px 20px #0005}.fl-wallet small{display:block;color:#c7a66e;font-size:10px;letter-spacing:.7px}.fl-wallet strong{display:block;font:800 29px Cinzel,serif;color:#f9d67a}.fl-wallet-icon{font-size:35px;color:#c9a458}.fl-controls{padding:16px;border:1px solid #80633e;border-radius:17px;background:linear-gradient(145deg,#191a1a,#101317);box-shadow:0 12px 30px #0006}.fl-section-head{display:flex;flex-direction:column;gap:3px;margin-bottom:13px}.fl-section-head span{font:700 9px Cinzel,serif;letter-spacing:2px;color:#b68e50}.fl-section-head b{font-size:17px;color:#f5dfae}.fl-picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.fl-pick{min-width:0;min-height:91px;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;padding:8px 4px;border:1px solid #594832;border-radius:11px;background:linear-gradient(145deg,#292722,#17191a);color:#f5e4c0;cursor:pointer;transition:.18s}.fl-pick.selected{border-color:#f3d27a;background:linear-gradient(145deg,#5d421e,#302416);box-shadow:0 0 0 1px #d6ad5d,0 0 18px #e5b85b30}.fl-pick-icon{height:30px;display:grid;place-items:center;font-size:24px;font-weight:900}.fl-pick b{font-size:11px}.fl-pick em{font:700 10px Cinzel;color:#e8c26f;font-style:normal}.fl-bar-pick{border-color:#b89443;background:linear-gradient(145deg,#3d321d,#17191a)}.fl-bar-pick .fl-pick-icon{font:900 20px Cinzel;color:#ffe28b;text-shadow:0 1px #5b390d}.fl-bet-row{margin-top:17px;padding:13px;border-radius:12px;background:#0c1112;border:1px solid #665033}.fl-bet-row label{display:block;font-size:12px;color:#e8d3a6}.fl-bet-input{display:grid;grid-template-columns:42px 1fr 42px;gap:7px;margin-top:7px}.fl-bet-input button,.fl-quick button{border:1px solid #9a7742;border-radius:8px;background:#2d261d;color:#f7d889;font-weight:800}.fl-bet-input input{width:100%;min-width:0;text-align:center;border:1px solid #a8844b;border-radius:8px;background:#17191a;color:#ffe4a1;font:700 20px Kanit;padding:7px}.fl-bet-row>small{display:block;margin-top:5px;color:#a99776;font-size:10px}.fl-quick{display:flex;gap:7px;margin-top:9px;flex-wrap:wrap}.fl-quick button{padding:6px 12px;font-size:11px}.fl-preview{margin:13px 0 10px;text-align:center;color:#c4b28d;font-size:11px}.fl-preview b{color:#f4d17c}.fl-spin{width:100%;min-height:53px;border:1px solid #ffe5a2;border-radius:11px;background:linear-gradient(110deg,#8c5b25,#f1d17c,#9b672a);color:#281b0e;font:800 17px Kanit;box-shadow:0 5px 0 #543517,0 10px 18px #0008;cursor:pointer}.fl-spin:disabled{opacity:.55;cursor:not-allowed}.fl-message{margin-top:14px;text-align:center;color:#d9cba9;font-size:13px;min-height:22px}.fl-message.fl-win{color:#a7ffc2;font-weight:700}.fl-payout{text-align:center;color:#a7ffc2;font:800 30px Cinzel;text-shadow:0 0 15px #4ade8066}.fl-footer{text-align:center;padding:22px 0 0;font:700 10px Cinzel;letter-spacing:2px;color:#a88a59}.fl-footer span{padding:0 5px;color:#e9c16e}@media(max-width:390px){.fl-board{height:365px}.fl-center{inset:78px 58px}.fl-light{width:78px;height:61px}.fl-picks{gap:6px}.fl-pick{min-height:85px}.fl-controls{padding:12px}.fl-legend{font-size:9px}}
      `}</style>
    </main>
  );
}
