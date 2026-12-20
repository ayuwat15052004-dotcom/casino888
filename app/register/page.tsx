"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 6) {
      setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
      return;
    }
    if (password !== confirmPassword) {
      setError("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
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

    setMessage("สร้างบัญชีแล้ว กรุณายืนยันอีเมลจากกล่องจดหมายก่อนเข้าสู่ระบบ หากต้องการให้สมัครแล้วเข้าเล่นได้ทันที แอดมินต้องปิดการยืนยันอีเมลใน Supabase Auth");
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "Arial, sans-serif" }}>
      <section style={{ width: "100%", maxWidth: 440, background: "#172033", padding: 28, borderRadius: 16, border: "1px solid #334155" }}>
        <h1 style={{ color: "#38bdf8", textAlign: "center" }}>CASINO888</h1>
        <h2 style={{ textAlign: "center" }}>สมัครสมาชิก</h2>
        <p style={{ color: "#94a3b8", textAlign: "center" }}>สมัครฟรี เริ่มต้น 0 เครดิต และรอแอดมินเติมเครดิตให้</p>
        <form onSubmit={handleRegister}>
          <label>ชื่อที่แสดง</label>
          <input required maxLength={40} value={name} onChange={e => setName(e.target.value)} style={field} />
          <label>อีเมล</label>
          <input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} style={field} />
          <label>รหัสผ่าน (อย่างน้อย 6 ตัว)</label>
          <input required type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={field} />
          <label>ยืนยันรหัสผ่าน</label>
          <input required type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={field} />
          {error && <p role="alert" style={{ color: "#fca5a5" }}>{error}</p>}
          {message && <p role="status" style={{ color: "#fbbf24" }}>{message}</p>}
          <button disabled={loading} type="submit" style={{ width: "100%", padding: 13, marginTop: 10, border: 0, borderRadius: 9, background: "#0284c7", color: "white", fontSize: 16 }}>
            {loading ? "กำลังสมัคร..." : "สมัครสมาชิก"}
          </button>
        </form>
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
