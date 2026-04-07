import type { LearningStyle } from "@prisma/client";

/** One MCQ in the learning-style detector (options map to style weights). */
export type StyleMcqQuestion = {
  id: string;
  prompt: string;
  options: { label: string; weights: Partial<Record<LearningStyle, number>> }[];
};

/** Seven questions — each option adds weight to visual / reading / practical. */
export const LEARNING_STYLE_MCQ: StyleMcqQuestion[] = [
  {
    id: "q1",
    prompt: "When you encounter a hard concept, what helps you first?",
    options: [
      { label: "A diagram or animation", weights: { VISUAL: 2 } },
      { label: "A written explanation I can reread", weights: { READING: 2 } },
      { label: "Trying it myself with examples", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q2",
    prompt: "How do you prefer to review before a test?",
    options: [
      { label: "Watch recap videos", weights: { VISUAL: 2 } },
      { label: "Read notes and highlight key lines", weights: { READING: 2 } },
      { label: "Solve past papers or drills", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q3",
    prompt: "Which classroom moment sticks with you longest?",
    options: [
      { label: "Teacher drawing on the board", weights: { VISUAL: 2 } },
      { label: "Clear definitions in the textbook", weights: { READING: 2 } },
      { label: "Lab or hands-on tasks", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q4",
    prompt: "You have 30 minutes to learn something new. You would…",
    options: [
      { label: "Find a short video series", weights: { VISUAL: 2 } },
      { label: "Read a structured article or chapter", weights: { READING: 2 } },
      { label: "Build a mini project or exercises", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q5",
    prompt: "What frustrates you most when studying alone?",
    options: [
      { label: "Long blocks of text without visuals", weights: { VISUAL: 2 } },
      { label: "Videos that skip precise definitions", weights: { READING: 2 } },
      { label: "Theory without practice problems", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q6",
    prompt: "How do you check if you really understood?",
    options: [
      { label: "Explain it aloud while sketching", weights: { VISUAL: 1, PRACTICAL: 1 } },
      { label: "Rewrite notes in my own words", weights: { READING: 2 } },
      { label: "Do timed practice sets", weights: { PRACTICAL: 2 } },
    ],
  },
  {
    id: "q7",
    prompt: "Which resource would you pick first for a new topic?",
    options: [
      { label: "YouTube / course visuals", weights: { VISUAL: 2 } },
      { label: "PDF notes or blog deep-dives", weights: { READING: 2 } },
      { label: "Interactive exercises or labs", weights: { PRACTICAL: 2 } },
    ],
  },
];

export type StyleScores = Record<LearningStyle, number>;

const ZERO: StyleScores = { VISUAL: 0, READING: 0, PRACTICAL: 0 };

/**
 * Aggregate MCQ answers into per-style scores and pick the dominant style.
 * `answers` maps question id -> selected option index (0-based).
 */
export function scoreLearningStyleMcq(
  answers: Record<string, number>,
): { scores: StyleScores; dominant: LearningStyle } {
  const scores: StyleScores = { ...ZERO };

  for (const q of LEARNING_STYLE_MCQ) {
    const idx = answers[q.id];
    if (typeof idx !== "number" || idx < 0 || idx >= q.options.length) continue;
    const opt = q.options[idx];
    if (!opt?.weights) continue;
    for (const style of Object.keys(opt.weights) as LearningStyle[]) {
      const w = opt.weights[style];
      if (typeof w === "number") scores[style] += w;
    }
  }

  let dominant: LearningStyle = "READING";
  let best = -Infinity;
  (Object.keys(scores) as LearningStyle[]).forEach((k) => {
    if (scores[k] > best) {
      best = scores[k];
      dominant = k;
    }
  });

  return { scores, dominant };
}
