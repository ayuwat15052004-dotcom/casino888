
"use client";

import { useState } from "react";

export default function AdminPage() {
  const [active, setActive] = useState("ภาพรวม");

  const menu = [
    "ภาพรวม",
    "บัญชีสมาชิก",
    "เพิ่มเครดิต",
    "หักเครดิต",
    "ประวัติรายการ",
  ];

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0b1120",
        color: "#f8fafc",
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 1100, margin: "auto" }}>
        <header>
          <h1 style={{ color: "#38bdf8" }}>CASINO888</h1>
          <p style={{ color: "#94a3b8" }}>ระบบผู้ดูแลระบบ</p>
        </header>

        <nav
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            margin: "25px 0",
          }}
        >
          {menu.map((item) => (
            <button
              key={item}
              onClick={() => setActive(item)}
              style={{
                padding: "12px 16px",
                borderRadius: 9,
                border: "1px solid #334155",
                background:
                  active === item ? "#0284c7" : "#172033",
                color: "white",
                cursor: "pointer",
              }}
            >
              {item}
            </button>
          ))}
        </nav>

        <h2>{active}</h2>

        {active === "ภาพรวม" && (
          <>
            <section
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit,minmax(200px,1fr))",
                gap: 15,
              }}
            >
              {[
                ["สมาชิกทั้งหมด", "0"],
                ["ยอดเครดิตรวม", "0.00"],
                ["รายการวันนี้", "0"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    background: "#172033",
                    padding: 22,
                    borderRadius: 13,
                  }}
                >
                  <p style={{ color: "#94a3b8" }}>{label}</p>
                  <h2>{value}</h2>
                </div>
              ))}
            </section>

            <section
              style={{
                background: "#172033",
                padding: 22,
                borderRadius: 13,
                marginTop: 18,
              }}
            >
              <h3>ยินดีต้อนรับผู้ดูแลระบบ</h3>
              <p style={{ color: "#94a3b8" }}>
                จัดการบัญชีสมาชิกและตรวจสอบเครดิตภายในระบบ
              </p>
            </section>
          </>
        )}

        {active === "บัญชีสมาชิก" && (
          <section style={panelStyle}>
            <h3>บัญชีสมาชิก</h3>
            <p style={{ color: "#94a3b8" }}>
              ยังไม่ได้เชื่อมข้อมูลสมาชิกจากฐานข้อมูล
            </p>
          </section>
        )}

        {active === "เพิ่มเครดิต" && (
          <section style={panelStyle}>
            <h3>เพิ่มเครดิต</h3>
            <p style={{ color: "#94a3b8" }}>
              หน้านี้จะเชื่อมระบบเพิ่มเครดิตผ่านฐานข้อมูลในขั้นตอนถัดไป
            </p>
          </section>
        )}

        {active === "หักเครดิต" && (
          <section style={panelStyle}>
            <h3>หักเครดิต</h3>
            <p style={{ color: "#94a3b8" }}>
              หน้านี้จะเชื่อมระบบหักเครดิตผ่านฐานข้อมูลในขั้นตอนถัดไป
            </p>
          </section>
        )}

        {active === "ประวัติรายการ" && (
          <section style={panelStyle}>
            <h3>ประวัติรายการ</h3>
            <p style={{ color: "#94a3b8" }}>
              ยังไม่ได้เชื่อมประวัติจากฐานข้อมูล
            </p>
          </section>
        )}

        <p
          style={{
            color: "#64748b",
            fontSize: 12,
            marginTop: 30,
            textAlign: "center",
          }}
        >
          เครดิตเป็นหน่วยเสมือนภายในระบบ ไม่มีมูลค่าเงินสด
        </p>
      </div>
    </main>
  );
}

const panelStyle: React.CSSProperties = {
  background: "#172033",
  padding: 22,
  borderRadius: 13,
};
