
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      {
        success: false,
        message: "ไม่พบค่า SUPABASE_URL หรือ SUPABASE_PUBLISHABLE_KEY"
      },
      { status: 500 }
    );
  }

  try {
    const supabase = createClient(url, key);

    const { data, error } = await supabase
      .from("c8_accounts")
      .select("*")
      .limit(1);

    if (error) {
      return NextResponse.json(
        {
          success: false,
          stage: "database_query",
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      connected: true,
      message: "เชื่อมต่อ Supabase และอ่านตาราง c8_accounts สำเร็จ",
      rows_found: data?.length ?? 0
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        stage: "connection",
        message: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
