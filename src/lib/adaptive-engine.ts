import type { LearningStyle, QuestionDifficulty, SkillLevel } from "@prisma/client";

export type AdaptivePathStep = {
  title: string;
  reason?: string;
};

export type BuildAdaptiveLearningPathInput = {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  weakTopicTags: string[];
  attemptedQuizTopics: string[];
  focusSubjects: string[];
};

/** Map quiz score to next-attempt question difficulty (simulated RL action). */
export function nextDifficultyFromScore(scorePercent: number): QuestionDifficulty {
  if (scorePercent < 40) return "EASY";
  if (scorePercent < 70) return "MEDIUM";
  return "HARD";
}

/**
 * Simple reward: delta in score (-100..100), clamped.
 * Used as `value` on RL_DECISION progress rows.
 */
export function reinforcementReward(
  previousScorePercent: number | null,
  newScorePercent: number,
): number {
  if (previousScorePercent === null) return Math.max(-50, Math.min(50, newScorePercent - 50));
  const delta = newScorePercent - previousScorePercent;
  return Math.max(-100, Math.min(100, delta));
}

export type RlEpisodeMeta = {
  prevScore: number | null;
  newScore: number;
  reward: number;
  nextDifficulty: QuestionDifficulty;
  suggestedTopics: string[];
  learningStyle: LearningStyle;
};

/**
 * Deterministic preview of upcoming study topics (mirrors recommendation heuristics at a high level).
 */
export function buildAdaptiveLearningPath(
  input: BuildAdaptiveLearningPathInput,
): AdaptivePathStep[] {
  const steps: AdaptivePathStep[] = [];
  const seen = new Set<string>();

  const push = (title: string, reason?: string) => {
    const t = title.trim();
    if (!t || seen.has(t)) return;
    seen.add(t);
    steps.push({ title: t, reason });
  };

  for (const tag of input.weakTopicTags) {
    push(tag, "Flagged from quiz weak-area signals—worth another pass.");
  }

  for (const subj of input.focusSubjects) {
    push(`${subj} — structured review`, "Matches subjects you marked as a priority.");
  }

  const styleHint =
    input.learningStyle === "VISUAL"
      ? "Favor diagrams and short video-style explanations."
      : input.learningStyle === "PRACTICAL"
        ? "Emphasize exercises and applied examples."
        : "Lean on clear notes and step-by-step reading.";

  if (input.skillLevel === "BEGINNER") {
    push("Foundations checkpoint", `${styleHint} Lock in core vocabulary first.`);
    push("Guided practice block", "Short sets with immediate feedback.");
  } else if (input.skillLevel === "INTERMEDIATE") {
    push("Mixed-topic review", "Connect ideas across units you have already attempted.");
    push("Mistake pattern drill", "Target topics that keep showing up in results.");
  } else {
    push("Stretch challenges", "Harder variants of topics you have already passed.");
    push("Spaced reinforcement", "Revisit weak tags on a lighter schedule.");
  }

  const novelQuizTopic = input.attemptedQuizTopics.find((q) => !seen.has(q));
  if (novelQuizTopic) {
    push(novelQuizTopic, "Continue momentum on a topic you have already tried.");
  }

  return steps.slice(0, 10);
}
