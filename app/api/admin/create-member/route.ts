import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";

async function getAdminClient() {
  const sessionClient = await createClient();
  const { data: userData, error: userError } = await sessionClient.auth.getUser();
  if (userError || !userData.user) {
    return { error: NextResponse.json({ error: "กรุณาเข้าสู่ระบบแอดมินก่อน" }, { status: 401 }) };
  }
  const { data: isAdmin, error: adminError } = await sessionClient.rpc("c8_is_admin");
  if (adminError || isAdmin !== true) {
    return { error: NextResponse.json({ error: "บัญชีนี้ไม่มีสิทธิ์จัดการสมาชิก" }, { status: 403 }) };
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !supabaseUrl) {
    return { error: NextResponse.json({ error: "ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY ใน Vercel Environment Variables" }, { status: 503 }) };
  }
  return { client: createSupabaseClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } }) };
}

function normalizeThaiPhone(value: string) {
  const digits = value.replace(/[\s()-]/g, "");
  if (/^0[0-9]{9}$/.test(digits)) return "+66" + digits.slice(1);
  if (/^66[0-9]{9}$/.test(digits)) return "+" + digits;
  return digits.startsWith("+") ? digits : "+" + digits;
}

export async function GET() {
  try {
    const auth = await getAdminClient();
    if (auth.error) return auth.error;
    const { data, error } = await auth.client!.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) return NextResponse.json({ error: "โหลดข้อมูลสมาชิกไม่สำเร็จ: " + error.message }, { status: 400 });
    return NextResponse.json({
      users: data.users.map((user) => ({
        id: user.id,
        phone: user.phone || null,
        display_name: user.user_metadata?.display_name || user.user_metadata?.name || null
      }))
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "เกิดข้อผิดพลาดภายในระบบ" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await getAdminClient();
    if (auth.error) return auth.error;
    const body = await request.json();
    const userId = String(body.userId || "");
    const password = String(body.password || "");
    const phoneInput = String(body.phone || "").trim();
    if (!/^[0-9a-f-]{36}$/i.test(userId)) return NextResponse.json({ error: "รหัสสมาชิกไม่ถูกต้อง" }, { status: 400 });
    if (!phoneInput && !password) return NextResponse.json({ error: "กรุณาระบุเบอร์โทรศัพท์หรือรหัสผ่านใหม่" }, { status: 400 });
    if (password && (password.length < 6 || password.length > 72)) return NextResponse.json({ error: "รหัสผ่านต้องมี 6–72 ตัวอักษร" }, { status: 400 });
    const updates: { phone?: string; phone_confirm?: boolean; password?: string } = {};
    if (phoneInput) {
      const phone = normalizeThaiPhone(phoneInput);
      if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) return NextResponse.json({ error: "กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง" }, { status: 400 });
      updates.phone = phone;
      updates.phone_confirm = true;
    }
    if (password) updates.password = password;
    const { data, error } = await auth.client!.auth.admin.updateUserById(userId, updates);
    if (error) return NextResponse.json({ error: "บันทึกข้อมูลสมาชิกไม่สำเร็จ: " + error.message }, { status: 400 });
    return NextResponse.json({ success: true, user: { id: data.user.id, phone: data.user.phone || null } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "เกิดข้อผิดพลาดภายในระบบ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAdminClient();
    if (auth.error) return auth.error;
    const body = await request.json();
    const displayName = String(body.displayName || "").trim();
    const phoneInput = String(body.phone || "").trim();
    const password = String(body.password || "");
    const phone = normalizeThaiPhone(phoneInput);
    if (!displayName || displayName.length > 40) return NextResponse.json({ error: "กรุณากรอกชื่อสมาชิกไม่เกิน 40 ตัวอักษร" }, { status: 400 });
    if (!/^\+[1-9][0-9]{7,14}$/.test(phone)) return NextResponse.json({ error: "กรุณากรอกเบอร์โทรศัพท์ให้ถูกต้อง" }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร" }, { status: 400 });
    const { data, error } = await auth.client!.auth.admin.createUser({
      phone, password, phone_confirm: true, user_metadata: { display_name: displayName }
    });
    if (error) return NextResponse.json({ error: "สร้างสมาชิกไม่สำเร็จ: " + error.message }, { status: 400 });
    return NextResponse.json({ success: true, user: { id: data.user.id, phone: data.user.phone, display_name: displayName }, message: "สร้างบัญชีสมาชิกแล้ว" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "เกิดข้อผิดพลาดภายในระบบ" }, { status: 500 });
  }
}
