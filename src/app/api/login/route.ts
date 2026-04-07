import { NextRequest, NextResponse } from "next/server";
import { loginUserWithCookieResponse } from "@/lib/auth-session";

export const runtime = "nodejs";

/** Public login alias — sets the same HTTP-only JWT cookie as POST /api/auth/login. */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body ?? {};

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }

    return loginUserWithCookieResponse(email, password);
  } catch (error) {
    console.error("Login error", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
