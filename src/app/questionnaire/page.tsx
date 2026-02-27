"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type ConfidenceLevel = "1" | "2" | "3" | "4" | "5";
type StudyFrequency = "never" | "sometimes" | "often" | "daily";
type LearningStyle = "videos" | "notes" | "practice" | "mixed";

type QuestionnaireState = {
  goals: string;
  mathConfidence: ConfidenceLevel | "";
  scienceConfidence: ConfidenceLevel | "";
  englishConfidence: ConfidenceLevel | "";
  dailyStudyTime: "lt1" | "1-2" | "2-3" | "gt3" | "";
  revisionFrequency: StudyFrequency | "";
  strugglesWith: string;
  preferredLearningStyle: LearningStyle | "";
  subjectsToFocus: string[];
};

const SUBJECT_OPTIONS = ["Math", "Science", "English", "Other"];

export default function QuestionnairePage() {
  const router = useRouter();
  const [state, setState] = useState<QuestionnaireState>({
    goals: "",
    mathConfidence: "",
    scienceConfidence: "",
    englishConfidence: "",
    dailyStudyTime: "",
    revisionFrequency: "",
    strugglesWith: "",
    preferredLearningStyle: "",
    subjectsToFocus: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleChange<K extends keyof QuestionnaireState>(
    key: K,
    value: QuestionnaireState[K],
  ) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  function toggleSubject(subject: string) {
    setState((prev) => {
      const exists = prev.subjectsToFocus.includes(subject);
      return {
        ...prev,
        subjectsToFocus: exists
          ? prev.subjectsToFocus.filter((s) => s !== subject)
          : [...prev.subjectsToFocus, subject],
      };
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    // Simple required validation
    if (
      !state.mathConfidence ||
      !state.scienceConfidence ||
      !state.englishConfidence ||
      !state.dailyStudyTime ||
      !state.revisionFrequency ||
      !state.preferredLearningStyle
    ) {
      setError("Please answer all required questions.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/questionnaire/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state),
      });

      const data = await res.json();

      if (res.status === 401) {
        setError("Please log in to complete the questionnaire.");
        router.push("/login");
        return;
      }

      if (!res.ok) {
        setError(data?.error || "Could not save your answers.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Quick learning questionnaire
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Answer a few questions so we can understand your current level and
          learning style. This will power your personalized study plan.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80"
      >
        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            What is your main study goal for the next 3–6 months?
          </label>
          <textarea
            className="min-h-[70px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            value={state.goals}
            onChange={(e) => handleChange("goals", e.target.value)}
            placeholder="Example: Score above 80% in final exams, or crack entrance test..."
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            { key: "mathConfidence", label: "Math confidence" },
            { key: "scienceConfidence", label: "Science confidence" },
            { key: "englishConfidence", label: "English confidence" },
          ].map((field) => (
            <div key={field.key} className="space-y-2">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                {field.label} (1 = very low, 5 = very high) *
              </label>
              <div className="flex gap-1.5">
                {["1", "2", "3", "4", "5"].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() =>
                      handleChange(
                        field.key as keyof QuestionnaireState,
                        value as ConfidenceLevel,
                      )
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium ${
                      state[field.key as keyof QuestionnaireState] === value
                        ? "border-indigo-500 bg-indigo-500 text-white"
                        : "border-zinc-300 bg-white text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              On a typical day, how long do you study outside class? *
            </label>
            <select
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              value={state.dailyStudyTime}
              onChange={(e) =>
                handleChange(
                  "dailyStudyTime",
                  e.target.value as QuestionnaireState["dailyStudyTime"],
                )
              }
            >
              <option value="">Select an option</option>
              <option value="lt1">Less than 1 hour</option>
              <option value="1-2">1–2 hours</option>
              <option value="2-3">2–3 hours</option>
              <option value="gt3">More than 3 hours</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              How often do you revise topics you already studied? *
            </label>
            <select
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
              value={state.revisionFrequency}
              onChange={(e) =>
                handleChange(
                  "revisionFrequency",
                  e.target.value as StudyFrequency,
                )
              }
            >
              <option value="">Select an option</option>
              <option value="never">Almost never</option>
              <option value="sometimes">Sometimes</option>
              <option value="often">Often</option>
              <option value="daily">Daily</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            What do you struggle with the most right now?
          </label>
          <textarea
            className="min-h-[70px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            value={state.strugglesWith}
            onChange={(e) => handleChange("strugglesWith", e.target.value)}
            placeholder="Example: remembering formulas, finishing homework on time, understanding concepts..."
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              How do you learn best? *
            </label>
            <div className="space-y-1.5 text-sm">
              {[
                {
                  value: "videos",
                  label: "Watching short explanation videos",
                },
                { value: "notes", label: "Reading notes or textbooks" },
                {
                  value: "practice",
                  label: "Solving many practice questions",
                },
                {
                  value: "mixed",
                  label: "A mix of videos, notes, and practice",
                },
              ].map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="radio"
                    name="learning-style"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.preferredLearningStyle === option.value}
                    onChange={() =>
                      handleChange(
                        "preferredLearningStyle",
                        option.value as LearningStyle,
                      )
                    }
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Which subjects should we focus on first?
            </label>
            <div className="space-y-1.5 text-sm">
              {SUBJECT_OPTIONS.map((subject) => (
                <label
                  key={subject}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.subjectsToFocus.includes(subject)}
                    onChange={() => toggleSubject(subject)}
                  />
                  <span>{subject}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            You can always update your answers later. We&apos;ll use this to
            categorize your support level and build your plan.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {loading ? "Saving..." : "Save and continue"}
          </button>
        </div>
      </form>
    </section>
  );
}

