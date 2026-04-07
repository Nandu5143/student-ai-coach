import OpenAI from "openai";
import type { LearningStyle, SkillLevel } from "@prisma/client";

export type StudyPlanTask = { type: string; description: string };
export type StudyPlanDay = { day: number; title: string; tasks: StudyPlanTask[] };
export type StudyPlanPayload = {
  summary: string;
  days: StudyPlanDay[];
};

export type CareerAdvicePayload = {
  headline: string;
  roles: string[];
  /** Suggested skills to build for the stated goal (optional for backwards compatibility). */
  requiredSkills?: string[];
  /** Concrete improvement path steps (optional for backwards compatibility). */
  improvementPath?: string[];
  improvements: string[];
  summary: string;
};

const LOG = "[StudentAICoach:openai]";

/** Default when OPENAI_MODEL is unset (Groq). Matches `process.env.OPENAI_MODEL || "llama-3.1-8b-instant"`. */
export const DEFAULT_MODEL = "llama-3.1-8b-instant";

/** Retry once if primary fails (deprecated / invalid model, etc.). */
export const FALLBACK_MODEL = "llama-3.1-70b-versatile";

/** Groq uses the OpenAI-compatible base URL. */
export const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";

/**
 * Primary model: OPENAI_MODEL when set, else llama-3.1-8b-instant (Groq).
 */
function modelId(): string {
  return process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
}

function getClient(): OpenAI | null {
  const key = process.env.OPENAI_API_KEY;
  const baseURL = (process.env.OPENAI_BASE_URL ?? DEFAULT_BASE_URL).trim();
  if (!key?.trim()) return null;
  return new OpenAI({ apiKey: key, baseURL });
}

type ChatCompletionCreateParams = Parameters<OpenAI["chat"]["completions"]["create"]>[0];

/** Detect Groq/OpenAI errors that indicate a bad or deprecated model name. */
function shouldRetryWithFallbackModel(err: unknown): boolean {
  if (err == null) return false;
  let text = "";
  if (err instanceof Error) text = err.message;
  else text = JSON.stringify(err);
  const s = text.toLowerCase();
  if (s.includes("deprecated") || s.includes("decommissioned") || s.includes("retired")) return true;
  if (
    s.includes("model") &&
    (s.includes("invalid") ||
      s.includes("not found") ||
      s.includes("unknown") ||
      s.includes("does not exist") ||
      s.includes("no longer") ||
      s.includes("unsupported") ||
      s.includes("incorrect") ||
      s.includes("unavailable"))
  ) {
    return true;
  }
  if (typeof err === "object" && err !== null && "status" in err) {
    const st = (err as { status: number }).status;
    if ((st === 400 || st === 404) && s.includes("model")) return true;
  }
  return false;
}

/**
 * Run chat completion with primary model; on model-related API errors, retry once with FALLBACK_MODEL.
 * Non-model errors are rethrown (callers use try/catch + fallbacks).
 */
async function chatCompletionWithFallback(
  client: OpenAI,
  params: ChatCompletionCreateParams,
): Promise<OpenAI.ChatCompletion> {
  const primary = params.model ?? modelId();
  const nonStream = { ...params, stream: false as const };
  try {
    return await client.chat.completions.create({ ...nonStream, model: primary });
  } catch (e) {
    if (!shouldRetryWithFallbackModel(e)) throw e;
    console.warn(`${LOG} model "${primary}" failed; retrying with "${FALLBACK_MODEL}"`, e);
    return await client.chat.completions.create({ ...nonStream, model: FALLBACK_MODEL });
  }
}

/**
 * Extract a JSON object from model output (plain JSON, or ```json ... ``` fences).
 */
function extractJsonObject(text: string): string | null {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) return fence[1].trim();
  const start = trimmed.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < trimmed.length; i++) {
    const c = trimmed[i];
    if (c === "{") depth++;
    if (c === "}") {
      depth--;
      if (depth === 0) return trimmed.slice(start, i + 1);
    }
  }
  return null;
}

function parseJsonFromModel<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  const extracted = extractJsonObject(raw) ?? raw.trim();
  try {
    return JSON.parse(extracted) as T;
  } catch {
    return null;
  }
}

