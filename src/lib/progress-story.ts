import { prisma } from "@/lib/prisma";
import { getTopWeakAreasByFrequency } from "@/lib/progress-analytics";

export type ProgressStory = {
  improvementTrend: "up" | "down" | "flat";
  strengths: string[];
  weaknesses: string[];
  averageScore: number;
  attempts: number;
};

/**
 * Narrative analytics for the dashboard — trends from quiz results + weak-area frequency.
 */
export async function buildProgressStory(userId: string): Promise<ProgressStory> {
  const results = await prisma.result.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    take: 40,
    select: { scorePercent: true, weakTopics: true },
  });

  const scores = results.map((r) => r.scorePercent);
  const attempts = scores.length;
  const averageScore =
    attempts > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / attempts) * 10) / 10 : 0;

  let improvementTrend: ProgressStory["improvementTrend"] = "flat";
  if (attempts >= 3) {
    const third = Math.max(1, Math.floor(attempts / 3));
    const early = scores.slice(0, third);
    const late = scores.slice(-third);
    const eAvg = early.reduce((a, b) => a + b, 0) / early.length;
    const lAvg = late.reduce((a, b) => a + b, 0) / late.length;
    if (lAvg - eAvg > 5) improvementTrend = "up";
    else if (eAvg - lAvg > 5) improvementTrend = "down";
  }

  const weakFromProgress = await getTopWeakAreasByFrequency(userId, 6);
  const weaknesses = weakFromProgress.map((w) => w.topic);

  const strengths: string[] = [];
  if (averageScore >= 70) strengths.push("Strong overall quiz accuracy");
  if (improvementTrend === "up") strengths.push("Upward score trend lately");
  const cleanRuns = results.filter(
    (r) => r.scorePercent >= 80 && Array.isArray(r.weakTopics) && r.weakTopics.length === 0,
  ).length;
  if (cleanRuns >= 2) strengths.push("Several high-scoring clean runs (no weak tags)");
  if (attempts >= 4 && weaknesses.length === 0) strengths.push("No recurring weak-area signals yet");

  return {
    improvementTrend,
    strengths: strengths.slice(0, 4),
    weaknesses,
    averageScore,
    attempts,
  };
}
