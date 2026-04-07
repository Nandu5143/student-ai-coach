import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/request-auth";
import { ensureStudentProfile } from "@/lib/student-profile";
import { prisma } from "@/lib/prisma";
import {
  createQuizForUser,
  finalizeQuizAttempt,
  gradeQuiz,
} from "@/lib/quiz-service";

export const runtime = "nodejs";

/**
 * GET ?topic=Math — create a fresh adaptive quiz for the learner (questions only, no answers).
 * POST — submit answers: { quizId, answers: { [questionId]: optionIndex } }
 */
export async function GET(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const topic = request.nextUrl.searchParams.get("topic")?.trim();
  if (!topic) {
    return NextResponse.json(
      { error: "Query parameter `topic` is required." },
      { status: 400 },
    );
  }

  const subjectParam = request.nextUrl.searchParams.get("subject")?.trim() || null;

  await ensureStudentProfile(auth.id);
  const profile = await prisma.studentProfile.findUnique({
    where: { userId: auth.id },
  });
  const skillTarget = profile?.skillLevel ?? "BEGINNER";

  try {
    const quiz = await createQuizForUser({
      userId: auth.id,
      topic,
      subject: subjectParam,
      skillTarget,
    });
    return NextResponse.json(quiz);
  } catch (e) {
    if (e instanceof Error && e.message === "NO_QUESTIONS") {
      return NextResponse.json(
        { error: "No questions available for this topic yet." },
        { status: 404 },
      );
    }
    console.error("Quiz GET error", e);
    return NextResponse.json(
      { error: "Could not create quiz." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { quizId, answers } = body ?? {};

    if (!quizId || typeof answers !== "object" || answers === null) {
      return NextResponse.json(
        { error: "quizId and answers object are required." },
        { status: 400 },
      );
    }

    const quiz = await prisma.quiz.findFirst({
      where: { id: quizId, userId: auth.id },
    });
    if (!quiz) {
      return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
    }

    const graded = await gradeQuiz({
      quizId,
      userId: auth.id,
      answers: answers as Record<string, number>,
    });

    const finalized = await finalizeQuizAttempt({
      userId: auth.id,
      quizId,
      graded,
      topic: quiz.topic,
      subject: quiz.subject,
    });

    return NextResponse.json({
      scorePercent: graded.scorePercent,
      correctCount: graded.correctCount,
      totalCount: graded.totalCount,
      weakTopics: graded.weakTopics,
      newSkillLevel: finalized.newSkillLevel,
      aiFeedback: finalized.aiFeedback,
      resultId: finalized.resultId,
    });
  } catch (e) {
    console.error("Quiz POST error", e);
    return NextResponse.json(
      { error: "Could not grade quiz." },
      { status: 500 },
    );
  }
}
