import type { LearningStyle, Level, Prisma, SkillLevel } from "@prisma/client";

type QuestionnairePayload = {
  // Legacy fields (kept for backward compatibility with older UI snapshots)
  goals?: string;
  mathConfidence?: string;
  scienceConfidence?: string;
  englishConfidence?: string;
  dailyStudyTime?: string;
  revisionFrequency?: string;
  strugglesWith?: string;
  preferredLearningStyle?: string;
  subjectsToFocus?: string[];

  // New structured questionnaire fields
  goal?: string;
  learningSubjects?: string[];
  learningStyleQ1?: "VISUAL" | "READING" | "PRACTICAL" | "HYBRID";
  learningStyleQ2?: "DIAGRAMS" | "WRITING_NOTES" | "SOLVING_PROBLEMS" | "TEACHING_OTHERS";
  confidenceMap?: Record<string, number>;
  studyHours?: "<1" | "1-2" | "2-4" | "4+";
  struggleAreas?: string[];
  learningPreference?: "video_practice" | "theory_practice" | "direct_practice" | "mixed";
  careerGoal?: string;
  consistencyLevel?: "very" | "sometimes" | "rarely";
};

export function computeSkillLevelFromConfidenceMap(
  confidenceMap: Record<string, number> | null | undefined,
): { avg: number | null; skillLevel: SkillLevel } {
  const values = Object.values(confidenceMap ?? {}).filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v),
  );
  if (values.length === 0) return { avg: null, skillLevel: "BEGINNER" };
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  if (avg < 2.5) return { avg, skillLevel: "BEGINNER" };
  if (avg <= 4) return { avg, skillLevel: "INTERMEDIATE" };
  return { avg, skillLevel: "ADVANCED" };
}

export function levelFromSkill(skill: SkillLevel): Level {
  if (skill === "BEGINNER") return "LOW";
  if (skill === "ADVANCED") return "HIGH";
  return "MEDIUM";
}

export function computeLearningStyleFromStructuredAnswers(input: {
  q1?: QuestionnairePayload["learningStyleQ1"];
  q2?: QuestionnairePayload["learningStyleQ2"];
}): { learningStyle: LearningStyle; styleScores: { visual: number; reading: number; practical: number } } {
  const scores = { visual: 0, reading: 0, practical: 0 };

  switch (input.q1) {
    case "VISUAL":
      scores.visual += 2;
      break;
    case "READING":
      scores.reading += 2;
      break;
    case "PRACTICAL":
      scores.practical += 2;
      break;
    case "HYBRID":
      scores.visual += 1;
      scores.reading += 1;
      scores.practical += 1;
      break;
  }

  switch (input.q2) {
    case "DIAGRAMS":
      scores.visual += 2;
      break;
    case "WRITING_NOTES":
      scores.reading += 2;
      break;
    case "SOLVING_PROBLEMS":
      scores.practical += 2;
      break;
    case "TEACHING_OTHERS":
      scores.reading += 1;
      scores.practical += 1;
      break;
  }

  // Deterministic tie-breakers: practical > visual > reading for "action-first" tutoring defaults
  const ranked = [
    { style: "PRACTICAL" as const, score: scores.practical },
    { style: "VISUAL" as const, score: scores.visual },
    { style: "READING" as const, score: scores.reading },
  ].sort((a, b) => b.score - a.score);

  const top = ranked[0]?.style ?? "READING";
  const learningStyle: LearningStyle =
    top === "PRACTICAL" ? "PRACTICAL" : top === "VISUAL" ? "VISUAL" : "READING";

  return { learningStyle, styleScores: scores };
}

export function computeLevelAndStyle(
  responses: QuestionnairePayload,
): {
  level: Level;
  learningStyle: string;
  subjectsFocus: Prisma.InputJsonValue;
} {
  // New logic: use confidenceMap -> SkillLevel -> Level.
  if (responses.confidenceMap && typeof responses.confidenceMap === "object") {
    const { skillLevel } = computeSkillLevelFromConfidenceMap(responses.confidenceMap);
    const level = levelFromSkill(skillLevel);
    const learningStyle =
      responses.learningStyleQ1 || responses.learningStyleQ2
        ? computeLearningStyleFromStructuredAnswers({
            q1: responses.learningStyleQ1,
            q2: responses.learningStyleQ2,
          }).learningStyle
        : (responses.preferredLearningStyle ?? "mixed");
    const subjectsFocus: Prisma.InputJsonValue = {
      subjects: responses.learningSubjects ?? responses.subjectsToFocus ?? [],
    };
    return { level, learningStyle, subjectsFocus };
  }

  // Legacy fallback
  const toNumber = (value?: string) => {
    const n = value ? Number(value) : NaN;
    return Number.isFinite(n) ? n : 3;
  };

  const math = toNumber(responses.mathConfidence);
  const science = toNumber(responses.scienceConfidence);
  const english = toNumber(responses.englishConfidence);

  let baseScore = math + science + english; // 3–15

  switch (responses.dailyStudyTime) {
    case "lt1":
      baseScore -= 2;
      break;
    case "1-2":
      baseScore += 0;
      break;
    case "2-3":
      baseScore += 2;
      break;
    case "gt3":
      baseScore += 3;
      break;
  }

  switch (responses.revisionFrequency) {
    case "never":
      baseScore -= 2;
      break;
    case "sometimes":
      baseScore -= 1;
      break;
    case "often":
      baseScore += 1;
      break;
    case "daily":
      baseScore += 2;
      break;
  }

  let level: Level;
  if (baseScore <= 9) {
    level = "LOW";
  } else if (baseScore <= 15) {
    level = "MEDIUM";
  } else {
    level = "HIGH";
  }

  const learningStyle = responses.preferredLearningStyle ?? "mixed";
  const subjectsFocus: Prisma.InputJsonValue = {
    subjects: responses.subjectsToFocus ?? [],
  };

  return { level, learningStyle, subjectsFocus };
}

