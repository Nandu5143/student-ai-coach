import { cookies } from "next/headers";
import { getCurrentUserFromToken } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import OnboardingForm from "./OnboardingForm";

export default async function OnboardingPage() {
  const token = (await cookies()).get("ai_coach_token")?.value;
  const auth = getCurrentUserFromToken(token);

  if (!auth) {
    return (
      <section className="mx-auto max-w-lg flex-1 py-10">
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          Sign in to continue
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Onboarding saves your education level and runs the learning-style MCQ detector.
        </p>
        <Link
          href="/login?next=/onboarding"
          className="mt-6 inline-flex rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Go to login
        </Link>
      </section>
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: auth.id },
    select: { name: true },
  });

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: auth.id },
    select: { onboardingDone: true },
  });

  if (profile?.onboardingDone) {
    return (
      <section className="mx-auto max-w-lg flex-1 py-10">
        <h1 className="text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          You&apos;re all set
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Onboarding is complete. Head to your dashboard or retake the questionnaire anytime.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Open dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Onboarding
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Seven multiple-choice items detect your dominant learning style (visual, reading, or
          practical). Results feed the AI explanation and video layers.
        </p>
      </div>
      <OnboardingForm initialName={user?.name} />
    </section>
  );
}
