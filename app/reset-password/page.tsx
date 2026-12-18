"use client";

import { useEffect, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();

  const [supabase, setSupabase] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("กำลังตรวจสอบลิงก์...");

  useEffect(() => {
    let active = true;
    let subscription: any = null;

    async function initialize() {
      try {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

        if (!url || !key) {
          throw new Error("ไม่พบค่า Supabase Environment Variables");
        }

        const client = createBrowserClient(url, key);
        if (!active) return;

        setSupabase(client);

        const params = new URLSearchParams(window.location.search);
        const errorCode = params.get("error_code");
        const errorDescription = params.get("error_description");

        if (errorCode) {
          if (errorCode === "otp_expired") {
            throw new Error("ลิงก์รีเซ็ตรหัสผ่านหมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่");
          }
          throw new Error(
            errorDescription
              ? decodeURIComponent(errorDescription.replace(/\+/g, " "))
              : "ลิงก์ไม่ถูกต้อง กรุณาขอลิงก์ใหม่"
          );
        }

        const {
          data: { subscription: authSubscription },
        } = client.auth.onAuthStateChange((event: string, session: any) => {
          if (!active) return;

          if (
            (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
            session
          ) {
            setReady(true);
            setMessage("");
          }
        });

        subscription = authSubscription;

        const code = params.get("code");
        const tokenHash = params.get("token_hash");
        const type = params.get("type");

        if (code) {
          const { data, error } =
            await client.auth.exchangeCodeForSession(code);

          if (error) throw error;

          if (data.session && active) {
            setReady(true);
            setMessage("");
            return;
          }
        }

        if (tokenHash && type === "recovery") {
          const { data, error } = await client.auth.verifyOtp({
            token_hash: tokenHash,
            type: "recovery",
          });

          if (error) throw error;

          if (data.session && active) {
            setReady(true);
            setMessage("");
            return;
          }
        }

        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, "")
        );

        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        const hashType = hashParams.get("type");

        if (accessToken && refreshToken) {
          if (hashType && hashType !== "recovery") {
            throw new Error("ลิงก์นี้ไม่ใช่ลิงก์รีเซ็ตรหัสผ่าน");
          }

          const { data, error } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) throw error;

          if (data.session && active) {
            setReady(true);
            setMessage("");
            return;
          }
        }

        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        if (data.session && active) {
          setReady(true);
          setMessage("");
        } else if (active) {
          setMessage("ไม่พบเซสชัน กรุณาขอลิงก์รีเซ็ตรหัสผ่านใหม่");
        }
      } catch (error: any) {
        if (active) {
          setReady(false);
          setMessage("ตรวจสอบลิงก์ไม่สำเร็จ: " + error.message);
        }
      }
    }

    initialize();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!supabase || !ready) {
      setMessage("ไม่พบเซสชัน กรุณาขอลิงก์รีเซ็ตรหัสผ่านใหม่");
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

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) throw error;

      setMessage("เปลี่ยนรหัสผ่านสำเร็จแล้ว กำลังไปหน้าเข้าสู่ระบบ");

      setTimeout(() => {
        router.replace("/login");
      }, 1500);
    } catch (error: any) {
      setMessage("เปลี่ยนรหัสผ่านไม่สำเร็จ: " + error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#0b1120",
        color: "white",
        padding: 20,
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#172033",
          padding: 24,
          borderRadius: 16,
        }}
      >
        <h1 style={{ fontSize: 24 }}>ตั้งรหัสผ่านใหม่</h1>

        <p style={{ color: "#aab4c8" }}>
          ตั้งรหัสผ่านใหม่อย่างน้อย 8 ตัวอักษร
        </p>

        <label>รหัสผ่านใหม่</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
          style={inputStyle}
        />

        <label>ยืนยันรหัสผ่านใหม่</label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={8}
          autoComplete="new-password"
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
            fontSize: 16,
            opacity: loading || !ready ? 0.5 : 1,
          }}
        >
          {loading ? "กำลังบันทึก..." : "บันทึกรหัสผ่านใหม่"}
        </button>

        {message && (
          <p style={{ color: "#fbbf24", marginTop: 12 }}>
            {message}
          </p>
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
  boxSizing: "border-box",
};
