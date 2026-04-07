import type { SkillLevel } from "@prisma/client";

/**
 * Map a quiz percentage (0–100) to the learner's skill tier.
 * Thresholds: 0–40% beginner, 40–75% intermediate, 75–100% advanced.
 */
export function scorePercentToSkillLevel(percent: number): SkillLevel {
  const p = Math.max(0, Math.min(100, percent));
  if (p < 40) return "BEGINNER";
  if (p < 75) return "INTERMEDIATE";
  return "ADVANCED";
}

export function formatSkillLabel(level: SkillLevel): string {
  switch (level) {
    case "BEGINNER":
      return "Beginner";
    case "INTERMEDIATE":
      return "Intermediate";
    case "ADVANCED":
      return "Advanced";
    default:
      return level;
  }
}
