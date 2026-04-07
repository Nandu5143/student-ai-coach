import type { SkillLevel } from "@prisma/client";
import { formatSkillLabel } from "@/lib/skill-level";

type LearningPathVisualizationProps = {
  currentLevel: SkillLevel;
  nextTopics: string[];
};

const LEVEL_ORDER: SkillLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

export function LearningPathVisualization({
  currentLevel,
  nextTopics,
}: LearningPathVisualizationProps) {
  const currentIndex = LEVEL_ORDER.indexOf(currentLevel);

  return (
    <div className="rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/90 to-white p-5 shadow-sm dark:border-indigo-900/50 dark:from-indigo-950/35 dark:to-zinc-950/80">
      <h2 className="text-base font-semibold tracking-tight text-indigo-950 dark:text-indigo-100">
        Your learning path
      </h2>
      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
        Skill tiers from quizzes—each stage unlocks deeper practice.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
        {LEVEL_ORDER.map((level, i) => {
          const isCurrent = level === currentLevel;
          const isPast = currentIndex >= 0 && i < currentIndex;
          return (
            <div key={level} className="flex items-center gap-2 sm:gap-3">
              {i > 0 && (
                <span
                  className={
                    isPast || isCurrent
                      ? "text-indigo-400 dark:text-indigo-500"
                      : "text-zinc-300 dark:text-zinc-600"
                  }
                  aria-hidden
                >
                  →
                </span>
              )}
              <div
                className={
                  isCurrent
                    ? "rounded-xl border-2 border-indigo-600 bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-md dark:border-indigo-400 dark:bg-indigo-500"
                    : isPast
                      ? "rounded-xl border border-indigo-200 bg-indigo-100/80 px-3 py-2 text-sm font-medium text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-100"
                      : "rounded-xl border border-zinc-200 bg-white/60 px-3 py-2 text-sm font-medium text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900/40 dark:text-zinc-400"
                }
              >
                {formatSkillLabel(level)}
                {isCurrent && (
                  <span className="ml-2 text-[10px] font-normal uppercase tracking-wide opacity-90">
                    You are here
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 border-t border-indigo-100 pt-4 dark:border-indigo-900/40">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          Suggested next topics
        </h3>
        {nextTopics.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Complete a quiz or add weak-area signals to populate your queue.
          </p>
        ) : (
          <ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-zinc-800 dark:text-zinc-200">
            {nextTopics.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
