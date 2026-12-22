"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

function normalizeThaiPhone(value: string) {
  const compact = value.replace(/[\\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(compact)) return "+66" + compact.slice(1);
  if (/^66[0-9]{9}$/.test(compact)) return "+" + compact;
  if (/^\\+66[0-9]{9}$/.test(compact)) return compact;
  return null;
}

export default function MemberSignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [needsOtp, setNeedsOtp] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSignup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    const normalizedPhone = normalizeThaiPhone(phone);
    if (!name.trim() || !normalizedPhone || password.length < 8) {
      setError("กรุณากรอกชื่อ เบอร์โทรศัพท์ให้ถูกต้อง และรหัสผ่านอย่างน้อย 8 ตัวอักษร");
      return;
    }
    setPending(true);
    const { data, error: signupError } = await supabase.auth.signUp({
      phone: normalizedPhone,
      password,
      options: { data: { name: name.trim(), full_name: name.trim() } },
    });
    setPending(false);
    if (signupError) {
      setError(signupError.message.includes("already registered")
        ? "เบอร์โทรศัพท์นี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบ"
        : "สมัครไม่สำเร็จ: " + signupError.message);
      return;
    }
    if (data.session) {
      router.replace("/");
      router.refresh();
      return;
    }
    setNeedsOtp(true);
    setNotice("ส่งรหัสยืนยันไปยัง SMS แล้ว กรุณากรอกรหัสเพื่อยืนยันเบอร์โทรศัพท์");
  }

  async function handleVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const normalizedPhone = normalizeThaiPhone(phone);
    if (!normalizedPhone || !otp.trim()) {
      setPending(false);
      setError("กรุณากรอกรหัสยืนยัน SMS");
      return;
    }
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone: normalizedPhone,
      token: otp.trim(),
      type: "sms",
    });
    setPending(false);
    if (verifyError) {
      setError("ยืนยันไม่สำเร็จ: " + verifyError.message);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  const field: React.CSSProperties = {
    display: "block", width: "100%", boxSizing: "border-box", padding: 12,
    marginTop: 8, marginBottom: 18, borderRadius: 8, border: "1px solid #475569",
    background: "#0b1120", color: "white", fontSize: 16,
  };

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", display: "grid", placeItems: "center", padding: 20, fontFamily: "Arial, sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 420, background: "#172033", padding: 28, borderRadius: 16, border: "1px solid #334155" }}>
        <h1 style={{ color: "#38bdf8", textAlign: "center" }}>CASINO888</h1>
        <p style={{ color: "#94a3b8", textAlign: "center" }}>สมัครสมาชิกใหม่</p>
        <form onSubmit={needsOtp ? handleVerify : handleSignup}>
          {!needsOtp ? <>
            <label htmlFor="name">ชื่อสมาชิก</label>
            <input id="name" required value={name} onChange={e => setName(e.target.value)} placeholder="กรอกชื่อที่ใช้ในระบบ" style={field} />
            <label htmlFor="phone">เบอร์โทรศัพท์</label>
            <input id="phone" type="tel" required autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="08XXXXXXXX" style={field} />
            <label htmlFor="password">ตั้งรหัสผ่าน (อย่างน้อย 8 ตัว)</label>
            <input id="password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={field} />
          </> : <>
            <label htmlFor="otp">รหัสยืนยัน SMS</label>
            <input id="otp" inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={e => setOtp(e.target.value)} placeholder="กรอกรหัส OTP" style={field} />
          </>}
          {error && <p style={{ color: "#f87171" }}>{error}</p>}
          {notice && <p style={{ color: "#fbbf24" }}>{notice}</p>}
          <button type="submit" disabled={pending} style={{ width: "100%", padding: 13, marginTop: 12, border: 0, borderRadius: 9, background: "#0284c7", color: "white", fontSize: 16, cursor: "pointer" }}>
            {pending ? "กำลังดำเนินการ..." : needsOtp ? "ยืนยันเบอร์โทรศัพท์" : "สมัครสมาชิก"}
          </button>
        </form>
        <p style={{ textAlign: "center", marginTop: 18, padding: 12, borderRadius: 9, background: "#073b2a", border: "1px solid #16a34a" }}><a href="https://line.me/ti/p/FFdUTEd3wb" target="_blank" rel="noopener noreferrer" style={{ color: "#86efac", fontWeight: 700, textDecoration: "none" }}>ติดต่อแอดมินทาง LINE</a></p>
        <p style={{ textAlign: "center", marginTop: 18 }}><a href="/member-login" style={{ color: "#38bdf8" }}>มีบัญชีแล้ว? เข้าสู่ระบบ</a></p>
      </section>
    </main>
  );
}
