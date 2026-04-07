import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromToken } from "@/lib/auth";

export const runtime = "nodejs";

function getStartOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get("ai_coach_token")?.value;
  const authUser = getCurrentUserFromToken(token);

  if (!authUser) {
    return NextResponse.json({ reflection: null }, { status: 200 });
  }

  const today = new Date();
  const startOfToday = getStartOfDay(today);
  const tomorrow = new Date(startOfToday);
  tomorrow.setDate(startOfToday.getDate() + 1);

  const reflection = await prisma.reflection.findFirst({
    where: {
      userId: authUser.id,
      date: {
        gte: startOfToday,
        lt: tomorrow,
      },
    },
  });

  return NextResponse.json({ reflection }, { status: 200 });
}

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("ai_coach_token")?.value;
    const authUser = getCurrentUserFromToken(token);

    if (!authUser) {
      return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
    }

    const body = await request.json();
    const { workload, mood, notes } = body ?? {};

    if (!["TOO_EASY", "JUST_RIGHT", "TOO_HARD"].includes(workload)) {
      return NextResponse.json(
        { error: "Invalid workload value." },
        { status: 400 },
      );
    }

    const moodNumber = Number(mood);
    if (!Number.isFinite(moodNumber) || moodNumber < 1 || moodNumber > 5) {
      return NextResponse.json(
        { error: "Mood must be between 1 and 5." },
        { status: 400 },
      );
    }

    const today = new Date();
    const startOfToday = getStartOfDay(today);

    const reflection = await prisma.reflection.upsert({
      where: {
        userId_date: {
          userId: authUser.id,
          date: startOfToday,
        },
      },
      update: {
        workload,
        mood: moodNumber,
        notes: notes || null,
      },
      create: {
        userId: authUser.id,
        date: startOfToday,
        workload,
        mood: moodNumber,
        notes: notes || null,
      },
    });

    return NextResponse.json({ reflection }, { status: 200 });
  } catch (error) {
    console.error("Reflection POST error", error);
    const message =
      error instanceof Error ? error.message : "Unknown server error";
    return NextResponse.json(
      { error: "Failed to save reflection.", detail: message },
      { status: 500 },
    );
  }
}

