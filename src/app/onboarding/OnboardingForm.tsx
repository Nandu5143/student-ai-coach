"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LEARNING_STYLE_MCQ } from "@/lib/learning-style-mcq";
import { CANONICAL_SUBJECTS } from "@/lib/learning-subjects";

const EDUCATION_LEVELS = [
  "High school",
  "Undergraduate",
  "Graduate",
  "Self-paced / other",
];

export default function OnboardingForm(props: { initialName?: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(props.initialName ?? "");
  const [educationLevel, setEducationLevel] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [learningSubjects, setLearningSubjects] = useState<string[]>(["Java"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleSubject(sub: string) {
    setLearningSubjects((prev) =>
      prev.includes(sub) ? prev.filter((x) => x !== sub) : [...prev, sub],
    );
  }

  const totalQuestions = LEARNING_STYLE_MCQ.length;
  const answeredCount = useMemo(
    () => LEARNING_STYLE_MCQ.filter((q) => answers[q.id] !== undefined).length,
    [answers],
  );

  function selectOption(questionId: string, optionIndex: number) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!educationLevel) {
      setError("Please select your education level.");
      return;
    }
    if (answeredCount < totalQuestions) {
      setError("Please answer all learning-style questions.");
      return;
    }
    if (learningSubjects.length === 0) {
      setError("Pick at least one subject to study.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim() || undefined,
          educationLevel,
          learningStyleAnswers: answers,
          learningSubjects,
          onboardingDone: true,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        router.push("/login?next=/onboarding");
        return;
      }
      if (!res.ok) {
        setError(data?.error || "Could not save onboarding.");
        setLoading(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      console.error(e);
      setError("Something went wrong.");
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-8 rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Display name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            placeholder="How we should greet you"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Education level *
          </label>
          <select
            required
            value={educationLevel}
            onChange={(e) => setEducationLevel(e.target.value)}
            className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
          >
            <option value="">Select…</option>
            {EDUCATION_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Your subjects
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Choose one or more tracks. Quizzes and the AI study plan weight these selections.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {CANONICAL_SUBJECTS.map((sub) => (
            <label
              key={sub}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition ${
                learningSubjects.includes(sub)
                  ? "border-indigo-600 bg-indigo-50 font-medium text-indigo-950 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-100"
                  : "border-zinc-200 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
              }`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={learningSubjects.includes(sub)}
                onChange={() => toggleSubject(sub)}
              />
              {sub}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Learning style detector
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {answeredCount}/{totalQuestions} answered — we weight visual, reading, and practical
          preferences from your choices.
        </p>
        <div className="mt-6 space-y-6">
          {LEARNING_STYLE_MCQ.map((q, qi) => (
            <div key={q.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                {qi + 1}. {q.prompt}
              </p>
              <div className="mt-3 space-y-2">
                {q.options.map((opt, idx) => (
                  <label
                    key={opt.label}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm hover:border-indigo-400 dark:border-zinc-700 dark:text-zinc-100"
                  >
                    <input
                      type="radio"
                      name={q.id}
                      className="mt-1 accent-indigo-500"
                      checked={answers[q.id] === idx}
                      onChange={() => selectOption(q.id, idx)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 hover:bg-zinc-700 disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto"
      >
        {loading ? "Saving…" : "Finish onboarding"}
      </button>
    </form>
  );
}