/** Rule-based study plan when the model returns invalid JSON or parsing fails. */
export function buildFallbackStudyPlan(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  subjects: string[];
  weakAreas: string[];
  goal?: string | null;
}): StudyPlanPayload {
  const subjects = input.subjects.length ? input.subjects : ["Core CS"];
  const focus = input.weakAreas[0] ?? subjects[0] ?? "fundamentals";
  const goalBit = (input.goal ?? "").trim() ? ` Goal: ${input.goal}.` : "";
  const summary = `${goalBit} A ${input.skillLevel.toLowerCase()}-level plan emphasizing ${subjects.slice(0, 2).join(" & ")} and ${focus} (fallback plan — model JSON was invalid).`.trim();

  const days: StudyPlanDay[] = [];
  for (let day = 1; day <= 5; day++) {
    const subj = subjects[(day - 1) % subjects.length] ?? subjects[0];
    const style =
      input.learningStyle === "VISUAL"
        ? "watch"
        : input.learningStyle === "PRACTICAL"
          ? "practice"
          : "read";
    days.push({
      day,
      title: `${subj} — day ${day}`,
      tasks: [
        {
          type: style,
          description: `20 min — ${style === "watch" ? "Short explainer on" : style === "practice" ? "Drills for" : "Notes on"} ${focus} (${subj})`,
        },
        {
          type: "quiz",
          description: `15 min — quick check on ${focus}`,
        },
      ],
    });
  }
  return { summary, days };
}

function buildFallbackCareerAdvice(input: {
  skillLevel: SkillLevel;
  subjects: string[];
  careerGoal?: string | null;
}): CareerAdvicePayload {
  const g = (input.careerGoal ?? "").trim() || "your career goals";
  return {
    headline: "Career direction (fallback)",
    roles: ["Software developer", "Backend / API engineer"],
    summary: `Aligned with ${g}: strengthen ${input.subjects.slice(0, 2).join(" & ") || "core CS"} and ship small projects. (Fallback — model JSON was invalid.)`,
    improvements: ["Solidify DSA basics", "Practice system design at your level"],
    requiredSkills: ["Programming fundamentals", "SQL", "Version control", "Problem solving"],
    improvementPath: [
      "Weekly goals + one project milestone",
      "Leetcode / drills by weak area",
      "Portfolio README + demo",
    ],
  };
}

/** Non-AI fallback when the API is unavailable or fails (stored + shown in UI). */
export function buildFallbackQuizFeedback(input: {
  topic: string;
  scorePercent: number;
  weakTopics: string[];
}): string {
  const weak =
    input.weakTopics.length > 0
      ? ` Next, revisit: ${input.weakTopics.join(", ")}.`
      : " Review the questions you missed and try a shorter practice set.";
  return `You scored ${input.scorePercent}% on “${input.topic}”.${weak} Configure OPENAI_API_KEY (Groq) for personalized coaching text.`;
}

type ExplainInput = {
  topic: string;
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
};

/**
 * Generate a personalized explanation: depth scales with skill; format follows style.
 * Returns null if OPENAI_API_KEY is missing (callers should handle gracefully).
 */
export async function generateTopicExplanation(
  input: ExplainInput,
): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const depth =
      input.skillLevel === "BEGINNER"
        ? "Use very simple language, short sentences, and one analogy."
        : input.skillLevel === "INTERMEDIATE"
          ? "Use clear structure with definitions and a worked example."
          : "Be rigorous: edge cases, intuition, and a challenging extension.";

    const styleHint =
      input.learningStyle === "VISUAL"
        ? "Include a short 'visual mental model' paragraph and suggest what to search on YouTube (no fake URLs)."
        : input.learningStyle === "PRACTICAL"
          ? "Include 2 concrete exercises with answers at the end."
          : "Prefer detailed written notes with bullet lists and a mini glossary.";

    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content:
            "You are a supportive tutor for an adaptive learning platform. Be accurate and concise.",
        },
        {
          role: "user",
          content: `Explain the topic "${input.topic}" for a student.\n${depth}\n${styleHint}\nLimit to about 250–400 words.`,
        },
      ],
      temperature: 0.5,
    });

    return res.choices[0]?.message?.content?.trim() ?? null;
  } catch (e) {
    console.error(`${LOG} generateTopicExplanation failed`, e);
    return null;
  }
}

export async function generateQuizFeedback(input: {
  topic: string;
  scorePercent: number;
  weakTopics: string[];
}): Promise<string> {
  const client = getClient();
  if (!client) {
    console.info(`${LOG} generateQuizFeedback skipped (no OPENAI_API_KEY)`);
    return buildFallbackQuizFeedback(input);
  }

  try {
    console.info(`${LOG} generateQuizFeedback request`, {
      topic: input.topic,
      scorePercent: input.scorePercent,
      weakCount: input.weakTopics.length,
    });
    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content:
            "You give brief, encouraging feedback after a quiz. Be specific about next steps.",
        },
        {
          role: "user",
          content: `Topic: ${input.topic}. Score: ${input.scorePercent}%. Weak areas: ${input.weakTopics.join(", ") || "none listed"}. Write 3–5 sentences.`,
        },
      ],
      temperature: 0.4,
    });

    const text = res.choices[0]?.message?.content?.trim();
    if (text) {
      console.info(`${LOG} generateQuizFeedback ok`, { length: text.length });
      return text;
    }
    console.warn(`${LOG} generateQuizFeedback empty content`);
    return buildFallbackQuizFeedback(input);
  } catch (e) {
    console.error(`${LOG} generateQuizFeedback failed`, e);
    return buildFallbackQuizFeedback(input);
  }
}

