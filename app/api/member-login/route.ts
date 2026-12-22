import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function normalizeThaiPhone(value: string) {
  const compact = value.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(compact)) return "+66" + compact.slice(1);
  if (/^66[0-9]{9}$/.test(compact)) return "+" + compact;
  if (/^\+66[0-9]{9}$/.test(compact)) return compact;
  return null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizeThaiPhone(String(body.phone || ""));
    const password = String(body.password || "");
    if (!phone || !password) {
      return NextResponse.json({ error: "กรุณากรอกเบอร์โทรศัพท์และรหัสผ่านให้ถูกต้อง" }, { status: 400 });
    }

    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "ระบบยังตั้งค่า Supabase ไม่ครบ กรุณาติดต่อแอดมิน" }, { status: 503 });
    }

    const admin = createSupabaseClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: usersData, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) {
      return NextResponse.json({ error: "ค้นหาบัญชีสมาชิกไม่สำเร็จ" }, { status: 500 });
    }

    const users = usersData.users as Array<{ id: string; phone?: string | null; email?: string | null }>;
    const user = users.find((item) => item.phone && normalizeThaiPhone(item.phone) === phone);
    if (!user) {
      return NextResponse.json({ error: "ไม่พบบัญชีที่ผูกกับเบอร์นี้ในระบบสมาชิก กรุณาแจ้งแอดมินตรวจสอบการผูกเบอร์" }, { status: 401 });
    }

    let email = user.email;
    if (!email) {
      email = "member-" + phone.replace(/\D/g, "") + "@members.casino888.invalid";
      const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
        email,
        email_confirm: true,
      });
      if (updateError) {
        return NextResponse.json({ error: "เตรียมบัญชีเข้าสู่ระบบไม่สำเร็จ กรุณาติดต่อแอดมิน" }, { status: 500 });
      }
    }

    const cookieStore = await cookies();
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(values) {
          values.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        },
      },
    });

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      return NextResponse.json({ error: "เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง" }, { status: 401 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ กรุณาลองใหม่" }, { status: 500 });
  }
}
