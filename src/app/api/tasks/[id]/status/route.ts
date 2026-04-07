import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromToken } from "@/lib/auth";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const token = request.cookies.get("ai_coach_token")?.value;
    const authUser = getCurrentUserFromToken(token);

    if (!authUser) {
      return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
    }

    const body = await request.json();
    const { status } = body ?? {};

    if (!["PENDING", "DONE", "SKIPPED"].includes(status)) {
      return NextResponse.json(
        { error: "Invalid status." },
        { status: 400 },
      );
    }

    const updated = await prisma.studyTask.updateMany({
      where: {
        id,
        userId: authUser.id,
      },
      data: {
        status,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Task not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    console.error("Update task status error", error);
    return NextResponse.json(
      { error: "Failed to update task status." },
      { status: 500 },
    );
  }
}

