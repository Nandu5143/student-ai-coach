import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateStudyPlan, type StudyPlanPayload } from "@/lib/openai-content";
import {
  focusSubjectsFromProfile,
  learningSubjectsFromProfile,
} from "@/lib/learning-subjects";
import { getTopWeakAreasByFrequency } from "@/lib/progress-analytics";

const LOG = "[StudentAICoach:study-plan]";

function parseStruggleAreas(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === "string");
  if (typeof raw === "object") {
    const items = (raw as { items?: unknown }).items;
    if (Array.isArray(items)) return items.filter((x): x is string => typeof x === "string");
  }
  return [];
}

/**
 * Generate a fresh AI study plan and persist it on Recommendation (non-blocking for callers if errors).
 */
export async function refreshStudyPlanRecommendation(userId: string): Promise<StudyPlanPayload | null> {
  try {
    const profile = await prisma.studentProfile.findUnique({ where: { userId } });
    if (!profile) {
      console.warn(`${LOG} refresh skipped (no profile)`, { userId });
      return null;
    }

    const weak = await getTopWeakAreasByFrequency(userId, 8);
    const subjectsLearn = learningSubjectsFromProfile(profile.learningSubjects);
    const subjectsFocus = focusSubjectsFromProfile(profile.focusSubjects);
    const subjects = subjectsLearn.length ? subjectsLearn : subjectsFocus;

    const plan = await generateStudyPlan({
      skillLevel: profile.skillLevel,
      learningStyle: profile.learningStyle,
      subjects: subjects.length ? subjects : ["Java", "CS fundamentals"],
      weakAreas: weak.map((w) => w.topic),
      goal: profile.goal,
      studyHours: profile.studyHours,
      consistencyLevel: profile.consistencyLevel,
      struggleAreas: parseStruggleAreas(profile.struggleAreas),
    });

    if (!plan) {
      console.warn(`${LOG} refresh produced no plan (missing key or invalid JSON)`);
      return null;
    }

    await prisma.recommendation.create({
      data: {
        userId,
        // Important: keep study plan separate from recommendation snapshots.
        source: "study_plan",
        reason: plan.summary,
        payload: plan as unknown as Prisma.InputJsonValue,
      },
    });

    console.info(`${LOG} study plan stored`, { userId, days: plan.days.length });
    return plan;
  } catch (e) {
    console.error(`${LOG} refreshStudyPlanRecommendation failed`, e);
    return null;
  }
}

export function parseStudyPlanPayload(payload: unknown): StudyPlanPayload | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as StudyPlanPayload;
  if (typeof p.summary !== "string" || !Array.isArray(p.days)) return null;
  return p;
}
