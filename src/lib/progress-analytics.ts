import { prisma } from "@/lib/prisma";

export type ProgressSeriesPoint = {
  date: string;
  score: number;
};

export type TopicCompletionRow = {
  topic: string;
  count: number;
};

/** Quiz score history for line charts (last N results). */
export async function getScoreSeries(
  userId: string,
  limit = 14,
): Promise<ProgressSeriesPoint[]> {
  const rows = await prisma.result.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { scorePercent: true, createdAt: true },
  });

  return rows.map((r) => ({
    date: r.createdAt.toISOString().slice(0, 10),
    score: r.scorePercent,
  }));
}

/** Aggregate topic completion / weak-area events. */
export async function getTopicActivity(
  userId: string,
  limit = 8,
): Promise<TopicCompletionRow[]> {
  const rows = await prisma.progress.findMany({
    where: {
      userId,
      kind: { in: ["TOPIC_COMPLETED", "WEAK_AREA"] },
    },
    orderBy: { createdAt: "desc" },
    take: 80,
    select: { topic: true },
  });

  const counts = new Map<string, number>();
  for (const r of rows) {
    counts.set(r.topic, (counts.get(r.topic) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export async function getRecentQuizzes(userId: string, take = 5) {
  return prisma.result.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      quiz: { select: { title: true, topic: true } },
    },
  });
}

/**
 * Top weak-area topic tags from Progress (WEAK_AREA), by recency-weighted frequency.
 */
export async function getTopWeakAreasByFrequency(
  userId: string,
  limit = 3,
): Promise<{ topic: string; count: number }[]> {
  const rows = await prisma.progress.findMany({
    where: { userId, kind: "WEAK_AREA" },
    orderBy: { createdAt: "desc" },
    take: 80,
    select: { topic: true },
  });

  const counts = new Map<string, number>();
  for (const r of rows) {
    counts.set(r.topic, (counts.get(r.topic) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([topic, count]) => ({ topic, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
