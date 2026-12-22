"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

export default function MemberLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const value = identifier.trim();
    if (!value || !password) {
      setError("กรุณากรอกอีเมลหรือเบอร์โทรศัพท์และรหัสผ่าน");
      return;
    }

    setPending(true);
    try {
      if (value.includes("@")) {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: value.toLowerCase(),
          password,
        });
        if (loginError) {
          const code = loginError.code || "";
          if (code === "email_not_confirmed") {
            setError("อีเมลนี้ยังไม่ได้ยืนยัน กรุณาตรวจสอบสถานะยืนยันอีเมลในระบบ");
          } else if (code === "invalid_credentials" || code === "user_not_found") {
            setError("Supabase Auth ปฏิเสธข้อมูลเข้าสู่ระบบ (invalid_credentials) — ต้องตรวจว่าบัญชีอีเมลนี้อยู่ในโปรเจกต์ Supabase ที่เว็บใช้อยู่หรือไม่");
          } else if (code === "too_many_requests") {
            setError("ลองเข้าสู่ระบบหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่");
          } else {
            setError(`เข้าสู่ระบบไม่สำเร็จ: ${code || loginError.status || "AUTH_ERROR"}`);
          }
          setPending(false);
          return;
        }
      } else {
        const response = await fetch("/api/member-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: value, password }),
        });
        const result = await response.json();
        if (!response.ok) {
          setError(result.error || "เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง");
          setPending(false);
          return;
        }
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("เชื่อมต่อระบบเข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
      setPending(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", display: "grid", placeItems: "center", padding: 20, fontFamily: "Arial, sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 420, background: "#172033", padding: 28, borderRadius: 16, border: "1px solid #334155" }}>
        <h1 style={{ color: "#38bdf8", textAlign: "center" }}>CASINO888</h1>
        <p style={{ color: "#94a3b8", textAlign: "center" }}>เข้าสู่ระบบสมาชิก</p>
        <form onSubmit={handleLogin}>
          <label htmlFor="identifier">อีเมลหรือเบอร์โทรศัพท์</label>
          <input id="identifier" type="text" autoComplete="username" required value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder="กรอกอีเมลหรือ 08XXXXXXXX" style={inputStyle} />
          <label htmlFor="password">รหัสผ่าน</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} style={inputStyle} />
          {error && <p style={{ color: "#f87171" }}>{error}</p>}
          <button type="submit" disabled={pending} style={{ width: "100%", padding: 13, marginTop: 12, border: 0, borderRadius: 9, background: "#0284c7", color: "white", fontSize: 16, cursor: "pointer" }}>
            {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบสมาชิก"}
          </button>
        </form>
        <p style={{ textAlign: "center", marginTop: 18, padding: 12, borderRadius: 9, background: "#073b2a", border: "1px solid #16a34a" }}><a href="https://line.me/ti/p/FFdUTEd3wb" target="_blank" rel="noopener noreferrer" style={{ color: "#86efac", fontWeight: 700, textDecoration: "none" }}>ติดต่อแอดมินทาง LINE</a></p>
        <p style={{ textAlign: "center", marginTop: 18, marginBottom: 12 }}>ยังไม่มีบัญชีสมาชิก? <a href="/member-signup" style={{ color: "#38bdf8", fontWeight: 700 }}>สมัครสมาชิกใหม่</a></p>
        <p style={{ textAlign: "center", marginTop: 18 }}><a href="/" style={{ color: "#38bdf8" }}>กลับหน้าหลัก</a></p>
      </section>
    </main>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: 12,
  marginTop: 8,
  marginBottom: 18,
  borderRadius: 8,
  border: "1px solid #475569",
  background: "#0b1120",
  color: "white",
  fontSize: 16,
};