/** Short dashboard tip; returns null when OPENAI_API_KEY is missing. */
export async function generateDashboardLearningTip(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  weakTopics: string[];
  suggestedFocus: string | null;
}): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const weak = input.weakTopics.length ? input.weakTopics.join(", ") : "none listed yet";
    const focus = input.suggestedFocus ?? "not yet targeted";

    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content:
            "You are a concise study coach. Reply with 2–4 short sentences, plain text, no markdown.",
        },
        {
          role: "user",
          content: `Skill: ${input.skillLevel}. Learning style: ${input.learningStyle}. Weak topics: ${weak}. Suggested next focus: ${focus}. Give one actionable tip for today's session.`,
        },
      ],
      temperature: 0.45,
    });

    return res.choices[0]?.message?.content?.trim() ?? null;
  } catch (e) {
    console.error(`${LOG} generateDashboardLearningTip failed`, e);
    return null;
  }
}

function validateStudyPlanPayload(parsed: unknown): StudyPlanPayload | null {
  if (!parsed || typeof parsed !== "object") return null;
  const p = parsed as StudyPlanPayload;
  if (typeof p.summary !== "string" || !Array.isArray(p.days)) return null;
  if (p.days.length < 5 || p.days.length > 7) return null;
  for (const d of p.days) {
    if (typeof d.day !== "number" || typeof d.title !== "string" || !Array.isArray(d.tasks)) {
      return null;
    }
  }
  return p;
}

/**
 * Multi-day study plan as structured JSON (5–7 days).
 * Returns null without API key; on parse failure returns rule-based fallback.
 */
export async function generateStudyPlan(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  subjects: string[];
  weakAreas: string[];
  goal?: string | null;
  studyHours?: string | null;
  consistencyLevel?: string | null;
  struggleAreas?: string[] | null;
}): Promise<StudyPlanPayload | null> {
  const client = getClient();
  if (!client) {
    console.info(`${LOG} generateStudyPlan skipped (no OPENAI_API_KEY)`);
    return null;
  }

  try {
    console.info(`${LOG} generateStudyPlan request`, {
      skillLevel: input.skillLevel,
      subjects: input.subjects.length,
      weakAreas: input.weakAreas.length,
    });

    const subj = input.subjects.length ? input.subjects.join(", ") : "general CS";
    const weak = input.weakAreas.length ? input.weakAreas.join(", ") : "none yet";
    const goal = (input.goal ?? "").trim() || "not specified";
    const studyHours = (input.studyHours ?? "").trim() || "not specified";
    const consistency = (input.consistencyLevel ?? "").trim() || "not specified";
    const struggles = (input.struggleAreas ?? []).length
      ? (input.struggleAreas ?? []).join(", ")
      : "not specified";

    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content: `You must respond with ONLY valid JSON (no markdown fences, no prose before or after).
The JSON must match this shape exactly:
{
  "summary": "one sentence overview",
  "days": [
    { "day": 1, "title": "short day title", "tasks": [ { "type": "watch|read|practice|quiz", "description": "concrete task text" } ] }
  ]
}
Constraints:
- 5 to 7 days (inclusive), sequential day numbers starting at 1.
- Tasks 2–4 per day.
- Types must be lowercase tokens: watch, read, practice, quiz.
- Each task description must include a time estimate in minutes (e.g. "25 min").
- Match learning style: VISUAL -> more watch; PRACTICAL -> more practice; READING -> more read.
- Adjust difficulty: BEGINNER -> fundamentals + guided practice; INTERMEDIATE -> mixed review + applied; ADVANCED -> stretch + integration.
- Adjust pacing by consistencyLevel: very -> steady progression; sometimes -> smaller chunks + more review; rarely -> minimal viable plan + habit building.
- Adjust time by studyHours bucket: "<1" shorter sessions; "4+" longer sessions.
Output JSON only.`,
        },
        {
          role: "user",
          content: `Student context:
- goal: ${goal}
- subjects: ${subj}
- weakAreas: ${weak}
- skillLevel: ${input.skillLevel}
- learningStyle: ${input.learningStyle}
- studyHours: ${studyHours}
- consistencyLevel: ${consistency}
- struggleAreas: ${struggles}

Generate a 5–7 day plan that prioritizes weakAreas and selected subjects, and is realistic for the studyHours + consistency level.
Respond with JSON only.`,
        },
      ],
      temperature: 0.45,
    });

    const raw = res.choices[0]?.message?.content?.trim();
    if (!raw) {
      console.warn(`${LOG} generateStudyPlan empty response`);
      return buildFallbackStudyPlan(input);
    }
    const parsed = parseJsonFromModel<StudyPlanPayload>(raw);
    const valid = validateStudyPlanPayload(parsed);
    if (valid) {
      console.info(`${LOG} generateStudyPlan ok`, { days: valid.days.length });
      return valid;
    }
    console.warn(`${LOG} generateStudyPlan invalid JSON — using fallback`);
    return buildFallbackStudyPlan(input);
  } catch (e) {
    console.error(`${LOG} generateStudyPlan API failed`, e);
    return buildFallbackStudyPlan(input);
  }
}

