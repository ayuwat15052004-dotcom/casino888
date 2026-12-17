import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { success: false, message: "ไม่พบค่าการเชื่อมต่อ Supabase" },
      { status: 500 }
    );
  }

  try {
    const supabase = createClient(url, key);

    const { error } = await supabase
      .from("c8_accounts")
      .select("*")
      .limit(1);

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: "เชื่อมต่อ Supabase สำเร็จ",
      connected: true
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาด"
      },
      { status: 500 }
    );
  }
}
