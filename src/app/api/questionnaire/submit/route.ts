import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromToken } from "@/lib/auth";
import {
  buildExplanations,
  buildInitialPlan,
  computeLevelAndStyle,
  computeLearningStyleFromStructuredAnswers,
  computeSkillLevelFromConfidenceMap,
} from "@/lib/assessment";
import {
  normalizeFocusSubjects,
} from "@/lib/profile-sync";
import type { Prisma } from "@prisma/client";
import { refreshStudyPlanRecommendation } from "@/lib/study-plan";
import { buildRecommendationsForUser } from "@/lib/recommendations-data";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get("ai_coach_token")?.value;
    const authUser = getCurrentUserFromToken(token);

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

    // Minimal validation for the new structured questionnaire (legacy UI still accepted).
    const hasNewShape =
      typeof (body as { goal?: unknown }).goal === "string" ||
      Array.isArray((body as { learningSubjects?: unknown }).learningSubjects) ||
      typeof (body as { confidenceMap?: unknown }).confidenceMap === "object";

    if (hasNewShape) {
      const goal = (body as { goal?: unknown }).goal;
      const subjects = (body as { learningSubjects?: unknown }).learningSubjects;
      const confidenceMap = (body as { confidenceMap?: unknown }).confidenceMap;
      const studyHours = (body as { studyHours?: unknown }).studyHours;
      const revisionFrequency = (body as { revisionFrequency?: unknown }).revisionFrequency;
      const struggleAreas = (body as { struggleAreas?: unknown }).struggleAreas;
      const learningPreference = (body as { learningPreference?: unknown }).learningPreference;
      const careerGoal = (body as { careerGoal?: unknown }).careerGoal;
      const consistencyLevel = (body as { consistencyLevel?: unknown }).consistencyLevel;

      if (typeof goal !== "string" || !goal.trim()) {
        return NextResponse.json({ error: "Goal is required." }, { status: 400 });
      }
      if (!Array.isArray(subjects) || subjects.length === 0) {
        return NextResponse.json(
          { error: "Select at least one subject." },
          { status: 400 },
        );
      }
      if (
        typeof confidenceMap !== "object" ||
        confidenceMap === null ||
        Array.isArray(confidenceMap)
      ) {
        return NextResponse.json(
          { error: "Confidence map is required." },
          { status: 400 },
        );
      }
      if (typeof studyHours !== "string" || !studyHours) {
        return NextResponse.json({ error: "Study hours is required." }, { status: 400 });
      }
      if (typeof revisionFrequency !== "string" || !revisionFrequency) {
        return NextResponse.json(
          { error: "Revision frequency is required." },
          { status: 400 },
        );
      }
      if (!Array.isArray(struggleAreas)) {
        return NextResponse.json(
          { error: "Struggle areas is required." },
          { status: 400 },
        );
      }
      if (typeof learningPreference !== "string" || !learningPreference) {
        return NextResponse.json(
          { error: "Learning preference is required." },
          { status: 400 },
        );
      }
      if (typeof careerGoal !== "string" || !careerGoal) {
        return NextResponse.json(
          { error: "Career goal is required." },
          { status: 400 },
        );
      }
      if (typeof consistencyLevel !== "string" || !consistencyLevel) {
        return NextResponse.json(
          { error: "Consistency level is required." },
          { status: 400 },
        );
      }
    }

    const questionnaire = await prisma.questionnaire.create({
      data: {
        userId: authUser.id,
        responses: body,
      },
    });

    const { level, learningStyle, subjectsFocus } =
      computeLevelAndStyle(body);

    const latestReflection = await prisma.reflection.findFirst({
      where: { userId: authUser.id },
      orderBy: { date: "desc" },
    });

    let daysOverride: number | undefined;
    if (latestReflection) {
      const base =
        level === "LOW" ? 5 : level === "MEDIUM" ? 4 : 3;
      let delta = 0;
      if (latestReflection.workload === "TOO_HARD") {
        delta = latestReflection.mood <= 2 ? -2 : -1;
      } else if (latestReflection.workload === "TOO_EASY") {
        delta = latestReflection.mood >= 4 ? 1 : 0;
      }
      const adjusted = Math.min(6, Math.max(2, base + delta));
      daysOverride = adjusted;
    }

    const { plan, tasks } = buildInitialPlan(body, level, {
      daysOverride,
    });

    await prisma.studyTask.deleteMany({
      where: {
        userId: authUser.id,
        status: "PENDING",
      },
    });

    const explanations = buildExplanations(body, level, learningStyle);

    const assessment = await prisma.aiAssessment.create({
      data: {
        userId: authUser.id,
        level,
        learningStyle,
        subjectsFocus,
        plan,
        levelExplanation: explanations.levelExplanation,
        learningStyleExplanation: explanations.learningStyleExplanation,
        subjectsExplanation: explanations.subjectsExplanation,
      },
    });

    // Update StudentProfile with structured questionnaire fields (and remain compatible with legacy payloads).
    const learningSubjects = Array.isArray((body as { learningSubjects?: unknown }).learningSubjects)
      ? (((body as { learningSubjects?: unknown }).learningSubjects) as unknown[]).filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0,
        )
      : Array.isArray((body as { subjectsToFocus?: unknown }).subjectsToFocus)
        ? (((body as { subjectsToFocus?: unknown }).subjectsToFocus) as unknown[]).filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0,
          )
        : [];

    const confidenceMapRaw = (body as { confidenceMap?: unknown }).confidenceMap;
    const confidenceMap =
      confidenceMapRaw && typeof confidenceMapRaw === "object" && !Array.isArray(confidenceMapRaw)
        ? (confidenceMapRaw as Record<string, number>)
        : null;

    const { skillLevel } = computeSkillLevelFromConfidenceMap(confidenceMap);

    const { learningStyle: computedStyle, styleScores } = computeLearningStyleFromStructuredAnswers(
      {
        q1: (body as { learningStyleQ1?: unknown }).learningStyleQ1 as
          | "VISUAL"
          | "READING"
          | "PRACTICAL"
          | "HYBRID"
          | undefined,
        q2: (body as { learningStyleQ2?: unknown }).learningStyleQ2 as
          | "DIAGRAMS"
          | "WRITING_NOTES"
          | "SOLVING_PROBLEMS"
          | "TEACHING_OTHERS"
          | undefined,
      },
    );

    const focus = normalizeFocusSubjects(learningSubjects);

    await prisma.studentProfile.upsert({
      where: { userId: authUser.id },
      create: {
        userId: authUser.id,
        learningStyle: computedStyle,
        styleScores: styleScores as unknown as Prisma.InputJsonValue,
        skillLevel,
        focusSubjects: focus,
        learningSubjects: learningSubjects as unknown as Prisma.InputJsonValue,
        goal:
          typeof (body as { goal?: unknown }).goal === "string"
            ? (body as { goal?: string }).goal
            : typeof (body as { goals?: unknown }).goals === "string"
              ? (body as { goals?: string }).goals
              : undefined,
        confidenceMap: confidenceMap as unknown as Prisma.InputJsonValue,
        studyHours:
          typeof (body as { studyHours?: unknown }).studyHours === "string"
            ? (body as { studyHours?: string }).studyHours
            : undefined,
        revisionFrequency:
          typeof (body as { revisionFrequency?: unknown }).revisionFrequency === "string"
            ? (body as { revisionFrequency?: string }).revisionFrequency
            : undefined,
        struggleAreas:
          Array.isArray((body as { struggleAreas?: unknown }).struggleAreas)
            ? ({
                items: ((body as { struggleAreas?: unknown }).struggleAreas as unknown[]).filter(
                  (x): x is string => typeof x === "string",
                ),
              } as unknown as Prisma.InputJsonValue)
            : undefined,
        learningPreference:
          typeof (body as { learningPreference?: unknown }).learningPreference === "string"
            ? (body as { learningPreference?: string }).learningPreference
            : undefined,
        careerGoal:
          typeof (body as { careerGoal?: unknown }).careerGoal === "string"
            ? (body as { careerGoal?: string }).careerGoal
            : undefined,
        consistencyLevel:
          typeof (body as { consistencyLevel?: unknown }).consistencyLevel === "string"
            ? (body as { consistencyLevel?: string }).consistencyLevel
            : undefined,
      },
      update: {
        learningStyle: computedStyle,
        styleScores: styleScores as unknown as Prisma.InputJsonValue,
        skillLevel,
        focusSubjects: focus,
        learningSubjects: learningSubjects as unknown as Prisma.InputJsonValue,
        goal:
          typeof (body as { goal?: unknown }).goal === "string"
            ? (body as { goal?: string }).goal
            : typeof (body as { goals?: unknown }).goals === "string"
              ? (body as { goals?: string }).goals
              : undefined,
        confidenceMap: confidenceMap as unknown as Prisma.InputJsonValue,
        studyHours:
          typeof (body as { studyHours?: unknown }).studyHours === "string"
            ? (body as { studyHours?: string }).studyHours
            : undefined,
        revisionFrequency:
          typeof (body as { revisionFrequency?: unknown }).revisionFrequency === "string"
            ? (body as { revisionFrequency?: string }).revisionFrequency
            : undefined,
        struggleAreas:
          Array.isArray((body as { struggleAreas?: unknown }).struggleAreas)
            ? ({
                items: ((body as { struggleAreas?: unknown }).struggleAreas as unknown[]).filter(
                  (x): x is string => typeof x === "string",
                ),
              } as unknown as Prisma.InputJsonValue)
            : undefined,
        learningPreference:
          typeof (body as { learningPreference?: unknown }).learningPreference === "string"
            ? (body as { learningPreference?: string }).learningPreference
            : undefined,
        careerGoal:
          typeof (body as { careerGoal?: unknown }).careerGoal === "string"
            ? (body as { careerGoal?: string }).careerGoal
            : undefined,
        consistencyLevel:
          typeof (body as { consistencyLevel?: unknown }).consistencyLevel === "string"
            ? (body as { consistencyLevel?: string }).consistencyLevel
            : undefined,
      },
    });

    if (tasks.length > 0) {
      await prisma.studyTask.createMany({
        data: tasks.map((t) => ({
          userId: authUser.id,
          subject: t.subject,
          topic: t.topic,
          date: t.date,
          type: t.type,
        })),
      });
    }

    // Trigger generation hooks (non-blocking): study plan + recommendations snapshot.
    void refreshStudyPlanRecommendation(authUser.id).catch(() => {});
    void buildRecommendationsForUser(authUser.id).catch(() => {});

    return NextResponse.json(
      {
        questionnaireId: questionnaire.id,
        assessmentId: assessment.id,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Questionnaire submit error", error);
    const message =
      error instanceof Error ? error.message : "Unknown server error";
    return NextResponse.json(
      {
        error: "Something went wrong while saving your answers.",
        detail: message,
      },
      { status: 500 },
    );
  }
}

