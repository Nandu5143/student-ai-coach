import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromRequest } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const authUser = getCurrentUserFromRequest();

    if (!authUser) {
      return NextResponse.json(
        { error: "Not authenticated." },
        { status: 401 },
      );
    }

    const body = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid questionnaire payload." },
        { status: 400 },
      );
    }

    const questionnaire = await prisma.questionnaire.create({
      data: {
        userId: authUser.id,
        responses: body,
      },
      select: {
        id: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      { questionnaireId: questionnaire.id },
      { status: 201 },
    );
  } catch (error) {
    console.error("Questionnaire submit error", error);
    return NextResponse.json(
      { error: "Something went wrong while saving your answers." },
      { status: 500 },
    );
  }
}

