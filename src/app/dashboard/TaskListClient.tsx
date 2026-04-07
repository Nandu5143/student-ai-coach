"use client";

import { useState } from "react";

type Task = {
  id: string;
  subject: string;
  topic: string;
  type: string;
  status: "PENDING" | "DONE" | "SKIPPED";
};

export function TaskListClient(props: { initialTasks: Task[]; dateLabel: string }) {
  const [tasks, setTasks] = useState<Task[]>(props.initialTasks);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const completedCount = tasks.filter((t) => t.status === "DONE").length;
  const totalCount = tasks.length;

  async function updateStatus(id: string, status: Task["status"]) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/tasks/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) return;

      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status } : t)),
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="mt-2 space-y-3 rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Today&apos;s tasks</h2>
          {totalCount > 0 && (
            <p className="text-xs text-zinc-500">
              {completedCount}/{totalCount} completed
            </p>
          )}
        </div>
        <span className="text-xs text-zinc-500">{props.dateLabel}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="text-xs text-zinc-500">
          No tasks scheduled for today yet. After you fill the questionnaire, we&apos;ll start
          generating a small daily list.
        </p>
      ) : (
        <ul className="space-y-2 text-sm">
          {tasks.map((task) => (
            <li
              key={task.id}
              className="flex items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/70"
            >
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                  {task.subject}
                </div>
                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  {task.topic}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full bg-zinc-900 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900 sm:inline">
                  {task.type.toLowerCase()}
                </span>
                <button
                  type="button"
                  disabled={updatingId === task.id}
                  onClick={() =>
                    updateStatus(
                      task.id,
                      task.status === "DONE" ? "PENDING" : "DONE",
                    )
                  }
                  className={`inline-flex items-center justify-center rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide ${
                    task.status === "DONE"
                      ? "bg-emerald-600 text-emerald-50 hover:bg-emerald-700"
                      : "bg-zinc-900 text-zinc-50 hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  } disabled:cursor-not-allowed disabled:opacity-70`}
                >
                  {task.status === "DONE" ? "Done" : "Mark done"}
                </button>
                {task.status !== "SKIPPED" && (
                  <button
                    type="button"
                    disabled={updatingId === task.id}
                    onClick={() => updateStatus(task.id, "SKIPPED")}
                    className="hidden text-[10px] font-medium text-zinc-500 underline-offset-2 hover:underline sm:inline"
                  >
                    Skip
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

