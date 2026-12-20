"use client";

import { useState } from "react";
import { RabbitGame } from "../components/RabbitGame";
import { RabbitRaceGame } from "../components/RabbitRaceGame";

export default function Home() {
  const [active, setActive] = useState("ภาพรวม");
  const menu = ["ภาพรวม", "บัญชีของฉัน", "รายรับ", "รายจ่าย", "โอนเงิน", "ประวัติรายการ"];

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: 18, fontFamily: "Arial, sans-serif" }}>
      <header style={{ maxWidth: 1200, margin: "auto" }}>
        <h1 style={{ color: "#38bdf8" }}>CASINO888</h1>
        <p style={{ color: "#94a3b8" }}>ศูนย์รวมเกมกระต่ายและระบบสมาชิก</p>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "20px 0" }}>
          {menu.map(item => (
            <button key={item} onClick={() => setActive(item)} style={{ padding: 11, borderRadius: 9, background: active === item ? "#0284c7" : "#172033", color: "white", border: "1px solid #334155" }}>{item}</button>
          ))}
        </nav>
        <h2 style={{ marginTop: 8 }}>{active}</h2>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginBottom: 20 }}>
          {["ยอดเงินคงเหลือ", "รายรับทั้งหมด", "รายจ่ายทั้งหมด"].map(item => (
            <div key={item} style={{ background: "#172033", padding: 18, borderRadius: 14, border: "1px solid #334155" }}>
              <p style={{ color: "#94a3b8", margin: 0 }}>{item}</p>
              <h2>฿0.00</h2>
            </div>
          ))}
        </section>
        <section style={{ background: "#172033", padding: 18, borderRadius: 14, marginBottom: 20 }}>
          <h3>เลือกเล่นเกมได้ทันที</h3>
          <p style={{ color: "#94a3b8", marginBottom: 0 }}>เกมทั้งสองอยู่ในหน้าเดียวกัน ไม่ต้องกดเปลี่ยนหน้า</p>
        </section>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,440px),1fr))", gap: 18, alignItems: "start" }}>
          <div style={{ minWidth: 0, border: "1px solid #334155", borderRadius: 16, overflow: "hidden" }}>
            <RabbitGame />
          </div>
          <div style={{ minWidth: 0, border: "1px solid #334155", borderRadius: 16, overflow: "hidden" }}>
            <RabbitRaceGame />
          </div>
        </section>
      </header>
    </main>
  );
}
