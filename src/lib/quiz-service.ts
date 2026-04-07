import { prisma } from "@/lib/prisma";
import type { Prisma, SkillLevel } from "@prisma/client";
import { pickQuestionsForQuiz } from "@/lib/quiz-bank";
import { scorePercentToSkillLevel } from "@/lib/skill-level";
import { generateQuizFeedback } from "@/lib/openai-content";
import {
  nextDifficultyFromScore,
  reinforcementReward,
  type RlEpisodeMeta,
} from "@/lib/adaptive-engine";
import { refreshStudyPlanRecommendation } from "@/lib/study-plan";
import { buildRecommendationsForUser } from "@/lib/recommendations-data";

const LOG = "[StudentAICoach:quiz]";

export type QuizQuestionPublic = {
  id: string;
  prompt: string;
  options: string[];
  order: number;
};

/** Persist a new quiz for this user and return public question payloads (no answers). */
export async function createQuizForUser(input: {
  userId: string;
  topic: string;
  /** Canonical subject when using CS question bank (Java, DBMS, ...). */
  subject?: string | null;
  skillTarget: SkillLevel;
  questionCount?: number;
}): Promise<{ quizId: string; title: string; topic: string; questions: QuizQuestionPublic[] }> {
  const weakRows = await prisma.progress.findMany({
    where: { userId: input.userId, kind: "WEAK_AREA" },
    orderBy: { createdAt: "desc" },
    take: 24,
    select: { topic: true },
  });
  const weakTopicTags = [...new Set(weakRows.map((w) => w.topic))];

  const lastResult = await prisma.result.findFirst({
    where: { userId: input.userId },
    orderBy: { createdAt: "desc" },
    select: { scorePercent: true },
  });
  const preferredDifficulty = nextDifficultyFromScore(lastResult?.scorePercent ?? 50);

  const picked = pickQuestionsForQuiz({
    topic: input.topic.trim(),
    skill: input.skillTarget,
    count: input.questionCount ?? 5,
    subject: input.subject?.trim() || null,
    weakTopicTags,
    preferredDifficulty,
  });

  if (!picked.length) {
    throw new Error("NO_QUESTIONS");
  }

  const subjectLabel = input.subject?.trim();
  const title = subjectLabel
    ? `${subjectLabel}: ${input.topic.trim()} — adaptive check`
    : `${input.topic.trim()} — adaptive check`;

  const quiz = await prisma.quiz.create({
    data: {
      userId: input.userId,
      title,
      topic: input.topic.trim(),
      subject: subjectLabel || null,
      skillTarget: input.skillTarget,
      questions: {
        create: picked.map((q, order) => ({
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          topicTag: q.topicTag,
          difficulty: q.difficulty,
          order,
        })),
      },
    },
    include: { questions: { orderBy: { order: "asc" } } },
  });

  return {
    quizId: quiz.id,
    title: quiz.title,
    topic: quiz.topic,
    questions: quiz.questions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      options: q.options,
      order: q.order,
    })),
  };
}

export type GradedQuiz = {
  scorePercent: number;
  correctCount: number;
  totalCount: number;
  weakTopics: string[];
  answersRecord: Record<string, number>;
};

export async function gradeQuiz(input: {
  quizId: string;
  userId: string;
  /** questionId -> selected option index */
  answers: Record<string, number>;
}): Promise<GradedQuiz> {
  const quiz = await prisma.quiz.findFirst({
    where: { id: input.quizId, userId: input.userId },
    include: { questions: true },
  });

  if (!quiz) {
    throw new Error("QUIZ_NOT_FOUND");
  }

  let correct = 0;
  const missedTags = new Set<string>();
  const answersRecord: Record<string, number> = { ...input.answers };

  for (const q of quiz.questions) {
    const selected = input.answers[q.id];
    if (selected === q.correctIndex) {
      correct += 1;
    } else if (q.topicTag) {
      missedTags.add(q.topicTag);
    }
  }

  const total = quiz.questions.length;
  const scorePercent = total ? Math.round((correct / total) * 1000) / 10 : 0;
  const weakTopics = [...missedTags];

  return {
    scorePercent,
    correctCount: correct,
    totalCount: total,
    weakTopics,
    answersRecord,
  };
}

