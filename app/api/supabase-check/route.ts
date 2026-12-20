import { NextResponse } from "next/server";

export async function GET() {
  const url = (
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  )?.trim().replace(/\\/+$/, "");
  const key = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )?.trim();

  if (!url || !key) {
    return NextResponse.json({
      success: false,
      stage: "configuration",
      message: "ไม่พบ Supabase URL หรือ Publishable Key ใน Environment นี้"
    }, { status: 500 });
  }

  if (key.startsWith("sk_live_")) {
    return NextResponse.json({
      success: false,
      stage: "configuration",
      message: "พบ Stripe Secret Key แทน Supabase Publishable Key"
    }, { status: 400 });
  }

  if (!key.startsWith("sb_publishable_") && !key.startsWith("eyJ")) {
    return NextResponse.json({
      success: false,
      stage: "configuration",
      message: "รูปแบบ Supabase API Key ไม่ถูกต้อง"
    }, { status: 400 });
  }

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      method: "GET",
      headers: { apikey: key },
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json({
        success: false,
        stage: "api_connection",
        status: response.status,
        message: "Supabase API connection failed"
      }, { status: response.status });
    }

    return NextResponse.json({
      success: true,
      stage: "api_connection",
      status: response.status,
      message: "Supabase API connection successful"
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      stage: "connection",
      message: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}
