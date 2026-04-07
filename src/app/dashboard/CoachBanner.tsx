export function CoachBanner() {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-gradient-to-br from-zinc-50 to-zinc-100/80 px-5 py-6 shadow-sm dark:border-zinc-800 dark:from-zinc-900/80 dark:to-zinc-950/80">
      <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        Your AI Learning Coach
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
        Adapts to your learning style, tracks your progress, and guides you
        step-by-step.
      </p>
    </div>
  );
}
