type WhyRecommendationSectionProps = {
  weakAreas: string[];
  reason: string;
  learningStyle: string;
};

function learningStyleExplanation(style: string): string {
  switch (style) {
    case "VISUAL":
      return "You tend to learn best with diagrams, videos, and other visual formats—recommendations lean that way.";
    case "READING":
      return "Written explanations and structured text usually stick with you, so we prioritize reading-friendly resources.";
    case "PRACTICAL":
      return "Hands-on practice and real examples help you most; suggestions emphasize application over pure theory.";
    default:
      return `Your profile is set to “${style}”; we tune recommendations to match that learning preference.`;
  }
}

export function WhyRecommendationSection({
  weakAreas,
  reason,
  learningStyle,
}: WhyRecommendationSectionProps) {
  return (
    <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 to-white p-5 shadow-sm dark:border-emerald-900/50 dark:from-emerald-950/35 dark:to-zinc-950/80">
      <h2 className="text-base font-semibold tracking-tight text-emerald-950 dark:text-emerald-100">
        Why this recommendation?
      </h2>

      <div className="mt-4 space-y-4 text-sm">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Weak areas we watch
          </h3>
          {weakAreas.length === 0 ? (
            <p className="mt-2 text-zinc-600 dark:text-zinc-400">
              None logged yet—take a quiz to surface topics to reinforce.
            </p>
          ) : (
            <ul className="mt-2 list-inside list-disc space-y-1 text-zinc-800 dark:text-zinc-200">
              {weakAreas.map((area) => (
                <li key={area}>{area}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Why we suggest this
          </h3>
          <p className="mt-2 leading-relaxed text-zinc-700 dark:text-zinc-300">
            {reason}
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Learning style
          </h3>
          <p className="mt-2 font-medium text-zinc-900 dark:text-zinc-100">
            {learningStyle}
          </p>
          <p className="mt-1 leading-relaxed text-zinc-600 dark:text-zinc-400">
            {learningStyleExplanation(learningStyle)}
          </p>
        </div>
      </div>
    </div>
  );
}
