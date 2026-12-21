"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export default function Home() {
  const [active, setActive] = useState("ภาพรวม");
  const [balance, setBalance] = useState<number | null>(null);
  const [balanceError, setBalanceError] = useState("กำลังตรวจสอบบัญชี...");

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
          setBalance(null);
          setBalanceError("ยังไม่ได้เข้าสู่ระบบสมาชิก");
          return;
        }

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
  const menu = ["ภาพรวม", "บัญชีของฉัน", "รายรับ", "รายจ่าย", "โอนเงิน", "ประวัติรายการ"];

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", padding: 24, fontFamily: "Arial, sans-serif" }}>
      <header style={{ maxWidth: 1100, margin: "auto" }}>
        <h1 style={{ color: "#38bdf8" }}>CASINO888</h1>
        <p style={{ color: "#94a3b8" }}>ระบบจัดการบัญชีส่วนบุคคล</p>
        <nav style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "28px 0" }}>
          {menu.map(item => (
            <button key={item} onClick={() => setActive(item)} style={{ padding: 11, borderRadius: 9, background: active === item ? "#0284c7" : "#172033", color: "white", border: "1px solid #334155" }}>{item}</button>
          ))}
        </nav>
        <section style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 22 }}>
          <a href="/games/cave-queen" style={{ display: "inline-block", padding: "13px 18px", borderRadius: 10, background: "linear-gradient(135deg,#b7791f,#68401c)", color: "#fff4ce", textDecoration: "none", fontWeight: 700, border: "1px solid #e3b85b" }}>👑 CAVE QUEEN – สาวถ้ำมหาสมบัติ</a>
        </section>
        <h2>{active}</h2>
        {balance === null && <p><a href="/member-login" style={{ color: "#38bdf8", textDecoration: "underline" }}>เข้าสู่ระบบสมาชิก (อีเมลหรือเบอร์โทรศัพท์)</a></p>}
        <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
          {["ยอดเงินคงเหลือ", "รายรับทั้งหมด", "รายจ่ายทั้งหมด"].map(item => (
            <div key={item} style={{ background: "#172033", padding: 22, borderRadius: 14 }}>
              <p style={{ color: "#94a3b8" }}>{item}</p>
              <h2>{item === "ยอดเงินคงเหลือ" ? (balance === null ? (balanceError || "กำลังโหลด...") : `${balance.toLocaleString()} เครดิต`) : "฿0.00"}</h2>
            </div>
          ))}
        </section>
        <section style={{ background: "#172033", padding: 22, borderRadius: 14, marginTop: 20 }}>
          <h3>ยินดีต้อนรับสู่ CASINO888</h3>
          <p style={{ color: "#94a3b8" }}>จัดการบัญชี ติดตามรายรับรายจ่าย และตรวจสอบยอดเงินของคุณได้ในที่เดียว</p>
          <p style={{ color: "#fbbf24" }}>สมาชิกสามารถเข้าสู่ระบบด้วยอีเมลหรือเบอร์โทรศัพท์ที่ผูกกับบัญชี เพื่อโหลดข้อมูลยอดเงิน</p>
        </section>
      </header>
    </main>
  );
}
