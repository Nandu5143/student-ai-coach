"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export type QuestionnaireState = {
  goal: string;
  learningSubjects: string[];
  learningStyleQ1: "VISUAL" | "READING" | "PRACTICAL" | "HYBRID" | "";
  learningStyleQ2:
    | "DIAGRAMS"
    | "WRITING_NOTES"
    | "SOLVING_PROBLEMS"
    | "TEACHING_OTHERS"
    | "";
  confidenceMap: Record<string, number>;
  studyHours: "<1" | "1-2" | "2-4" | "4+" | "";
  revisionFrequency: "daily" | "often" | "sometimes" | "rarely" | "";
  struggleAreas: string[];
  learningPreference:
    | "video_practice"
    | "theory_practice"
    | "direct_practice"
    | "mixed"
    | "";
  careerGoal:
    | "Software Developer"
    | "Data Scientist"
    | "Government Job"
    | "Not sure"
    | "";
  consistencyLevel: "very" | "sometimes" | "rarely" | "";
};

const SUBJECT_OPTIONS = [
  "Java",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "Data Structures",
];

const GOAL_OPTIONS = [
  "Crack exams (GATE, SSC, placements)",
  "Learn a programming language",
  "Improve academic performance",
  "Build projects",
  "Career switch",
];

const STRUGGLE_OPTIONS = [
  "Understanding concepts",
  "Remembering concepts",
  "Solving problems",
  "Time management",
  "Staying consistent",
];

const EMPTY_STATE: QuestionnaireState = {
  goal: "",
  learningSubjects: ["Java"],
  learningStyleQ1: "",
  learningStyleQ2: "",
  confidenceMap: {
    Java: 3,
    DBMS: 3,
    "Operating Systems": 3,
    "Computer Networks": 3,
  },
  studyHours: "",
  revisionFrequency: "",
  struggleAreas: [],
  learningPreference: "",
  careerGoal: "",
  consistencyLevel: "",
};

