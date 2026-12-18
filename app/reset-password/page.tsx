
"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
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
      if (
        event === "PASSWORD_RECOVERY" ||
        (event === "SIGNED_IN" && session)
      ) {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setReady(true);
      }
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("รหัสผ่านทั้งสองช่องไม่ตรงกัน");
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password: password,
    });

    setLoading(false);

    if (error) {
      setMessage("เปลี่ยนรหัสผ่านไม่สำเร็จ: " + error.message);
      return;
    }

    setMessage("เปลี่ยนรหัสผ่านสำเร็จแล้ว!");
    setTimeout(() => {
      router.replace("/login");
    }, 1500);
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
        <h1
          style={{
            color: "#38bdf8",
            textAlign: "center",
          }}
        >
          CASINO888
        </h1>

        <p style={{ textAlign: "center", color: "#94a3b8" }}>
          ตั้งรหัสผ่านผู้ดูแลใหม่
        </p>

        {!ready ? (
          <p style={{ color: "#fbbf24", textAlign: "center" }}>
            กำลังตรวจสอบลิงก์ กรุณารอสักครู่
            หากไม่สำเร็จ โปรดขอลิงก์รีเซ็ตใหม่
          </p>
        ) : (
          <form onSubmit={handleSubmit}>
            <label>รหัสผ่านใหม่</label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={8}
              style={inputStyle}
              placeholder="อย่างน้อย 8 ตัวอักษร"
            />

            <label>ยืนยันรหัสผ่านใหม่</label>

            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              style={inputStyle}
              placeholder="กรอกรหัสผ่านอีกครั้ง"
            />

            {message && (
              <p
                style={{
                  color: message.includes("สำเร็จ")
                    ? "#4ade80"
                    : "#f87171",
                  textAlign: "center",
                }}
              >
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: 14,
                marginTop: 18,
                border: 0,
                borderRadius: 9,
                background: "#0284c7",
                color: "white",
                fontSize: 16,
                cursor: "pointer",
              }}
            >
              {loading ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
            </button>
          </form>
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
