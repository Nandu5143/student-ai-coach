import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/request-auth";
import { prisma } from "@/lib/prisma";
import { ensureStudentProfile } from "@/lib/student-profile";
import { generateTopicExplanation } from "@/lib/openai-content";
import { searchYoutubeVideos, topicQueryForSkill } from "@/lib/youtube-client";
import type { LearningStyle, SkillLevel } from "@prisma/client";

export const runtime = "nodejs";

/**
 * POST { topic: string } — personalized explanation (Groq / OpenAI-compatible) + top videos (YouTube API).
 */
export async function POST(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
    if (!topic) {
      return NextResponse.json({ error: "topic is required." }, { status: 400 });
    }

    await ensureStudentProfile(auth.id);
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: auth.id },
    });

    const skillLevel: SkillLevel = profile?.skillLevel ?? "BEGINNER";
    const learningStyle: LearningStyle = profile?.learningStyle ?? "READING";

    const explanation = await generateTopicExplanation({
      topic,
      skillLevel,
      learningStyle,
    });

    const query = topicQueryForSkill(topic, skillLevel);
    const videos = await searchYoutubeVideos({ query, max: 3 });

    return NextResponse.json({
      topic,
      skillLevel,
      learningStyle,
      explanation:
        explanation ??
        `Add OPENAI_API_KEY (Groq) to generate AI explanations. Meanwhile, search for: "${query}".`,
      videos,
      videoQuery: query,
    });
  } catch (error) {
    console.error("Content explain error", error);
    return NextResponse.json(
      { error: "Could not generate content." },
      { status: 500 },
    );
  }
}