/** Persist result, update profile skill, log progress, optional AI feedback. */
export async function finalizeQuizAttempt(input: {
  userId: string;
  quizId: string;
  graded: GradedQuiz;
  topic: string;
  subject?: string | null;
}): Promise<{ resultId: string; newSkillLevel: SkillLevel; aiFeedback: string | null }> {
  const newSkillLevel = scorePercentToSkillLevel(input.graded.scorePercent);

  const aiFeedback = await generateQuizFeedback({
    topic: input.topic,
    scorePercent: input.graded.scorePercent,
    weakTopics: input.graded.weakTopics,
  });

  const weakJson = input.graded.weakTopics as unknown as Prisma.InputJsonValue;
  const answersJson = input.graded.answersRecord as unknown as Prisma.InputJsonValue;

  const quizWithQs = await prisma.quiz.findFirst({
    where: { id: input.quizId, userId: input.userId },
    include: { questions: true },
  });

  const missedByTag = new Map<string, string[]>();
  if (quizWithQs) {
    for (const q of quizWithQs.questions) {
      const selected = input.graded.answersRecord[q.id];
      if (selected === undefined || selected === q.correctIndex || !q.topicTag) continue;
      const list = missedByTag.get(q.topicTag) ?? [];
      list.push(q.id);
      missedByTag.set(q.topicTag, list);
    }
  }

  const prevResult = await prisma.result.findFirst({
    where: { userId: input.userId },
    orderBy: { createdAt: "desc" },
    select: { scorePercent: true },
  });
  const prevScore = prevResult?.scorePercent ?? null;
  const reward = reinforcementReward(prevScore, input.graded.scorePercent);
  const nextDifficulty = nextDifficultyFromScore(input.graded.scorePercent);

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: input.userId },
    select: { learningStyle: true },
  });
  const learningStyle = profile?.learningStyle ?? "READING";

  const rlMeta: RlEpisodeMeta = {
    prevScore,
    newScore: input.graded.scorePercent,
    reward,
    nextDifficulty,
    suggestedTopics: input.graded.weakTopics,
    learningStyle,
  };

  const result = await prisma.$transaction(async (tx) => {
    const r = await tx.result.create({
      data: {
        userId: input.userId,
        quizId: input.quizId,
        scorePercent: input.graded.scorePercent,
        correctCount: input.graded.correctCount,
        totalCount: input.graded.totalCount,
        answers: answersJson,
        weakTopics: weakJson,
        aiFeedback,
      },
    });

    await tx.studentProfile.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId, skillLevel: newSkillLevel },
      update: { skillLevel: newSkillLevel },
    });

    await tx.progress.create({
      data: {
        userId: input.userId,
        topic: input.topic,
        subject: input.subject ?? input.topic,
        kind: "QUIZ_SCORE",
        value: input.graded.scorePercent,
        meta: {
          quizId: input.quizId,
          weakTopics: input.graded.weakTopics,
        },
      },
    });

    for (const [tag, incorrectQuestionIds] of missedByTag.entries()) {
      await tx.progress.create({
        data: {
          userId: input.userId,
          topic: tag,
          subject: input.subject ?? input.topic,
          kind: "WEAK_AREA",
          value: input.graded.scorePercent,
          meta: {
            quizId: input.quizId,
            topic: tag,
            incorrectQuestionIds,
            score: input.graded.scorePercent,
          },
        },
      });
    }

    await tx.progress.create({
      data: {
        userId: input.userId,
        topic: input.topic,
        subject: input.subject ?? input.topic,
        kind: "RL_DECISION",
        value: reward,
        meta: rlMeta as unknown as Prisma.InputJsonValue,
      },
    });

    await tx.quiz.update({
      where: { id: input.quizId },
      data: { status: "ARCHIVED" },
    });

    return r;
  });

  try {
    await refreshStudyPlanRecommendation(input.userId);
    console.info(`${LOG} study plan refresh triggered after quiz`);
  } catch (e) {
    console.error(`${LOG} study plan refresh failed (quiz still saved)`, e);
  }

  try {
    await buildRecommendationsForUser(input.userId);
    console.info(`${LOG} recommendations rebuilt after quiz`);
  } catch (e) {
    console.error(`${LOG} recommendations rebuild failed (quiz still saved)`, e);
  }

  return {
    resultId: result.id,
    newSkillLevel,
    aiFeedback,
  };
}
