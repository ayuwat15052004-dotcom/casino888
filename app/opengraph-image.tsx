import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "กระต่ายแสนซน • CASINO888";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{
        width: "100%", height: "100%", display: "flex", position: "relative",
        alignItems: "center", justifyContent: "center", overflow: "hidden",
        background: "linear-gradient(135deg,#b9f27c 0%,#48bd65 48%,#14734a 100%)",
        fontFamily: "Arial, sans-serif",
      }}>
        <div style={{ position: "absolute", inset: 24, border: "12px solid #f5c54d", borderRadius: 44, boxShadow: "0 0 0 8px #754018" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 180, background: "linear-gradient(180deg,rgba(255,255,255,.55),transparent)", display: "flex" }} />
        <div style={{ position: "absolute", left: 75, top: 60, fontSize: 110, display: "flex" }}>🌼</div>
        <div style={{ position: "absolute", right: 75, top: 55, fontSize: 105, display: "flex" }}>🥕</div>
        <div style={{ position: "absolute", top: 55, fontSize: 245, display: "flex", filter: "drop-shadow(0 12px 8px rgba(0,0,0,.25))" }}>🐰</div>
        <div style={{
          position: "absolute", bottom: 72, left: 105, right: 105, height: 190,
          borderRadius: 34, border: "9px solid #7a3b12",
          background: "linear-gradient(180deg,#ffd66b,#d97913)",
          boxShadow: "0 14px 0 rgba(70,35,10,.35)", display: "flex",
          flexDirection: "column", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{ color: "#fff2a1", fontSize: 76, fontWeight: 900, textShadow: "4px 5px 0 #8d4308", display: "flex" }}>กระต่าย</div>
          <div style={{ color: "#ff4fbc", fontSize: 76, fontWeight: 900, textShadow: "4px 5px 0 #7c1457", display: "flex" }}>แสนซน</div>
        </div>
        <div style={{ position: "absolute", bottom: 34, fontSize: 27, fontWeight: 800, color: "white", textShadow: "2px 3px 5px #17452d", display: "flex" }}>CASINO888 • เข้าสู่ระบบสมาชิก</div>
      </div>
    ),
    { ...size }
  );
}
