"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!
    )
  );

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!ready) {
      setMessage("ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้องหรือหมดอายุ กรุณาขอลิงก์ใหม่");
      return;
    }

    if (password.length < 8) {
      setMessage("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setMessage("เปลี่ยนรหัสผ่านไม่สำเร็จ: " + error.message);
      return;
    }

    setMessage("เปลี่ยนรหัสผ่านสำเร็จแล้ว กำลังไปหน้าเข้าสู่ระบบ");
    setTimeout(() => router.replace("/login"), 1500);
  }

  return (
    <main style={{
      minHeight: "100vh",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      background: "#0b1120",
      color: "white",
      padding: 20
    }}>
      <form onSubmit={handleSubmit} style={{
        width: "100%",
        maxWidth: 380,
        background: "#172033",
        padding: 24,
        borderRadius: 16
      }}>
        <h1 style={{ fontSize: 24, marginBottom: 12 }}>ตั้งรหัสผ่านใหม่</h1>
        <p style={{ color: "#aab4c8", marginBottom: 20 }}>
          กรุณาตั้งรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร
        </p>

        <label>รหัสผ่านใหม่</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          style={inputStyle}
        />

        <label>ยืนยันรหัสผ่านใหม่</label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={loading || !ready}
          style={{
            width: "100%",
            padding: 13,
            marginTop: 20,
            background: "#2563eb",
            color: "white",
            border: 0,
            borderRadius: 8,
            fontSize: 16
          }}
        >
          {loading ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
        </button>

        {!ready && (
          <p style={{ color: "#fbbf24", marginTop: 12 }}>
            กำลังตรวจสอบลิงก์รีเซ็ตรหัสผ่าน...
          </p>
        )}

        {message && (
          <p style={{ marginTop: 16, color: "#fbbf24" }}>{message}</p>
        )}
      </form>
    </main>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: 12,
  marginTop: 8,
  marginBottom: 16,
  borderRadius: 8,
  border: "1px solid #475569",
  background: "#0b1120",
  color: "white",
  boxSizing: "border-box"
};
