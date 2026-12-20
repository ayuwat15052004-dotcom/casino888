"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

function normalizeThaiPhone(value: string) {
  const digits = value.replace(/[\\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(digits)) return "+66" + digits.slice(1);
  if (/^66[0-9]{9}$/.test(digits)) return "+" + digits;
  return digits;
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingPhone, setPendingPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const normalizedPhone = normalizeThaiPhone(phone.trim());
    if (!/^\\+?[1-9][0-9]{7,14}$/.test(normalizedPhone)) {
      setError("กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง");
      return;
    }
    if (password.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (password !== confirmPassword) {
      setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }

    const authPhone = normalizedPhone.startsWith("+") ? normalizedPhone : "+" + normalizedPhone;
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      phone: authPhone,
      password,
      options: { data: { display_name: name.trim() } },
    });
    setLoading(false);

    if (signUpError) {
      setError("สมัครสมาชิกไม่สำเร็จ: " + signUpError.message);
      return;
    }

    if (data.session) {
      router.replace("/");
      router.refresh();
      return;
    }

    setPendingPhone(authPhone);
    setMessage("ระบบส่งรหัสยืนยัน SMS แล้ว กรุณากรอกรหัส OTP ที่ได้รับ");
  }

  async function handleVerifyOtp() {
    setError("");
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      phone: pendingPhone,
      token: otp.trim(),
      type: "sms",
    });
    setLoading(false);

    if (verifyError) {
      setError("ยืนยันเบอร์โทรไม่สำเร็จ: " + verifyError.message);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "Arial, sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 440, background: "#172033", padding: 28, borderRadius: 16, border: "1px solid #334155" }}>
        <h1 style={{ color: "#38bdf8", textAlign: "center" }}>CASINO888</h1>
        <h2 style={{ textAlign: "center" }}>สมัครสมาชิก</h2>
        <p style={{ color: "#94a3b8", textAlign: "center" }}>สมัครด้วยเบอร์โทรศัพท์ เริ่มต้น 0 เครดิต และรอแอดมินเติมเครดิตให้</p>
        {!pendingPhone ? (
          <form onSubmit={handleRegister}>
            <label>ชื่อที่แสดง</label>
            <input required maxLength={40} value={name} onChange={e => setName(e.target.value)} style={field} />
            <label>เบอร์โทรศัพท์</label>
            <input required type="tel" inputMode="tel" autoComplete="tel" placeholder="08XXXXXXXX" value={phone} onChange={e => setPhone(e.target.value)} style={field} />
            <label>รหัสผ่าน (อย่างน้อย 6 ตัว)</label>
            <input required type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={field} />
            <label>ยืนยันรหัสผ่าน</label>
            <input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={field} />
            {error && <p role="alert" style={{ color: "#fca5a5" }}>{error}</p>}
            <button disabled={loading} type="submit" style={buttonStyle}>{loading ? "กำลังสมัคร..." : "สมัครสมาชิก"}</button>
          </form>
        ) : (
          <div>
            <p role="status" style={{ color: "#fbbf24" }}>{message}</p>
            <label>รหัส OTP จาก SMS</label>
            <input inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value)} style={field} />
            {error && <p role="alert" style={{ color: "#fca5a5" }}>{error}</p>}
            <button disabled={loading || !otp.trim()} onClick={handleVerifyOtp} style={buttonStyle}>{loading ? "กำลังตรวจสอบ..." : "ยืนยันเบอร์โทรศัพท์"}</button>
          </div>
        )}
        <p style={{ textAlign: "center", color: "#94a3b8" }}>มีบัญชีแล้ว? <a href="/login" style={{ color: "#38bdf8" }}>เข้าสู่ระบบ</a></p>
      </section>
    </main>
  );
}

const field: React.CSSProperties = {
  display: "block", width: "100%", boxSizing: "border-box", padding: 12,
  marginTop: 8, marginBottom: 16, borderRadius: 8,
  border: "1px solid #475569", background: "#0b1120", color: "white", fontSize: 16,
};

const buttonStyle: React.CSSProperties = {
  width: "100%", padding: 13, marginTop: 10, border: 0, borderRadius: 9,
  background: "#0284c7", color: "white", fontSize: 16,
};
