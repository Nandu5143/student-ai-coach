import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const JWT_EXPIRES_IN_DAYS = 7;

export type PublicUser = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
};

function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }
  return secret;
}

/** Create a new student account and empty adaptive-learning profile. */
export async function registerUserWithProfile(input: {
  email: string;
  password: string;
  name?: string | null;
}): Promise<PublicUser> {
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error("EMAIL_TAKEN");
    (err as Error & { code?: string }).code = "EMAIL_TAKEN";
    throw err;
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      name: input.name?.trim() || null,
      studentProfile: { create: {} },
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  return user;
}

export type SessionUserFields = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
};

/** Attach HTTP-only session cookie and return JSON `{ user }` (used by login and demo start). */
export function jsonResponseWithSessionCookie(user: SessionUserFields): NextResponse {
  const secret = requireJwtSecret();
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn: `${JWT_EXPIRES_IN_DAYS}d` },
  );

  const response = NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      },
    },
    { status: 200 },
  );

  const maxAge = JWT_EXPIRES_IN_DAYS * 24 * 60 * 60;
  response.cookies.set("ai_coach_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });

  return response;
}

/** Verify password and attach HTTP-only session cookie to the JSON response. */
export async function loginUserWithCookieResponse(
  email: string,
  password: string,
): Promise<NextResponse> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 },
    );
  }

  const passwordOk = await bcrypt.compare(password, user.password);
  if (!passwordOk) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 },
    );
  }

  try {
    return jsonResponseWithSessionCookie({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
    });
  } catch {
    console.error("JWT_SECRET is not set");
    return NextResponse.json(
      { error: "Server configuration error. Please try again later." },
      { status: 500 },
    );
  }
}
