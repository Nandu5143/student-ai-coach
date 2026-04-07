import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonResponseWithSessionCookie,
  registerUserWithProfile,
} from "@/lib/auth-session";
import { DEMO_USER_EMAIL } from "@/lib/demo-seed";
import { seedDemoLearningData } from "@/lib/demo-seed-data";

export const runtime = "nodejs";

export async function POST() {
  const email = DEMO_USER_EMAIL.toLowerCase();

  let user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    try {
      await registerUserWithProfile({
        email: DEMO_USER_EMAIL,
        password: process.env.DEMO_USER_PASSWORD ?? "DemoCoach2026!",
        name: "Demo Learner",
      });
    } catch (e) {
      const code = (e as Error & { code?: string }).code;
      if (code !== "EMAIL_TAKEN") {
        console.error("Demo registration error", e);
        return NextResponse.json(
          { error: "Could not create the demo account." },
          { status: 500 },
        );
      }
    }

    user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });
  }

  if (!user) {
    return NextResponse.json(
      { error: "Demo account is unavailable. Try again later." },
      { status: 500 },
    );
  }

  await prisma.studentProfile.updateMany({
    where: { userId: user.id },
    data: {
      skillLevel: "INTERMEDIATE",
      learningStyle: "VISUAL",
      onboardingDone: true,
      learningSubjects: ["Java", "DBMS"],
    },
  });

  await seedDemoLearningData(user.id);

  try {
    return jsonResponseWithSessionCookie(user);
  } catch {
    return NextResponse.json(
      { error: "Server configuration error (JWT_SECRET)." },
      { status: 500 },
    );
  }
}
