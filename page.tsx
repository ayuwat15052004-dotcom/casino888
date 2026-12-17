
"use client";

import { useState } from "react";

export default function Home() {
  const [active, setActive] = useState("ภาพรวม");

  const menu = ["ภาพรวม", "บัญชีของฉัน", "รายรับ", "รายจ่าย", "โอนเงิน", "ประวัติรายการ"];

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: "24px", fontFamily: "Arial, sans-serif" }}>
      <header style={{ maxWidth: 1100, margin: "auto" }}>
        <h1 style={{ color: "#38bdf8", marginBottom: 4 }}>CASINO888</h1>
        <p style={{ color: "#94a3b8" }}>ระบบจัดการบัญชีส่วนบุคคล</p>

        <nav style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "28px 0" }}>
          {menu.map((item) => (
            <button key={item} onClick={() => setActive(item)} style={{ padding: "11px 15px", borderRadius: 9, border: "1px solid #334155", background: active === item ? "#0284c7" : "#172033", color: "white", cursor: "pointer" }}>
              {item}
            </button>
          ))}
        </nav>

        <h2>{active}</h2>

        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16, marginTop: 18 }}>
          <div style={{ background: "#172033", padding: 22, borderRadius: 14 }}>
            <p style={{ color: "#94a3b8" }}>ยอดเงินคงเหลือ</p>
            <h2>฿0.00</h2>
          </div>
          <div style={{ background: "#172033", padding: 22, borderRadius: 14 }}>
            <p style={{ color: "#94a3b8" }}>รายรับทั้งหมด</p>
            <h2 style={{ color: "#4ade80" }}>฿0.00</h2>
          </div>
          <div style={{ background: "#172033", padding: 22, borderRadius: 14 }}>
            <p style={{ color: "#94a3b8" }}>รายจ่ายทั้งหมด</p>
            <h2 style={{ color: "#fb7185" }}>฿0.00</h2>
          </div>
        </section>

        <section style={{ background: "#172033", padding: 22, borderRadius: 14, marginTop: 20 }}>
          <h3>ยินดีต้อนรับสู่ CASINO888</h3>
          <p style={{ color: "#94a3b8", lineHeight: 1.8 }}>
            จัดการบัญชี ติดตามรายรับรายจ่าย และตรวจสอบยอดเงินของคุณได้ในที่เดียว
          </p>
          <p style={{ color: "#fbbf24" }}>ระบบกำลังอยู่ระหว่างการตั้งค่าเชื่อมต่อฐานข้อมูล</p>
        </section>
      </header>
    </main>
  );
}
