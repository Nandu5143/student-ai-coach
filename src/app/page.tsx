export default function Home() {
  return (
    <section className="grid flex-1 gap-10 py-10 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-center">
      <div className="space-y-6">
        <p className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium uppercase tracking-wide text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-900/60">
          AI-powered learning companion
        </p>
        <h1 className="text-balance text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl">
          Discover{" "}
          <span className="bg-gradient-to-tr from-indigo-500 via-sky-500 to-emerald-400 bg-clip-text text-transparent">
            what to study
          </span>
          , when and how.
        </h1>
        <p className="max-w-xl text-balance text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
          Student AI Coach asks you a smart questionnaire, understands your
          level, learning style, and goals, then builds a simple daily plan you
          can actually follow. No more confusion about where to start.
        </p>

        <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center">
          <a
            href="/questionnaire"
            className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-6 py-2.5 text-sm font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Start your assessment
          </a>
          <a
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-6 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            View sample dashboard
          </a>
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 dark:bg-zinc-900">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Daily progress tracking
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 dark:bg-zinc-900">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            Personalized by subject & level
          </span>
        </div>
      </div>

      <div className="relative hidden rounded-3xl border border-dashed border-zinc-300 bg-white/70 p-6 text-xs text-zinc-600 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300 md:block">
        <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
          Preview · Student Dashboard
        </div>
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-tr from-indigo-500 via-sky-500 to-emerald-400 p-4 text-sm text-white shadow-sm">
            <div className="text-xs opacity-80">Today&apos;s focus</div>
            <div className="mt-1 text-base font-semibold">
              Algebra practice · 45 min
            </div>
            <p className="mt-2 text-xs opacity-90">
              Based on your answers, we&apos;re building confidence in core
              problem-solving before moving to advanced topics.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-[11px]">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="text-[10px] text-zinc-500">Category</div>
              <div className="mt-1 text-xs font-semibold text-amber-600 dark:text-amber-300">
                Medium support
              </div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="text-[10px] text-zinc-500">Style</div>
              <div className="mt-1 text-xs font-semibold">Video + practice</div>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
              <div className="text-[10px] text-zinc-500">Streak</div>
              <div className="mt-1 text-xs font-semibold">3 days</div>
            </div>
          </div>

          <div className="space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Tasks for today</span>
              <span className="text-zinc-400">2/5 done</span>
            </div>
            <div className="space-y-1.5">
              {["Math · Algebra basics", "Physics · Kinematics recap", "English · 20 min reading"].map(
                (task, idx) => (
                  <div
                    key={task}
                    className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <span
                      className={`inline-flex h-3 w-3 items-center justify-center rounded-full border ${
                        idx < 2
                          ? "border-emerald-500 bg-emerald-500"
                          : "border-zinc-400"
                      }`}
                    />
                    <span className="truncate">{task}</span>
                  </div>
                ),
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
