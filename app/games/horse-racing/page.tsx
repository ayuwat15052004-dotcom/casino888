
"use client";

import { useEffect, useState } from "react";

const horses = [
  { id: 1, name: "สายฟ้า", color: "#ef4444", speed: 1.05 },
  { id: 2, name: "พายุ", color: "#3b82f6", speed: 0.95 },
  { id: 3, name: "เจ้าทอง", color: "#eab308", speed: 1.1 },
  { id: 4, name: "เงาจันทร์", color: "#a855f7", speed: 0.98 },
  { id: 5, name: "เพชรดำ", color: "#64748b", speed: 1.02 },
  { id: 6, name: "มังกร", color: "#22c55e", speed: 0.93 },
  { id: 7, name: "นักรบ", color: "#f97316", speed: 1.08 },
  { id: 8, name: "ราชัน", color: "#ec4899", speed: 1.00 },
];

export default function HorseRacingPage() {
  const [selected, setSelected] = useState(1);
  const [positions, setPositions] = useState<number[]>(Array(8).fill(0));
  const [running, setRunning] = useState(false);
  const [winner, setWinner] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    if (!running) return;

    const timer = setInterval(() => {
      setPositions((old) => {
        const next = old.map((p, i) =>
          Math.min(100, p + Math.random() * 0.9 * horses[i].speed + 0.25)
        );

        if (next.some((p) => p >= 100)) {
          const first = next.findIndex((p) => p >= 100);
          setWinner(first + 1);
          setRunning(false);
          setHistory((h) => [first + 1, ...h].slice(0, 10));
        }

        return next;
      });
    }, 100);

    return () => clearInterval(timer);
  }, [running]);

  function startRace() {
    if (running) return;
    setPositions(Array(8).fill(0));
    setWinner(null);
    setRunning(true);
  }

  return (
    <main style={{
      minHeight: "100vh",
      background: "linear-gradient(160deg,#090d18,#172235,#080b12)",
      color: "white",
      padding: "20px",
      fontFamily: "Arial,sans-serif"
    }}>
      <div style={{maxWidth: 900, margin: "auto"}}>
        <header style={{textAlign:"center",padding:"20px 0"}}>
          <div style={{color:"#e9bd58",letterSpacing:5,fontSize:13}}>CASINO888</div>
          <h1 style={{fontSize:34,color:"#f6d477",margin:"12px 0"}}>🐎 เกมแข่งม้า</h1>
          <p style={{color:"#b8c2d5"}}>สนามประลอง 8 ม้า • แข่งขันจำลอง</p>
        </header>

        <section style={{
          background:"linear-gradient(135deg,#243b32,#15251f)",
          border:"1px solid #b89a50",
          borderRadius:18,
          padding:16,
          boxShadow:"0 10px 35px #0008"
        }}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:15}}>
            <b style={{color:"#f6d477"}}>🏁 สนามแข่งขัน</b>
            <span style={{color:"#cbd5e1"}}>{running ? "กำลังแข่งขัน..." : winner ? "จบการแข่งขัน" : "รอเริ่มการแข่งขัน"}</span>
          </div>

          {horses.map((horse,i)=>(
            <div key={horse.id} style={{
              display:"flex",
              alignItems:"center",
              gap:8,
              marginBottom:10
            }}>
              <div style={{width:28,fontWeight:"bold",color:horse.color}}>{horse.id}</div>
              <div style={{flex:1,background:"#101a18",borderRadius:8,height:38,position:"relative",overflow:"hidden",border:"1px solid #53645a"}}>
                <div style={{
                  position:"absolute",
                  left:0,
                  top:0,
                  height:"100%",
                  width:`${positions[i]}%`,
                  background:`${horse.color}55`,
                  transition:"width .1s linear"
                }}/>
                <div style={{
                  position:"absolute",
                  left:`${Math.min(positions[i],94)}%`,
                  top:3,
                  fontSize:25,
                  transition:"left .1s linear"
                }}>🐎</div>
              </div>
              <div style={{width:70,fontSize:12,color:"#ddd"}}>{horse.name}</div>
            </div>
          ))}
          <div style={{textAlign:"right",fontSize:12,color:"#f6d477"}}>🏁 เส้นชัย</div>
        </section>

        <section style={{
          marginTop:20,
          padding:18,
          background:"#151d2b",
          border:"1px solid #39465b",
          borderRadius:16
        }}>
          <h2 style={{color:"#f6d477",fontSize:19}}>เลือกม้าที่คุณคิดว่าจะชนะ</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,minmax(0,1fr))",gap:9,marginTop:15}}>
            {horses.map(h=>(
              <button key={h.id} onClick={()=>!running && setSelected(h.id)} style={{
                padding:"12px 4px",
                borderRadius:10,
                border:selected===h.id?"2px solid #f6d477":"1px solid #46536a",
                background:selected===h.id?"#57451d":"#202b3d",
                color:"white",
                cursor:"pointer"
              }}>
                <div style={{fontSize:23}}>🐎</div>
                <b>{h.id}. {h.name}</b>
              </button>
            ))}
          </div>

          <button onClick={startRace} disabled={running} style={{
            width:"100%",
            marginTop:18,
            padding:16,
            border:0,
            borderRadius:12,
            background:running?"#596273":"linear-gradient(90deg,#d49b32,#f4d477)",
            color:running?"white":"#211606",
            fontSize:18,
            fontWeight:"bold",
            cursor:running?"not-allowed":"pointer"
          }}>
            {running?"🏇 กำลังแข่ง...":"🏁 เริ่มการแข่งขัน"}
          </button>

          {winner && (
            <div style={{textAlign:"center",marginTop:18,padding:15,background:"#263a2c",borderRadius:12}}>
              <div style={{fontSize:30}}>🏆</div>
              <h2 style={{color:"#f6d477"}}>ม้าหมายเลข {winner} ชนะ!</h2>
              <p>คุณเลือกม้าหมายเลข {selected} {selected===winner?"ถูกต้อง!":"ลองใหม่รอบหน้า"}</p>
            </div>
          )}
        </section>

        <section style={{marginTop:20,padding:16,background:"#151d2b",borderRadius:14}}>
          <h3 style={{color:"#f6d477"}}>📋 ประวัติการแข่งขัน</h3>
          {history.length===0?<p style={{color:"#9ca3af"}}>ยังไม่มีผลการแข่งขัน</p>:history.map((id,i)=>(
            <div key={i} style={{padding:"8px 0",borderBottom:"1px solid #344054"}}>
              รอบที่ {history.length-i} — ม้าหมายเลข {id} ({horses[id-1].name}) ชนะ
            </div>
          ))}
        </section>

        <p style={{textAlign:"center",fontSize:12,color:"#8290a5",marginTop:25}}>
          เกมจำลองเพื่อความบันเทิงเท่านั้น ไม่มีการเดิมพันหรือแลกเปลี่ยนเงินจริง
        </p>
      </div>
    </main>
  );
}
