import { prisma } from "@/lib/prisma";
import type { LearningStyle, Prisma, SkillLevel } from "@prisma/client";
import { getYouTubeVideos } from "@/lib/youtube-client";
import { generateRecommendationNarrative } from "@/lib/openai-content";
import {
  focusSubjectsFromProfile,
  learningSubjectsFromProfile,
  TOPICS_BY_SUBJECT,
} from "@/lib/learning-subjects";

const LOG = "[StudentAICoach:recommendations]";

function parseStruggleAreas(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === "string");
  if (typeof raw === "object") {
    const items = (raw as { items?: unknown }).items;
    if (Array.isArray(items)) return items.filter((x): x is string => typeof x === "string");
  }
  return [];
}

function normalizeSubjectList(list: string[]): string[] {
  return [...new Set(list.map((s) => s.trim()).filter(Boolean))];
}

function parentSubjectForTopic(title: string, selectedSubjects: string[]): string | null {
  for (const sub of selectedSubjects) {
    if (title === sub) return sub;
    const topics = TOPICS_BY_SUBJECT[sub];
    if (topics?.includes(title)) return sub;
  }
  return null;
}

function tierLabel(skill: SkillLevel): string {
  if (skill === "BEGINNER") return "beginner";
  if (skill === "ADVANCED") return "advanced";
  return "intermediate";
}

function nextTopicsFromWeak(
  weak: string[],
  expandedFocus: string[],
  skill: SkillLevel,
  selectedSubjects: string[],
): { title: string; difficulty: SkillLevel; rationale: string; reason: string }[] {
  const seed = weak.length ? weak : expandedFocus.length ? expandedFocus : ["Foundations", "Mixed practice"];
  const difficulty: SkillLevel = skill;
  const tier = tierLabel(skill);

  return seed.slice(0, 5).map((title) => {
    const fromWeak = weak.includes(title);
    const fromFocus = expandedFocus.includes(title) || Boolean(parentSubjectForTopic(title, selectedSubjects));
    const subjectLabel = parentSubjectForTopic(title, selectedSubjects) ?? selectedSubjects[0] ?? "your tracks";

    const baseReason = fromWeak
      ? `Because quiz results flagged “${title}” in your weak areas and you are ${tier}, we recommend revisiting it with guided practice.`
      : fromFocus
        ? `Because you selected ${subjectLabel} and are ${tier}, we recommend “${title}” as a focused next step.`
        : `Because you are ${tier}, “${title}” is a high-leverage topic to strengthen your core skills.`;

    return {
      title,
      difficulty,
      rationale: fromWeak ? "Revisit after weak-area signals." : "Aligned with your selected subjects.",
      reason: baseReason,
    };
  });
}

export type RecommendationPayload = {
  generatedAt: string;
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  nextTopics: {
    title: string;
    difficulty: SkillLevel;
    rationale: string;
    reason: string;
    relatedVideo?: { title: string; url: string; thumbnailUrl: string; channelTitle: string } | null;
  }[];
  suggestions: string[];
  videos: {
    topic: string;
    items: Awaited<ReturnType<typeof getYouTubeVideos>>;
  }[];
  profileSummary: {
    goal: string | null;
    studyHours: string | null;
    revisionFrequency: string | null;
    learningPreference: string | null;
    consistencyLevel: string | null;
    careerGoal: string | null;
    struggleAreas: string[];
    learningSubjects: string[];
    weakTopics: string[];
  };
  narrative: string | null;
  source: string;
};

