import type { QuestionDifficulty, SkillLevel } from "@prisma/client";
import { CS_BANK_BY_SUBJECT } from "@/lib/quiz-bank-cs";
import { isCanonicalSubject } from "@/lib/learning-subjects";

export type BankQuestion = {
  prompt: string;
  options: string[];
  correctIndex: number;
  topicTag: string;
  difficulty: QuestionDifficulty;
};

const asMedium = (
  qs: {
    prompt: string;
    options: string[];
    correctIndex: number;
    topicTag: string;
  }[],
): BankQuestion[] => qs.map((q) => ({ ...q, difficulty: "MEDIUM" as const }));

const MATH_BEGINNER = asMedium([
  {
    prompt: "What is 15% of 200?",
    options: ["20", "30", "40", "50"],
    correctIndex: 1,
    topicTag: "Percentages",
  },
  {
    prompt: "Solve for x: x + 7 = 12",
    options: ["3", "5", "19", "84"],
    correctIndex: 1,
    topicTag: "Linear equations",
  },
  {
    prompt: "The area of a rectangle with length 4 and width 3 is:",
    options: ["7", "12", "14", "24"],
    correctIndex: 1,
    topicTag: "Geometry basics",
  },
]);

const MATH_INTERMEDIATE = asMedium([
  {
    prompt: "Factor x² − 5x + 6",
    options: ["(x−2)(x−3)", "(x+2)(x+3)", "(x−1)(x−6)", "(x−2)(x+3)"],
    correctIndex: 0,
    topicTag: "Algebra",
  },
  {
    prompt: "If f(x) = 2x + 1, what is f(3)?",
    options: ["4", "6", "7", "9"],
    correctIndex: 2,
    topicTag: "Functions",
  },
  {
    prompt: "Derivative of x³ is:",
    options: ["x²", "2x²", "3x²", "3x"],
    correctIndex: 2,
    topicTag: "Calculus intro",
  },
]);

const SCIENCE_BEGINNER = asMedium([
  {
    prompt: "What is the chemical symbol for water?",
    options: ["CO₂", "H₂O", "O₂", "NaCl"],
    correctIndex: 1,
    topicTag: "Chemistry basics",
  },
  {
    prompt: "Speed is calculated as:",
    options: ["distance × time", "distance / time", "time / distance", "mass × acceleration"],
    correctIndex: 1,
    topicTag: "Kinematics",
  },
  {
    prompt: "Plants primarily make food using:",
    options: ["respiration", "photosynthesis", "digestion", "fermentation"],
    correctIndex: 1,
    topicTag: "Biology",
  },
]);

const SCIENCE_INTERMEDIATE = asMedium([
  {
    prompt: "Newton's second law states F =",
    options: ["mv", "ma", "m/a", "a/m"],
    correctIndex: 1,
    topicTag: "Forces",
  },
  {
    prompt: "An atom with 6 protons and 6 electrons has charge:",
    options: ["+6", "−6", "0", "+1"],
    correctIndex: 2,
    topicTag: "Atomic structure",
  },
  {
    prompt: "DNA stands for:",
    options: [
      "Deoxyribonucleic acid",
      "Dinitrogen acid",
      "Dynamic nuclear acid",
      "Dual node assembly",
    ],
    correctIndex: 0,
    topicTag: "Genetics",
  },
]);

const ENGLISH_BEGINNER = asMedium([
  {
    prompt: "Choose the correct sentence:",
    options: [
      "She don't like apples.",
      "She doesn't like apples.",
      "She not like apples.",
      "She doesn't likes apples.",
    ],
    correctIndex: 1,
    topicTag: "Grammar",
  },
  {
    prompt: "A synonym for 'happy' is:",
    options: ["sad", "joyful", "angry", "tired"],
    correctIndex: 1,
    topicTag: "Vocabulary",
  },
  {
    prompt: "The main idea of a paragraph is usually found in:",
    options: ["only the last sentence", "the topic sentence", "footnotes", "the title only"],
    correctIndex: 1,
    topicTag: "Reading comp.",
  },
]);

function poolForLegacyTopic(topic: string, skill: SkillLevel): BankQuestion[] {
  const t = topic.toLowerCase();
  if (t.includes("math") || t.includes("algebra") || t.includes("calculus")) {
    return skill === "ADVANCED"
      ? [...MATH_INTERMEDIATE, ...MATH_BEGINNER]
      : skill === "INTERMEDIATE"
        ? MATH_INTERMEDIATE
        : MATH_BEGINNER;
  }
  if (
    t.includes("science") ||
    t.includes("physics") ||
    t.includes("chem") ||
    t.includes("bio")
  ) {
    return skill === "BEGINNER" ? SCIENCE_BEGINNER : SCIENCE_INTERMEDIATE;
  }
  return skill === "BEGINNER" ? ENGLISH_BEGINNER : [...ENGLISH_BEGINNER, ...MATH_BEGINNER];
}

function poolForCanonicalSubject(
  subject: string,
  topic: string,
  skill: SkillLevel,
): BankQuestion[] {
  const bank = CS_BANK_BY_SUBJECT[subject];
  if (!bank) return [];

  const topicPool = bank[topic];
  if (topicPool?.length) {
    return topicPool.map((q) => ({ ...q }));
  }

  const merged: BankQuestion[] = [];
  for (const arr of Object.values(bank)) {
    merged.push(...arr.map((q) => ({ ...q })));
  }

  if (skill === "BEGINNER") {
    return merged.filter((q) => q.difficulty === "EASY" || q.difficulty === "MEDIUM");
  }
  if (skill === "ADVANCED") {
    return merged.filter((q) => q.difficulty === "HARD" || q.difficulty === "MEDIUM");
  }
  return merged;
}

export type PickQuizParams = {
  topic: string;
  skill: SkillLevel;
  count?: number;
  /** When set to a canonical CS subject, uses the expanded topic bank. */
  subject?: string | null;
  /** Boost questions whose topicTag appears here (weak areas). */
  weakTopicTags?: string[];
  /** From simulated RL: next quiz difficulty mix. */
  preferredDifficulty?: QuestionDifficulty;
};

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick questions for an adaptive quiz — subject + topic aware, weak-area and RL difficulty aware. */
export function pickQuestionsForQuiz(params: PickQuizParams): BankQuestion[] {
  const count = params.count ?? 5;
  const subject = params.subject?.trim() || null;
  const topic = params.topic.trim();

  let pool: BankQuestion[] =
    subject && isCanonicalSubject(subject)
      ? poolForCanonicalSubject(subject, topic, params.skill)
      : poolForLegacyTopic(topic || "English", params.skill);

  if (!pool.length) {
    pool = poolForLegacyTopic("English", params.skill);
  }

  const weak = new Set((params.weakTopicTags ?? []).map((w) => w.toLowerCase()));
  const diff = params.preferredDifficulty;

  let prioritized = pool.filter((q) => weak.has(q.topicTag.toLowerCase()));
  if (diff) {
    const byDiff = pool.filter((q) => q.difficulty === diff);
    prioritized = [...new Set([...prioritized, ...byDiff])];
  }

  let working = prioritized.length >= Math.min(count, pool.length) ? prioritized : pool;

  if (diff && working.filter((q) => q.difficulty === diff).length >= count) {
    const only = working.filter((q) => q.difficulty === diff);
    return shuffle(only).slice(0, Math.min(count, only.length));
  }

  working = shuffle(working);
  return working.slice(0, Math.min(count, working.length));
}
