import type { LearningStyle, SkillLevel } from "@prisma/client";
import { generateCareerAdvice, type CareerAdvicePayload } from "@/lib/openai-content";

export type CareerBadge = "strong" | "improvement" | "weak";

export type CareerSuggestion = {
  title: string;
  badge: CareerBadge;
  detail: string;
};

export function careerSuggestionsRuleBased(input: {
  subjects: string[];
  skillLevel: SkillLevel;
  weakAreas: string[];
}): CareerSuggestion[] {
  const out: CareerSuggestion[] = [];
  const subs = new Set(input.subjects.map((s) => s.toLowerCase()));
  const weakBlob = input.weakAreas.map((w) => w.toLowerCase()).join(" ");
  const codingWeak =
    weakBlob.includes("oop") ||
    weakBlob.includes("array") ||
    weakBlob.includes("loop") ||
    weakBlob.includes("sql") ||
    weakBlob.includes("basics");

  if (subs.has("java") && input.skillLevel === "ADVANCED") {
    out.push({
      title: "Software developer",
      badge: "strong",
      detail: "Java depth fits backend and application engineering paths.",
    });
    out.push({
      title: "Backend engineer",
      badge: "strong",
      detail: "Services, APIs, and data layers map well to your profile.",
    });
  } else if (subs.has("java")) {
    out.push({
      title: "Junior Java developer",
      badge: "improvement",
      detail: "Keep reinforcing OOP, collections, and debugging discipline.",
    });
  }

  if (subs.has("dbms") || weakBlob.includes("sql") || weakBlob.includes("normalization")) {
    out.push({
      title: "Data / backend-focused roles",
      badge: "improvement",
      detail: "Strong SQL and schema design opens analyst and backend doors.",
    });
  }

  if (codingWeak) {
    out.push({
      title: "Strengthen DSA & core CS practice",
      badge: "weak",
      detail: "Your weak-area log points to more drills before interview-heavy roles.",
    });
  }

  if (out.length === 0) {
    out.push({
      title: "Explore SWE, SRE, or network engineering",
      badge: "improvement",
      detail: "Tie OS, networks, and DBMS coursework to small portfolio projects.",
    });
  }

  return out.slice(0, 6);
}

export async function careerGuidanceHybrid(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  subjects: string[];
  weakAreas: string[];
  careerGoal?: string | null;
}): Promise<{ rules: CareerSuggestion[]; ai: CareerAdvicePayload | null }> {
  const rules = careerSuggestionsRuleBased({
    subjects: input.subjects,
    skillLevel: input.skillLevel,
    weakAreas: input.weakAreas,
  });
  const ai = await generateCareerAdvice({
    skillLevel: input.skillLevel,
    learningStyle: input.learningStyle,
    subjects: input.subjects,
    weakAreas: input.weakAreas,
    careerGoal: input.careerGoal ?? null,
  });
  return { rules, ai };
}
