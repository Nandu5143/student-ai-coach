/** Curated subjects for the capstone adaptive CS curriculum. */
export const CANONICAL_SUBJECTS = [
  "Java",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
] as const;

export type CanonicalSubject = (typeof CANONICAL_SUBJECTS)[number];

export const TOPICS_BY_SUBJECT: Record<string, string[]> = {
  Java: ["Basics", "OOP", "Loops", "Arrays"],
  DBMS: ["Relational model", "SQL", "Normalization", "Transactions"],
  "Operating Systems": ["Processes", "Memory", "Scheduling", "File systems"],
  "Computer Networks": ["OSI / TCP-IP", "IP addressing", "Routing", "HTTP & DNS"],
};

export function isCanonicalSubject(s: string): s is CanonicalSubject {
  return (CANONICAL_SUBJECTS as readonly string[]).includes(s);
}

/** Parse learningSubjects JSON from StudentProfile. */
export function learningSubjectsFromProfile(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw) && raw.every((x) => typeof x === "string")) {
    return raw as string[];
  }
  return [];
}

/** Questionnaire / assessment focus subjects on StudentProfile.focusSubjects JSON. */
export function focusSubjectsFromProfile(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const s = (raw as { subjects?: unknown }).subjects;
  return Array.isArray(s) ? s.filter((x): x is string => typeof x === "string") : [];
}
