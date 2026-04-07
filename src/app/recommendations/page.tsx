import { cookies } from "next/headers";
import { getCurrentUserFromToken } from "@/lib/auth";
import Link from "next/link";
import RecommendationsClient from "./RecommendationsClient";
import { redirect } from "next/navigation";
import { requireLearnerStep } from "@/lib/learner-flow";

export default async function RecommendationsPage() {
  const token = (await cookies()).get("ai_coach_token")?.value;
  const auth = getCurrentUserFromToken(token);

  if (!auth) {
    return (
      <section className="mx-auto max-w-lg flex-1 py-10">
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">Recommendations</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Log in to see your adaptive path, AI narrative, and filtered YouTube results.
        </p>
        <Link
          href="/login?next=/recommendations"
          className="mt-6 inline-flex rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Log in
        </Link>
      </section>
    );
  }

  const { redirectTo } = await requireLearnerStep(auth.id);
  if (redirectTo) {
    redirect(redirectTo);
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Recommendations
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          GET <code className="rounded bg-zinc-100 px-1 text-xs dark:bg-zinc-900">/api/recommendations</code>{" "}
          blends rules, weak topics from recent quizzes, and optional OpenAI copy.
        </p>
      </div>
      <div className="rounded-3xl border border-zinc-200 bg-white/80 p-6 dark:border-zinc-800 dark:bg-zinc-950/80">
        <RecommendationsClient />
      </div>
    </section>
  );
}
