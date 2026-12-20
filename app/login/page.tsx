"use client";

import { useActionState, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { login } from "./actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, null);
  const [email, setEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState("");

  async function handleForgotPassword() {
    setResetMessage("");

    if (!email.trim()) {
      setResetMessage("กรุณากรอกอีเมลก่อน");
      return;
    }

    setResetLoading(true);

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
    );

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/reset-password`,
      }
    );

    setResetLoading(false);

    if (error) {
      setResetMessage("ส่งอีเมลไม่สำเร็จ: " + error.message);
      return;
    }

    setResetMessage("ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลแล้ว กรุณาตรวจสอบกล่องจดหมาย");
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0b1120",
        color: "#f8fafc",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: 420,
          background: "#172033",
          padding: 28,
          borderRadius: 16,
          border: "1px solid #334155",
        }}
      >
        <h1 style={{ color: "#38bdf8", textAlign: "center" }}>
          CASINO888
        </h1>

        <p style={{ color: "#94a3b8", textAlign: "center" }}>
          เข้าสู่ระบบสมาชิก
        </p>

        <form action={formAction}>
          <label>อีเมล</label>
          <input
            name="email"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={inputStyle}
          />

          <label>รหัสผ่าน</label>
          <input
            name="password"
            type="password"
            required
            autoComplete="current-password"
            style={inputStyle}
          />

          {state?.error && (
            <p style={{ color: "#f87171" }}>{state.error}</p>
          )}

          <button
            type="submit"
            disabled={pending}
            style={{
              width: "100%",
              padding: 13,
              marginTop: 20,
              border: 0,
              borderRadius: 9,
              background: "#0284c7",
              color: "white",
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            {pending ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p style={{ textAlign: "center", color: "#94a3b8", marginTop: 18 }}>
          ยังไม่มีบัญชี? <a href="/register" style={{ color: "#38bdf8" }}>สมัครสมาชิก</a>
        </p>

        <button
          type="button"
          onClick={handleForgotPassword}
          disabled={resetLoading}
          style={{
            width: "100%",
            marginTop: 16,
            padding: 10,
            background: "transparent",
            border: 0,
            color: "#38bdf8",
            fontSize: 14,
            cursor: "pointer",
          }}
        >
          {resetLoading ? "กำลังส่งอีเมล..." : "ลืมรหัสผ่าน?"}
        </button>

        {resetMessage && (
          <p style={{ color: "#fbbf24", textAlign: "center" }}>
            {resetMessage}
          </p>
        )}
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
