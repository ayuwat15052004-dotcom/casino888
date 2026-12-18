
"use server";

import { createClient } from "../../lib/supabase/server";
import { redirect } from "next/navigation";

export async function login(
  _prevState: { error: string } | null,
  formData: FormData
) {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!email || !password) {
    return { error: "กรุณากรอกอีเมลและรหัสผ่าน" };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง" };
  }

  const { data: isAdmin, error: adminError } =
    await supabase.rpc("c8_is_admin");

  if (adminError || isAdmin !== true) {
    await supabase.auth.signOut();
    return { error: "บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลระบบ" };
  }

  redirect("/admin");
}