/** Build fresh recommendations (rules + optional OpenAI + YouTube). */
export async function buildRecommendationsForUser(
  userId: string,
): Promise<RecommendationPayload> {
  const profile = await prisma.studentProfile.findUnique({ where: { userId } });
  const latestResults = await prisma.result.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const skillLevel: SkillLevel = profile?.skillLevel ?? "BEGINNER";
  const learningStyle: LearningStyle = profile?.learningStyle ?? "READING";
  const focusSubjects = focusSubjectsFromProfile(profile?.focusSubjects);
  const learningSubjects = learningSubjectsFromProfile(profile?.learningSubjects);
  const selectedSubjects = normalizeSubjectList(
    learningSubjects.length ? learningSubjects : focusSubjects,
  );

  const weakSet = new Set<string>();
  for (const r of latestResults) {
    const wt = r.weakTopics;
    if (Array.isArray(wt)) {
      wt.forEach((x) => {
        if (typeof x === "string") weakSet.add(x);
      });
    }
  }
  const weakTopics = [...weakSet];

  // Blend: weak areas first, then selected subjects (expanded into canonical topic names when possible).
  const expandedFocusTopics = selectedSubjects.flatMap((s) => TOPICS_BY_SUBJECT[s] ?? [s]);
  const blendedSeed = normalizeSubjectList([...weakTopics, ...expandedFocusTopics, ...selectedSubjects]);
  const nextTopics = nextTopicsFromWeak(blendedSeed, expandedFocusTopics, skillLevel, selectedSubjects);

  const suggestions: string[] = [];
  if (learningStyle === "VISUAL") {
    suggestions.push("Start each topic with a 8–12 minute explainer video, then take 5 bullet notes.");
  } else if (learningStyle === "PRACTICAL") {
    suggestions.push("For each topic, do 8–12 reps (easy → medium) and review mistakes immediately.");
  } else {
    suggestions.push("Rewrite key definitions in your own words, then attempt 5 short questions.");
  }
  if (skillLevel === "BEGINNER") {
    suggestions.push("Keep sessions short (20–25 minutes) and review the prior day for 5 minutes.");
  } else if (skillLevel === "ADVANCED") {
    suggestions.push("Add one stretch problem per session that combines two subtopics.");
  }

  const struggleAreas = parseStruggleAreas(profile?.struggleAreas);
  if (profile?.consistencyLevel === "rarely") {
    suggestions.unshift("Consistency is low — aim for a 15-minute daily minimum to build a streak.");
  } else if (profile?.consistencyLevel === "sometimes") {
    suggestions.unshift("Keep it sustainable: 25–35 minutes, 4–5 days/week beats long bursts.");
  }
  if (profile?.studyHours) {
    suggestions.push(`Time budget noted: ${profile.studyHours} hours/day. We’ll pace tasks to fit.`);
  }
  if (struggleAreas.length) {
    suggestions.push(`Struggles flagged: ${struggleAreas.join(", ")} — we’ll add extra review/checkpoints.`);
  }

  let narrative: string | null = null;
  try {
    narrative = await generateRecommendationNarrative({
      skillLevel,
      learningStyle,
      weakTopics: blendedSeed,
      focusSubjects: selectedSubjects,
    });
    console.info(`${LOG} narrative generated`, { hasText: Boolean(narrative) });
  } catch (e) {
    console.error(`${LOG} narrative generation failed`, e);
  }

  // Fetch videos per recommended topic so UI can attach a real related video.
  const topicsForVideos = nextTopics.map((t) => t.title).slice(0, 5);
  const videoBlocks = await Promise.all(
    topicsForVideos.map(async (topic) => ({
      topic,
      items: await getYouTubeVideos(topic, skillLevel, 3),
    })),
  );

  const relatedVideoByTopic = new Map(
    videoBlocks.map((b) => [b.topic, b.items[0] ?? null] as const),
  );

  const payload: RecommendationPayload = {
    generatedAt: new Date().toISOString(),
    skillLevel,
    learningStyle,
    nextTopics: nextTopics.map((t) => ({
      title: t.title,
      difficulty: t.difficulty,
      rationale: t.rationale,
      reason: t.reason,
      relatedVideo: relatedVideoByTopic.get(t.title) ?? null,
    })),
    suggestions,
    videos: videoBlocks,
    profileSummary: {
      goal: profile?.goal ?? null,
      studyHours: profile?.studyHours ?? null,
      revisionFrequency: profile?.revisionFrequency ?? null,
      learningPreference: profile?.learningPreference ?? null,
      consistencyLevel: profile?.consistencyLevel ?? null,
      careerGoal: profile?.careerGoal ?? null,
      struggleAreas,
      learningSubjects: selectedSubjects,
      weakTopics,
    },
    narrative,
    source: narrative ? "hybrid" : "rules",
  };

  await prisma.recommendation.create({
    data: {
      userId,
      payload: payload as unknown as Prisma.InputJsonValue,
      source: payload.source,
    },
  });

  console.info(`${LOG} snapshot stored`, { userId, topics: nextTopics.length });
  return payload;
}

export async function getLatestRecommendationPayload(
  userId: string,
): Promise<RecommendationPayload | null> {
  const row = await prisma.recommendation.findFirst({
    // Avoid mixing study-plan rows with recommendation snapshots.
    where: { userId, source: { not: "study_plan" } },
    orderBy: { createdAt: "desc" },
  });
  if (!row?.payload || typeof row.payload !== "object") return null;
  return row.payload as RecommendationPayload;
}
