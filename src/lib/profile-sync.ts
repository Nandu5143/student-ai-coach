import type { LearningStyle, Prisma, SkillLevel } from "@prisma/client";
import type { Level } from "@prisma/client";

/** Map legacy questionnaire radio values to the platform learning-style enum. */
export function questionnairePreferenceToLearningStyle(
  preferred?: string,
): LearningStyle {
  switch (preferred) {
    case "videos":
      return "VISUAL";
    case "notes":
      return "READING";
    case "practice":
      return "PRACTICAL";
    case "mixed":
    default:
      return "READING";
  }
}

/** Align questionnaire “support level” with a starting skill tier for the profile. */
export function supportLevelToSkillLevel(level: Level): SkillLevel {
  switch (level) {
    case "LOW":
      return "BEGINNER";
    case "MEDIUM":
      return "INTERMEDIATE";
    case "HIGH":
      return "ADVANCED";
    default:
      return "BEGINNER";
  }
}

export function normalizeFocusSubjects(
  subjects: string[] | undefined,
): Prisma.InputJsonValue {
  return { subjects: subjects ?? [] };
}
