"use client";

import { useState } from "react";

type TinyTask = {
  id: string;
  subject: string;
  topic: string;
  status: "PENDING" | "DONE" | "SKIPPED";
};

export function TinyWinClient(props: { task: TinyTask | null }) {
  const [task, setTask] = useState<TinyTask | null>(props.task);
  const [saving, setSaving] = useState(false);

  if (!task) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
        <div className="text-xs font-semibold uppercase tracking-[0.16em]">
          Today&apos;s tiny win
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Once you have tasks scheduled for today, we&apos;ll highlight one
          simple win here to keep your streak alive.
        </p>
      </div>
    );
  }

  async function markDone() {
    if (!task || task.status === "DONE") return;
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DONE" }),
      });
      if (!res.ok) return;
      setTask((prev) => (prev ? { ...prev, status: "DONE" } : prev));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-indigo-900 shadow-sm dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-100">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em]">
            Today&apos;s tiny win
          </div>
          <p className="mt-1 text-xs text-indigo-900/80 dark:text-indigo-100/80">
            Do just this one thing to keep your momentum.
          </p>
        </div>
      </div>

      <div className="mt-3 rounded-xl bg-white/80 p-3 text-xs text-zinc-800 shadow-sm dark:bg-zinc-950/70 dark:text-zinc-100">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
          {task.subject}
        </div>
        <div className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-50">
          {task.topic}
        </div>
      </div>

      <button
        type="button"
        onClick={markDone}
        disabled={saving || task.status === "DONE"}
        className="mt-3 inline-flex w-full items-center justify-center rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-50 shadow-sm transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-70 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
      >
        {task.status === "DONE"
          ? "Tiny win completed"
          : saving
            ? "Marking..."
            : "Mark tiny win done"}
      </button>
    </div>
  );
}

