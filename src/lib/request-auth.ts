import type { NextRequest } from "next/server";
import { getCurrentUserFromToken } from "@/lib/auth";

/** Resolve the signed-in user from the HTTP-only JWT cookie on API requests. */
export function getAuthUserFromRequest(request: NextRequest) {
  const token = request.cookies.get("ai_coach_token")?.value;
  return getCurrentUserFromToken(token);
}
