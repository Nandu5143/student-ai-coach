import { NextRequest, NextResponse } from "next/server";
import { registerUserWithProfile } from "@/lib/auth-session";

export const runtime = "nodejs";

/** Public signup alias — same behavior as POST /api/auth/register (creates StudentProfile). */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, name } = body ?? {};

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }

    const user = await registerUserWithProfile({
      email,
      password,
      name: name ?? null,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_TAKEN") {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 400 },
      );
    }
    console.error("Signup error", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
