"use client";

import { FormEvent, useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CANONICAL_SUBJECTS, TOPICS_BY_SUBJECT } from "@/lib/learning-subjects";

type Q = { id: string; prompt: string; options: string[]; order: number };

const GENERAL = "General (math / science / English bank)";

export default function QuizRunner() {
  const router = useRouter();
  const [subjectMode, setSubjectMode] = useState<string>(CANONICAL_SUBJECTS[0]);
  const [topic, setTopic] = useState(
    TOPICS_BY_SUBJECT[CANONICAL_SUBJECTS[0]]?.[0] ?? "Basics",
  );
  const [generalTopic, setGeneralTopic] = useState("Math");
  const [quizId, setQuizId] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [selection, setSelection] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<"pick" | "take" | "done">("pick");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    scorePercent: number;
    newSkillLevel: string;
    aiFeedback: string;
    weakTopics: string[];
  } | null>(null);

  const topicOptions = useMemo(() => {
    if (subjectMode === GENERAL) {
      return ["Math", "Science", "English"];
    }
    return TOPICS_BY_SUBJECT[subjectMode] ?? ["Basics"];
  }, [subjectMode]);

  const onSubjectChange = useCallback((s: string) => {
    setSubjectMode(s);
    if (s === GENERAL) {
      setGeneralTopic("Math");
    } else {
      setTopic(TOPICS_BY_SUBJECT[s]?.[0] ?? "Basics");
    }
  }, []);

  async function startQuiz() {
    setError(null);
    setLoading(true);
    try {
      const isGeneral = subjectMode === GENERAL;
      const topicParam = isGeneral ? generalTopic.trim() : topic.trim();
      if (!topicParam) {
        setError("Choose a topic.");
        setLoading(false);
        return;
      }
      const qs = isGeneral
        ? `topic=${encodeURIComponent(topicParam)}`
        : `topic=${encodeURIComponent(topicParam)}&subject=${encodeURIComponent(subjectMode)}`;
      const res = await fetch(`/api/quiz?${qs}`, { credentials: "include" });
      const data = await res.json();
      if (res.status === 401) {
        setError("Please log in to take a quiz.");
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setError(data?.error || "Could not start quiz.");
        setLoading(false);
        return;
      }
      setQuizId(data.quizId);
      setTitle(data.title);
      setQuestions(data.questions ?? []);
      setSelection({});
      setPhase("take");
    } catch (e) {
      console.error(e);
      setError("Network error.");
    }
    setLoading(false);
  }

  async function submitQuiz(event: FormEvent) {
    event.preventDefault();
    if (!quizId) return;
    for (const q of questions) {
      if (selection[q.id] === undefined) {
        setError("Answer every question before submitting.");
        return;
      }
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ quizId, answers: selection }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Submit failed.");
        setLoading(false);
        return;
      }
      setResult({
        scorePercent: data.scorePercent,
        newSkillLevel: data.newSkillLevel,
        aiFeedback: typeof data.aiFeedback === "string" ? data.aiFeedback : "",
        weakTopics: data.weakTopics ?? [],
      });
      setPhase("done");
      router.refresh();
    } catch (e) {
      console.error(e);
      setError("Network error.");
    }
    setLoading(false);
  }

  if (phase === "done" && result) {
    return (
      <div className="rounded-3xl border border-zinc-200 bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-950/80">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Results</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Score:{" "}
          <span className="font-semibold text-zinc-900 dark:text-zinc-50">
            {result.scorePercent}%
          </span>
          . Updated skill level:{" "}
          <span className="font-semibold">{result.newSkillLevel}</span>.
        </p>
        {result.weakTopics.length > 0 && (
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-200">
            <span className="mr-1" aria-hidden>
              🔴
            </span>
            Weak tags: {result.weakTopics.join(", ")}.
          </p>
        )}
        <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100">
          <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
            Quiz feedback
          </div>
          <p className="mt-2 whitespace-pre-wrap">
            {result.aiFeedback || "Feedback unavailable."}
          </p>
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Next quiz difficulty weights your score (under 40% → easier pool; 40–70% → mixed; 70%+
          → harder). OpenAI refreshes your weekly plan when a key is configured.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setPhase("pick");
              setQuizId(null);
              setResult(null);
            }}
            className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
          >
            New quiz
          </button>
          <Link
            href="/dashboard"
            className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-600"
          >
            Dashboard
          </Link>
          <Link
            href="/recommendations"
            className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-600"
          >
            Recommendations
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {phase === "pick" && (
        <div className="rounded-3xl border border-zinc-200 bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-950/80">
          <label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Subject track
          </label>
          <select
            value={subjectMode}
            onChange={(e) => onSubjectChange(e.target.value)}
            className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
          >
            {CANONICAL_SUBJECTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
            <option value={GENERAL}>{GENERAL}</option>
          </select>

          <label className="mt-4 block text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Topic
          </label>
          {subjectMode === GENERAL ? (
            <input
              value={generalTopic}
              onChange={(e) => setGeneralTopic(e.target.value)}
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
          ) : (
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            >
              {topicOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={startQuiz}
              className="rounded-full bg-zinc-900 px-5 py-2 text-sm font-medium text-zinc-50 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900"
            >
              {loading ? "Loading…" : "Generate quiz"}
            </button>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            CS tracks use topic-tagged banks with EASY/MEDIUM/HARD items. The engine biases weak
            tags and your last score (simulated RL-style difficulty shift).
          </p>
        </div>
      )}

      {phase === "take" && (
        <form
          onSubmit={submitQuiz}
          className="space-y-6 rounded-3xl border border-zinc-200 bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-950/80"
        >
          {title && (
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
              <p className="text-xs text-zinc-500">Select the best answer for each question.</p>
            </div>
          )}
          <div className="space-y-6">
            {questions.map((q, i) => (
              <div key={q.id} className="rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                  {i + 1}. {q.prompt}
                </p>
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, idx) => (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 text-sm dark:border-zinc-700"
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={selection[q.id] === idx}
                        onChange={() => setSelection((s) => ({ ...s, [q.id]: idx }))}
                        className="accent-indigo-500"
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900"
          >
            {loading ? "Grading…" : "Submit answers"}
          </button>
        </form>
      )}
    </div>
  );
}