export function buildExplanations(
  responses: QuestionnairePayload,
  level: Level,
  learningStyle: string,
): {
  levelExplanation: string;
  learningStyleExplanation: string;
  subjectsExplanation: string;
} {
  const goals = (responses.goals || "").trim();

  const confidenceParts: string[] = [];
  if (responses.mathConfidence) {
    confidenceParts.push(`Math ${responses.mathConfidence}/5`);
  }
  if (responses.scienceConfidence) {
    confidenceParts.push(`Science ${responses.scienceConfidence}/5`);
  }
  if (responses.englishConfidence) {
    confidenceParts.push(`English ${responses.englishConfidence}/5`);
  }

  let levelExplanation: string;
  if (level === "LOW") {
    levelExplanation =
      "We set your support level to HIGH because your confidence scores and study habits suggest you need more step-by-step guidance and revision.";
  } else if (level === "MEDIUM") {
    levelExplanation =
      "We set your support level to MEDIUM because your confidence and study habits are in a healthy middle range, so we balance practice with explanation.";
  } else {
    levelExplanation =
      "We set your support level to LOW because your answers show solid confidence and habits, so we can focus on challenge and efficiency.";
  }
  if (confidenceParts.length) {
    levelExplanation += ` (Confidence summary: ${confidenceParts.join(", ")}.)`;
  }

  let learningStyleExplanation: string;
  switch (learningStyle) {
    case "videos":
      learningStyleExplanation =
        "You indicated that you learn best from short explanation videos, so we will often start topics with a visual overview before practice.";
      break;
    case "notes":
      learningStyleExplanation =
        "You prefer reading notes or textbooks, so we lean towards clear written explanations and summaries before exercises.";
      break;
    case "practice":
      learningStyleExplanation =
        "You prefer solving many practice questions, so we emphasize problem sets and active recall over long explanations.";
      break;
    default:
      learningStyleExplanation =
        "You chose a mix of different methods, so we will blend short explanations, notes, and practice problems.";
  }

  const subjects = responses.subjectsToFocus ?? [];
  let subjectsExplanation: string;
  if (!subjects.length) {
    subjectsExplanation =
      "You did not pick any specific focus subjects, so we start with a balanced plan across core subjects.";
  } else {
    subjectsExplanation = `You chose ${subjects.join(
      ", ",
    )} as priorities, so we schedule these earlier and more often in your plan.`;
  }
  if (goals) {
    subjectsExplanation += ` This is aligned with your goal: "${goals}".`;
  }

  return {
    levelExplanation,
    learningStyleExplanation,
    subjectsExplanation,
  };
}

export function buildInitialPlan(
  responses: QuestionnairePayload,
  level: Level,
  options?: { daysOverride?: number },
) {
  const subjects =
    (responses.learningSubjects && responses.learningSubjects.length
      ? responses.learningSubjects
      : responses.subjectsToFocus && responses.subjectsToFocus.length
        ? responses.subjectsToFocus
        : ["Java", "DBMS", "Operating Systems"]);

  const today = new Date();

  const baseDays = level === "LOW" ? 5 : level === "MEDIUM" ? 4 : 3;
  const days =
    typeof options?.daysOverride === "number" && options.daysOverride > 0
      ? options.daysOverride
      : baseDays;

  type Task = {
    subject: string;
    topic: string;
    date: Date;
    type: "VIDEO" | "NOTES" | "PRACTICE" | "MIXED";
  };

  const tasks: Task[] = [];

  const pushTask = (
    offset: number,
    subject: string,
    type: Task["type"],
    topic: string,
  ) => {
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    tasks.push({ subject, topic, date, type });
  };

  const focusTypes: Task["type"][] = ["VIDEO", "NOTES", "PRACTICE"];

  subjects.forEach((subject, idx) => {
    for (let day = 0; day < days; day++) {
      const type =
        focusTypes[(idx + day) % focusTypes.length] ??
        "PRACTICE";
      pushTask(
        day,
        subject,
        type,
        `${subject} – core practice (Day ${day + 1})`,
      );
    }
  });

  const plan = {
    days,
    subjects,
    note:
      "This is an initial rule-based plan. It will prioritize core subjects first and schedule a small, consistent block of study each day.",
  };

  return { plan, tasks };
}

