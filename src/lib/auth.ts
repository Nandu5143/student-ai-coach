import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

type AuthUser = {
  id: string;
  email: string;
  role: string;
};

export function getCurrentUserFromRequest(): AuthUser | null {
  const cookieStore = cookies();
  const token = cookieStore.get("ai_coach_token")?.value;

  if (!token) return null;

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error("JWT_SECRET is not set");
    return null;
  }

  try {
    const decoded = jwt.verify(token, secret) as {
      sub?: string;
      email?: string;
      role?: string;
    };

    if (!decoded.sub || !decoded.email || !decoded.role) {
      return null;
    }

    return {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error) {
    console.error("Failed to verify JWT", error);
    return null;
  }
}

