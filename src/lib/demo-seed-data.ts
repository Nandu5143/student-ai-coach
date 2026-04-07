import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { StudyPlanPayload } from "@/lib/openai-content";

const DEMO_STUDY_PLAN: StudyPlanPayload = {
  summary:
    "Demo: strengthen Java OOP and SQL foundations with mixed practice and one instructor-led video block each day.",
  days: [
    {
      day: 1,
      title: "Java OOP refresh",
      tasks: [
        { type: "watch", description: "Encapsulation and polymorphism overview (20 min)." },
        { type: "practice", description: "5 quick MCQs on inheritance vs composition." },
      ],
    },
    {
      day: 2,
      title: "Collections & loops",
      tasks: [
        { type: "read", description: "Iterator patterns and for-each pitfalls." },
        { type: "quiz", description: "Adaptive quiz: Java — Loops & Arrays." },
      ],
    },
    {
      day: 3,
      title: "DBMS — SQL joins",
      tasks: [
        { type: "watch", description: "Inner vs outer join examples with Venn intuition." },
        { type: "practice", description: "Write 3 join queries from a small schema diagram." },
      ],
    },
    {
      day: 4,
      title: "Transactions",
      tasks: [
        { type: "read", description: "ACID recap + isolation anomalies in plain language." },
        { type: "quiz", description: "Short DBMS quiz on NORMALIZATION + TRANSACTIONS." },
      ],
    },
    {
      day: 5,
      title: "Networking quick path",
      tasks: [
        { type: "watch", description: "TCP vs UDP, when each is appropriate." },
        { type: "practice", description: "Sketch DNS resolution steps for a browser URL." },
      ],
    },
    {
      day: 6,
      title: "OS scheduling",
      tasks: [
        { type: "read", description: "Preemptive vs cooperative scheduling trade-offs." },
        { type: "mixed", description: "Link OS scheduling idea to why your quizzes adapt difficulty." },
      ],
    },
    {
      day: 7,
      title: "Review & stretch",
      tasks: [
        { type: "quiz", description: "Mixed adaptive quiz on weakest tags from the week." },
        { type: "read", description: "Write 3 bullet reflections on what still feels fuzzy." },
      ],
    },
  ],
};

/**
 * One-time rich history for the demo account so evaluators see analytics immediately.
 */
export async function seedDemoLearningData(userId: string) {
  const count = await prisma.result.count({ where: { userId } });
  if (count > 0) return;

  const quiz = await prisma.quiz.create({
    data: {
      userId,
      title: "Demo: Java — OOP check",
      topic: "OOP",
      subject: "Java",
      skillTarget: "INTERMEDIATE",
      status: "ARCHIVED",
      questions: {
        create: [
          {
            prompt: "Demo question: interfaces allow:",
            options: [
              "multiple implementation inheritance",
              "state fields only",
              "no contract",
              "compile-time only linking",
            ],
            correctIndex: 0,
            difficulty: "MEDIUM",
            topicTag: "OOP",
            order: 0,
          },
          {
            prompt: "Demo: abstract class can have:",
            options: ["only static methods", "both concrete and abstract methods", "no constructors", "no subclasses"],
            correctIndex: 1,
            difficulty: "EASY",
            topicTag: "OOP",
            order: 1,
          },
        ],
      },
    },
  });

  const weak = ["OOP", "Basics"] as unknown as Prisma.InputJsonValue;

  await prisma.result.create({
    data: {
      userId,
      quizId: quiz.id,
      scorePercent: 52,
      correctCount: 1,
      totalCount: 2,
      answers: {} as Prisma.InputJsonValue,
      weakTopics: weak,
      aiFeedback:
        "Demo feedback: tie interface usage to a small API boundary example and re-attempt encapsulation drills.",
    },
  });

  await prisma.progress.create({
    data: {
      userId,
      topic: "OOP",
      subject: "Java",
      kind: "QUIZ_SCORE",
      value: 52,
      meta: { quizId: quiz.id, weakTopics: ["OOP", "Basics"] } as Prisma.InputJsonValue,
    },
  });

  for (const tag of ["OOP", "Basics"]) {
    await prisma.progress.create({
      data: {
        userId,
        topic: tag,
        subject: "Java",
        kind: "WEAK_AREA",
        value: 52,
        meta: {
          quizId: quiz.id,
          topic: tag,
          incorrectQuestionIds: [],
          score: 52,
        } as Prisma.InputJsonValue,
      },
    });
  }

  await prisma.recommendation.create({
    data: {
      userId,
      source: "hybrid",
      reason: DEMO_STUDY_PLAN.summary,
      payload: DEMO_STUDY_PLAN as unknown as Prisma.InputJsonValue,
    },
  });
}