export default function QuestionnaireForm(props: {
  initialState?: Partial<QuestionnaireState> | null;
}) {
  const router = useRouter();
  const [state, setState] = useState<QuestionnaireState>({
    ...EMPTY_STATE,
    ...(props.initialState ?? {}),
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  const isEdit = Boolean(props.initialState && Object.keys(props.initialState).length > 0);

  function handleChange<K extends keyof QuestionnaireState>(
    key: K,
    value: QuestionnaireState[K],
  ) {
    setState((prev) => ({ ...prev, [key]: value }));
  }

  function toggleSubject(subject: string) {
    setState((prev) => {
      const exists = prev.learningSubjects.includes(subject);
      return {
        ...prev,
        learningSubjects: exists
          ? prev.learningSubjects.filter((s) => s !== subject)
          : [...prev.learningSubjects, subject],
      };
    });
  }

  function toggleStruggle(value: string) {
    setState((prev) => {
      const exists = prev.struggleAreas.includes(value);
      return {
        ...prev,
        struggleAreas: exists
          ? prev.struggleAreas.filter((s) => s !== value)
          : [...prev.struggleAreas, value],
      };
    });
  }

  const steps = useMemo(
    () => [
      { title: "Goal", key: "goal" },
      { title: "Subjects", key: "learningSubjects" },
      { title: "Learning style", key: "learningStyle" },
      { title: "Confidence", key: "confidenceMap" },
      { title: "Habits", key: "habits" },
      { title: "Struggles", key: "struggles" },
      { title: "Preferences", key: "preferences" },
      { title: "Career", key: "career" },
      { title: "Consistency", key: "consistency" },
    ],
    [],
  );

  const progressPct = Math.round(((step + 1) / steps.length) * 100);

  function validateStep(idx: number): string | null {
    if (idx === 0) {
      if (!state.goal) return "Please select your main goal.";
    }
    if (idx === 1) {
      if (state.learningSubjects.length === 0) return "Select at least one subject.";
    }
    if (idx === 2) {
      if (!state.learningStyleQ1 || !state.learningStyleQ2) {
        return "Answer both learning-style questions.";
      }
    }
    if (idx === 3) {
      const vals = Object.values(state.confidenceMap ?? {});
      if (vals.length === 0) return "Set confidence ratings.";
      if (vals.some((v) => typeof v !== "number" || v < 1 || v > 5)) {
        return "Confidence ratings must be between 1 and 5.";
      }
    }
    if (idx === 4) {
      if (!state.studyHours) return "Select your daily study hours.";
      if (!state.revisionFrequency) return "Select your revision frequency.";
    }
    if (idx === 6) {
      if (!state.learningPreference) return "Select your learning preference.";
    }
    if (idx === 7) {
      if (!state.careerGoal) return "Select a career goal.";
    }
    if (idx === 8) {
      if (!state.consistencyLevel) return "Select your consistency level.";
    }
    return null;
  }

  function nextStep() {
    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    setError(null);
    setStep((s) => Math.min(steps.length - 1, s + 1));
  }

  function prevStep() {
    setError(null);
    setStep((s) => Math.max(0, s - 1));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      return;
    }
    // Validate all required steps on final submit.
    for (let i = 0; i < steps.length; i++) {
      const m = validateStep(i);
      if (m) {
        setError(m);
        setStep(i);
        return;
      }
    }

    setLoading(true);

    try {
      const res = await fetch("/api/questionnaire/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...state,
          // Keep a stable server-side shape, even if UI subject list changes:
          confidenceMap: state.confidenceMap,
        }),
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
      router.refresh();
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
          {isEdit ? "Update your learning profile" : "Set up your learning profile"}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          A structured, multi-step questionnaire that powers your study plan, quiz difficulty, recommendations, and career insights.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Step {step + 1} of {steps.length} · {steps[step]?.title}
            </p>
            <p className="text-xs text-zinc-500">{progressPct}%</p>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-[width]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {step === 0 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              What is your main goal for the next 3–6 months? *
            </label>
            <div className="space-y-2">
              {GOAL_OPTIONS.map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-start gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="radio"
                    name="goal"
                    className="mt-1 accent-indigo-500"
                    checked={state.goal === opt}
                    onChange={() => handleChange("goal", opt)}
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Which subjects do you want to focus on? *
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {SUBJECT_OPTIONS.map((subject) => (
                <label
                  key={subject}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.learningSubjects.includes(subject)}
                    onChange={() => toggleSubject(subject)}
                  />
                  <span>{subject}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              These subjects drive your study plan, quiz topics, and recommendations.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                How do you understand concepts best? *
              </label>
              <div className="space-y-2 text-sm">
                {[
                  { value: "VISUAL", label: "Watching videos" },
                  { value: "READING", label: "Reading notes" },
                  { value: "PRACTICAL", label: "Practicing problems" },
                  { value: "HYBRID", label: "Combination" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <input
                      type="radio"
                      name="ls-q1"
                      className="h-3.5 w-3.5 accent-indigo-500"
                      checked={state.learningStyleQ1 === opt.value}
                      onChange={() =>
                        handleChange("learningStyleQ1", opt.value as QuestionnaireState["learningStyleQ1"])
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                What helps you remember better? *
              </label>
              <div className="space-y-2 text-sm">
                {[
                  { value: "DIAGRAMS", label: "Diagrams" },
                  { value: "WRITING_NOTES", label: "Writing notes" },
                  { value: "SOLVING_PROBLEMS", label: "Solving problems" },
                  { value: "TEACHING_OTHERS", label: "Teaching others" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <input
                      type="radio"
                      name="ls-q2"
                      className="h-3.5 w-3.5 accent-indigo-500"
                      checked={state.learningStyleQ2 === opt.value}
                      onChange={() =>
                        handleChange("learningStyleQ2", opt.value as QuestionnaireState["learningStyleQ2"])
                      }
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Rate your confidence in each subject (1–5) *
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              {["Java", "DBMS", "Operating Systems", "Computer Networks"].map((subj) => (
                <div key={subj} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">{subj}</p>
                    <p className="text-xs text-zinc-500">
                      {state.confidenceMap[subj] ?? 3}/5
                    </p>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={state.confidenceMap[subj] ?? 3}
                    onChange={(e) =>
                      handleChange("confidenceMap", {
                        ...state.confidenceMap,
                        [subj]: Number(e.target.value),
                      })
                    }
                    className="mt-3 w-full accent-indigo-500"
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              We use this to estimate your starting skill tier and quiz difficulty.
            </p>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                How many hours can you study daily? *
              </label>
              <select
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                value={state.studyHours}
                onChange={(e) =>
                  handleChange("studyHours", e.target.value as QuestionnaireState["studyHours"])
                }
              >
                <option value="">Select</option>
                <option value="<1">&lt;1 hour</option>
                <option value="1-2">1–2 hours</option>
                <option value="2-4">2–4 hours</option>
                <option value="4+">4+ hours</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                How often do you revise topics? *
              </label>
              <select
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                value={state.revisionFrequency}
                onChange={(e) =>
                  handleChange(
                    "revisionFrequency",
                    e.target.value as QuestionnaireState["revisionFrequency"],
                  )
                }
              >
                <option value="">Select</option>
                <option value="daily">Daily</option>
                <option value="often">Often</option>
                <option value="sometimes">Sometimes</option>
                <option value="rarely">Rarely</option>
              </select>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              What do you struggle with the most? (select all that apply)
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              {STRUGGLE_OPTIONS.map((s) => (
                <label
                  key={s}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.struggleAreas.includes(s)}
                    onChange={() => toggleStruggle(s)}
                  />
                  <span>{s}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              How do you prefer to learn new topics? *
            </label>
            <div className="space-y-2 text-sm">
              {[
                { value: "video_practice", label: "Video → Practice" },
                { value: "theory_practice", label: "Theory → Practice" },
                { value: "direct_practice", label: "Direct practice" },
                { value: "mixed", label: "Mixed" },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="radio"
                    name="learning-pref"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.learningPreference === opt.value}
                    onChange={() =>
                      handleChange(
                        "learningPreference",
                        opt.value as QuestionnaireState["learningPreference"],
                      )
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              What career are you aiming for? *
            </label>
            <div className="space-y-2 text-sm">
              {[
                "Software Developer",
                "Data Scientist",
                "Government Job",
                "Not sure",
              ].map((opt) => (
                <label
                  key={opt}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="radio"
                    name="career-goal"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.careerGoal === opt}
                    onChange={() =>
                      handleChange("careerGoal", opt as QuestionnaireState["careerGoal"])
                    }
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              How consistent are you with your studies? *
            </label>
            <div className="space-y-2 text-sm">
              {[
                { value: "very", label: "Very consistent" },
                { value: "sometimes", label: "Sometimes consistent" },
                { value: "rarely", label: "Rarely consistent" },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-800 hover:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  <input
                    type="radio"
                    name="consistency"
                    className="h-3.5 w-3.5 accent-indigo-500"
                    checked={state.consistencyLevel === opt.value}
                    onChange={() =>
                      handleChange(
                        "consistencyLevel",
                        opt.value as QuestionnaireState["consistencyLevel"],
                      )
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        )}

        <div className="flex items-center justify-between gap-4 pt-2">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {isEdit ? "Updating this will regenerate your plan." : "You can always update this later."}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prevStep}
              disabled={loading || step === 0}
              className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-900"
            >
              Back
            </button>
            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={nextStep}
                disabled={loading}
                className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Next
              </button>
            ) : (
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {loading ? "Saving..." : "Finish and generate plan"}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}

