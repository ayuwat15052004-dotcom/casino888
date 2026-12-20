"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../../lib/supabase/server";
import { redirect } from "next/navigation";

function normalizeThaiPhone(value: string) {
  const digits = value.replace(/[\\s()-]/g, "");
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
  let credentials: { email: string; password: string };

  if (identifier.includes("@")) {
    credentials = { email: identifier, password };
  } else {
    const phone = normalizeThaiPhone(identifier);
    if (!/^\\+[1-9][0-9]{7,14}$/.test(phone)) {
      return { error: "กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง" };
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!serviceKey || !supabaseUrl) {
      console.error("CASINO888 phone login: server admin credentials are not configured");
      return { error: "ระบบเข้าสู่ระบบด้วยเบอร์โทรยังตั้งค่าไม่ครบ กรุณาติดต่อแอดมิน" };
    }

    const admin = createSupabaseClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data: users, error: listError } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000
    });
    if (listError) {
      console.error("CASINO888 phone lookup failed", { message: listError.message });
      return { error: "ค้นหาบัญชีสมาชิกไม่สำเร็จ กรุณาลองใหม่" };
    }

    const user = (users.users as Array<{ id: string; phone?: string | null; email?: string | null }>).find((item) => item.phone && normalizeThaiPhone(item.phone) === phone);
    if (!user) {
      return { error: "ไม่พบบัญชีที่ผูกกับเบอร์โทรศัพท์นี้ กรุณาติดต่อแอดมิน" };
    }

    let email = user.email;
    if (!email) {
      const internalEmail = "c8-" + phone.replace(/\\D/g, "") + "@members.casino888.invalid";
      const { data: updated, error: updateError } = await admin.auth.admin.updateUserById(user.id, {
        email: internalEmail,
        email_confirm: true
      });
      if (updateError || !updated.user.email) {
        console.error("CASINO888 internal login identity setup failed", { message: updateError?.message });
        return { error: "ตั้งค่าบัญชีเข้าสู่ระบบไม่สำเร็จ กรุณาติดต่อแอดมิน" };
      }
      email = updated.user.email;
    }

    credentials = { email, password };
  }

  const { error } = await supabase.auth.signInWithPassword(credentials);
  if (error) {
    console.error("CASINO888 login failed", { code: error.code, status: error.status, message: error.message });
    return { error: "เบอร์โทรศัพท์/อีเมล หรือรหัสผ่านไม่ถูกต้อง" };
  }

  const { data: isAdmin } = await supabase.rpc("c8_is_admin");
  if (isAdmin === true) redirect("/admin");
  redirect("/");
}
