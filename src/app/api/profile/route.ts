import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/request-auth";
import { prisma } from "@/lib/prisma";
import { ensureStudentProfile, updateProfileFields } from "@/lib/student-profile";
import { scoreLearningStyleMcq } from "@/lib/learning-style-mcq";
import type { Prisma } from "@prisma/client";
import { refreshStudyPlanRecommendation } from "@/lib/study-plan";

export const runtime = "nodejs";

/** Return the signed-in user + adaptive profile for dashboards. */
export async function GET(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  await ensureStudentProfile(auth.id);

  const [user, profile] = await Promise.all([
    prisma.user.findUnique({
      where: { id: auth.id },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    }),
    prisma.studentProfile.findUnique({ where: { userId: auth.id } }),
  ]);

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  return NextResponse.json({ user, profile });
}

/**
 * Upsert profile fields: education level, name, onboarding MCQ answers for learning style.
 * Body: { educationLevel?, name?, learningStyleAnswers?: Record<string, number>, onboardingDone?: boolean }
 */
export async function POST(request: NextRequest) {
  const auth = getAuthUserFromRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      educationLevel,
      name,
      learningStyleAnswers,
      onboardingDone,
      focusSubjects,
      learningSubjects,
    } = body ?? {};

    if (typeof name === "string" && name.trim()) {
      await prisma.user.update({
        where: { id: auth.id },
        data: { name: name.trim() },
      });
    }

    const data: Prisma.StudentProfileUpdateInput = {};

    if (typeof educationLevel === "string" && educationLevel.trim()) {
      data.educationLevel = educationLevel.trim();
    }

    if (typeof onboardingDone === "boolean") {
      data.onboardingDone = onboardingDone;
    }

    if (
      focusSubjects &&
      Array.isArray(focusSubjects) &&
      focusSubjects.every((s: unknown) => typeof s === "string")
    ) {
      data.focusSubjects = { subjects: focusSubjects as string[] };
    }

    if (
      learningSubjects &&
      Array.isArray(learningSubjects) &&
      learningSubjects.every((s: unknown) => typeof s === "string")
    ) {
      data.learningSubjects = learningSubjects as unknown as Prisma.InputJsonValue;
    }

    if (
      learningStyleAnswers &&
      typeof learningStyleAnswers === "object" &&
      learningStyleAnswers !== null
    ) {
      const { scores, dominant } = scoreLearningStyleMcq(
        learningStyleAnswers as Record<string, number>,
      );
      data.learningStyle = dominant;
      data.styleScores = scores as unknown as Prisma.InputJsonValue;
    }

    let profile;
    if (Object.keys(data).length > 0) {
      profile = await updateProfileFields(auth.id, data);
    } else {
      await ensureStudentProfile(auth.id);
      profile = await prisma.studentProfile.findUnique({
        where: { userId: auth.id },
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: auth.id },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    if (onboardingDone === true) {
      void refreshStudyPlanRecommendation(auth.id).catch(() => {});
    }

    return NextResponse.json({ user, profile });
  } catch (error) {
    console.error("Profile POST error", error);
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 500 },
    );
  }
}
