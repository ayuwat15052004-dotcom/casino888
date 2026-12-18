
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function GET() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json(
      { success: false, message: "Missing Supabase environment variables" },
      { status: 500 }
    );
  }

  try {
    const supabase = createClient(url, key);

    const { error } = await supabase.auth.getSession();

    if (error) {
      return NextResponse.json(
        {
          success: false,
          stage: "connection",
          message: error.message
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Supabase API connection successful"
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        stage: "connection",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}
