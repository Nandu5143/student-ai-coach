import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/request-auth";
import {
  getScoreSeries,
  getTopicActivity,
  getRecentQuizzes,
} from "@/lib/progress-analytics";

export const runtime = "nodejs";

/** Aggregated analytics for charts + recent quiz list. */
export async function GET(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const [scoreSeries, topicActivity, recentQuizzes] = await Promise.all([
      getScoreSeries(auth.id),
      getTopicActivity(auth.id),
      getRecentQuizzes(auth.id),
    ]);

    return NextResponse.json({
      scoreSeries,
      topicActivity,
      recentQuizzes: recentQuizzes.map((r) => ({
        id: r.id,
        scorePercent: r.scorePercent,
        createdAt: r.createdAt,
        quizTitle: r.quiz.title,
        topic: r.quiz.topic,
        weakTopics: r.weakTopics,
      })),
    });
  } catch (error) {
    console.error("Progress error", error);
    return NextResponse.json(
      { error: "Could not load progress." },
      { status: 500 },
    );
  }
}
