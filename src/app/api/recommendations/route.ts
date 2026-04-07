import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/request-auth";
import { ensureStudentProfile } from "@/lib/student-profile";
import {
  buildRecommendationsForUser,
  getLatestRecommendationPayload,
} from "@/lib/recommendations-data";

export const runtime = "nodejs";

/**
 * GET ?refresh=1 — rebuild and persist recommendations (OpenAI + YouTube when keys exist).
 * Default — return latest cached snapshot if any, else build once.
 */
export async function GET(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await ensureStudentProfile(auth.id);

  const refresh = request.nextUrl.searchParams.get("refresh") === "1";

  try {
    if (!refresh) {
      const cached = await getLatestRecommendationPayload(auth.id);
      if (cached) {
        console.info("[StudentAICoach:api] GET /api/recommendations cache hit", { userId: auth.id });
        return NextResponse.json({ ...cached, cached: true });
      }
    }

    console.info("[StudentAICoach:api] GET /api/recommendations rebuild", {
      userId: auth.id,
      refresh,
    });
    const payload = await buildRecommendationsForUser(auth.id);
    return NextResponse.json({ ...payload, cached: false });
  } catch (error) {
    console.error("[StudentAICoach:api] Recommendations error", error);
    return NextResponse.json(
      { error: "Could not load recommendations." },
      { status: 500 },
    );
  }
}
