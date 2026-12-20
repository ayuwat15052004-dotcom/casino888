"use server";

import { createClient } from "../../lib/supabase/server";
import { redirect } from "next/navigation";

function normalizeThaiPhone(value: string) {
  const digits = value.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(digits)) return "+66" + digits.slice(1);
  if (/^66[0-9]{9}$/.test(digits)) return "+" + digits;
  return digits;
}

export async function login(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const identifier = String(formData.get("identifier") || "").trim();
  const password = String(formData.get("password") || "");

  if (!identifier || !password) {
    return { error: "กรุณากรอกเบอร์โทรศัพท์และรหัสผ่าน" };
  }

  const supabase = await createClient();
  const credentials = identifier.includes("@")
    ? { email: identifier, password }
    : { phone: normalizeThaiPhone(identifier), password };
  const { error } = await supabase.auth.signInWithPassword(credentials);

  if (error) {
    console.error("CASINO888 login failed", { code: error.code, status: error.status, message: error.message });
    return { error: "เบอร์โทรศัพท์/อีเมล หรือรหัสผ่านไม่ถูกต้อง" };
  }

  const { data: isAdmin } = await supabase.rpc("c8_is_admin");
  if (isAdmin === true) redirect("/admin");
  redirect("/");
}
