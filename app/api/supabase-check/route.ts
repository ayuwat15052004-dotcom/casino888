
import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { success: false, message: "Missing Supabase configuration" },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${url}/rest/v1/`, {
      method: "GET",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`
      },
      cache: "no-store"
    });

    return NextResponse.json({
      success: response.ok,
      stage: "api_connection",
      status: response.status,
      message: response.ok
        ? "Supabase API connection successful"
        : "Supabase API connection failed"
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      stage: "connection",
      message: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 });
  }
}
