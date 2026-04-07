"use client";

import { useEffect, useState } from "react";

type Workload = "TOO_EASY" | "JUST_RIGHT" | "TOO_HARD";

type ReflectionState = {
  workload: Workload | "";
  mood: number | null;
  notes: string;
};

export function ReflectionClient() {
  const [state, setState] = useState<ReflectionState>({
    workload: "",
    mood: null,
    notes: "",
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/reflection/today");
        const data = await res.json();
        if (!cancelled && data?.reflection) {
          setState({
            workload: data.reflection.workload ?? "",
            mood: data.reflection.mood ?? null,
            notes: data.reflection.notes ?? "",
          });
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave() {
    setError(null);
    setSaved(false);

    if (!state.workload || !state.mood) {
      setError("Please choose workload and mood.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/reflection/today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload: state.workload,
          mood: state.mood,
          notes: state.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not save reflection.");
        return;
      }
      setSaved(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em]">
            Today&apos;s reflection
          </div>
          <p className="mt-1 text-xs text-zinc-500">
            Tell us how today felt so we can adjust tomorrow.
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            How was today&apos;s workload?
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { value: "TOO_EASY", label: "Too easy" },
              { value: "JUST_RIGHT", label: "Just right" },
              { value: "TOO_HARD", label: "Too hard" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, workload: opt.value as Workload }))
                }
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  state.workload === opt.value
                    ? "bg-zinc-900 text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
                    : "border border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            How do you feel about studying today?
          </p>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, mood: value }))
                }
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium ${
                  state.mood === value
                    ? "bg-emerald-500 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
            Anything we should know? <span className="text-zinc-400">(optional)</span>
          </p>
          <textarea
            value={state.notes}
            onChange={(e) =>
              setState((prev) => ({ ...prev, notes: e.target.value }))
            }
            rows={2}
            className="w-full rounded-xl border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none ring-0 transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            placeholder="Example: felt tired, topics were too heavy..."
          />
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
        {saved && !error && (
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            Saved. We&apos;ll use this to tune tomorrow&apos;s plan.
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleSave}
            className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {saving ? "Saving..." : "Save reflection"}
          </button>
        </div>
      </div>
    </div>
  );
}