/** Topic explanation tailored primarily to learning style (uses intermediate depth default). */
export async function generateTopicExplanationForStyle(
  topic: string,
  learningStyle: LearningStyle,
): Promise<string | null> {
  return generateTopicExplanation({
    topic,
    skillLevel: "INTERMEDIATE",
    learningStyle,
  });
}

export async function generateCareerAdvice(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  subjects: string[];
  weakAreas: string[];
  careerGoal?: string | null;
}): Promise<CareerAdvicePayload | null> {
  const client = getClient();
  if (!client) return null;

  const goal = (input.careerGoal ?? "").trim() || "not specified";

  try {
    console.info(`${LOG} generateCareerAdvice request`, {
      careerGoal: goal,
      skillLevel: input.skillLevel,
      subjects: input.subjects.length,
    });

    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content: `You must respond with ONLY valid JSON (no markdown fences, no prose before or after).
The JSON must match this shape:
{
  "headline": "short title",
  "roles": ["2-4 role ideas"],
  "requiredSkills": ["4-7 concrete skills to build"],
  "improvementPath": ["4-7 steps in order"],
  "improvements": ["2-4 improvement bullets if weak in fundamentals"],
  "summary": "2-3 sentences"
}
Output JSON only.`,
        },
        {
          role: "user",
          content: `Student profile:
- careerGoal: ${goal}
- skill: ${input.skillLevel}
- style: ${input.learningStyle}
- subjects: ${input.subjects.join(", ") || "not set"}
- weakAreas: ${input.weakAreas.join(", ") || "none"}

Return suggested roles aligned to careerGoal, plus requiredSkills and an improvementPath that fits their skill level.
Respond with JSON only.`,
        },
      ],
      temperature: 0.5,
    });

    const raw = res.choices[0]?.message?.content?.trim();
    if (!raw) {
      return buildFallbackCareerAdvice(input);
    }
    const parsed = parseJsonFromModel<CareerAdvicePayload>(raw);
    if (parsed && typeof parsed.headline === "string") {
      const safe: CareerAdvicePayload = {
        headline: typeof parsed.headline === "string" ? parsed.headline : "Career direction",
        roles: Array.isArray(parsed.roles) ? parsed.roles.filter((x) => typeof x === "string") : [],
        improvements: Array.isArray(parsed.improvements)
          ? parsed.improvements.filter((x) => typeof x === "string")
          : [],
        summary: typeof parsed.summary === "string" ? parsed.summary : "",
        requiredSkills: Array.isArray(parsed.requiredSkills)
          ? parsed.requiredSkills.filter((x) => typeof x === "string")
          : [],
        improvementPath: Array.isArray(parsed.improvementPath)
          ? parsed.improvementPath.filter((x) => typeof x === "string")
          : [],
      };
      if (safe.roles.length && safe.summary) {
        console.info(`${LOG} generateCareerAdvice ok`);
        return safe;
      }
    }
    console.warn(`${LOG} generateCareerAdvice parse failed — using fallback`);
    return buildFallbackCareerAdvice(input);
  } catch (e) {
    console.error(`${LOG} generateCareerAdvice API failed`, e);
    return buildFallbackCareerAdvice(input);
  }
}

export async function generateRecommendationNarrative(input: {
  skillLevel: SkillLevel;
  learningStyle: LearningStyle;
  weakTopics: string[];
  focusSubjects: string[];
}): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const res = await chatCompletionWithFallback(client, {
      model: modelId(),
      messages: [
        {
          role: "system",
          content:
            "You design short personalized study plans. Output plain text, no markdown code fences.",
        },
        {
          role: "user",
          content: `Skill: ${input.skillLevel}. Style: ${input.learningStyle}. Weak topics: ${input.weakTopics.join(", ") || "none"}. Focus subjects: ${input.focusSubjects.join(", ") || "general"}. Suggest next 3 topics with one line each on difficulty and why.`,
        },
      ],
      temperature: 0.45,
    });

    return res.choices[0]?.message?.content?.trim() ?? null;
  } catch (e) {
    console.error(`${LOG} generateRecommendationNarrative failed`, e);
    return null;
  }
}
