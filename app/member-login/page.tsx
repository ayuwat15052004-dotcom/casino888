"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

function normalizePhone(value: string) {
  const digits = value.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(digits)) return "+66" + digits.slice(1);
  if (/^66[0-9]{9}$/.test(digits)) return "+" + digits;
  if (/^\+66[0-9]{9}$/.test(digits)) return digits;
  return digits.startsWith("+") ? digits : "+" + digits;
}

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

    const isEmail = value.includes("@");
    const credentials = isEmail
      ? { email: value.toLowerCase(), password }
      : { phone: normalizePhone(value), password };

    if (!isEmail && !/^\+[1-9][0-9]{7,14}$/.test(credentials.phone)) {
      setError("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง เช่น 0812345678");
      return;
    }

    setPending(true);
    const { error: loginError } = await supabase.auth.signInWithPassword(credentials);
    setPending(false);
    if (loginError) {
      setError("ระบบล็อกอินแจ้งว่า: " + loginError.message + (loginError.code ? " [" + loginError.code + "]" : ""));
      return;
    }
    router.replace("/");
    router.refresh();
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
