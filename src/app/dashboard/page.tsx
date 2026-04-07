import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { getCurrentUserFromToken } from "@/lib/auth";
import { TaskListClient } from "./TaskListClient";
import { ReflectionClient } from "./ReflectionClient";
import { TinyWinClient } from "./TinyWinClient";
import { DashboardCharts } from "./DashboardCharts";
import { formatSkillLabel } from "@/lib/skill-level";
import {
  getScoreSeries,
  getTopicActivity,
  getTopWeakAreasByFrequency,
} from "@/lib/progress-analytics";
import { ensureStudentProfile } from "@/lib/student-profile";
import Link from "next/link";
import { buildAdaptiveLearningPath } from "@/lib/adaptive-engine";
import { generateDashboardLearningTip } from "@/lib/openai-content";
import { DEMO_USER_EMAIL } from "@/lib/demo-seed";
import { CoachBanner } from "./CoachBanner";
import { WhyRecommendationSection } from "./WhyRecommendationSection";
import { LearningPathVisualization } from "@/components/LearningPathVisualization";
import { TryDemoButton } from "@/components/TryDemoButton";
import {
  focusSubjectsFromProfile,
  learningSubjectsFromProfile,
} from "@/lib/learning-subjects";
import { getYouTubeVideos } from "@/lib/youtube-client";
import { buildProgressStory } from "@/lib/progress-story";
import { careerGuidanceHybrid } from "@/lib/career-guidance";
import { parseStudyPlanPayload, refreshStudyPlanRecommendation } from "@/lib/study-plan";
import { redirect } from "next/navigation";
import { requireLearnerStep } from "@/lib/learner-flow";
import type { Prisma } from "@prisma/client";

type ResultWithQuiz = Prisma.ResultGetPayload<{
  include: { quiz: { select: { title: true; topic: true } } };
}>;

type SubjectsFocus = { subjects: string[] };

function isSubjectsFocus(value: unknown): value is SubjectsFocus {
  if (typeof value !== "object" || value === null) return false;
  const maybe = value as { subjects?: unknown };
  return (
    Array.isArray(maybe.subjects) &&
    maybe.subjects.every((s) => typeof s === "string")
  );
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ai_coach_token")?.value;
  const authUser = getCurrentUserFromToken(token);

  if (!authUser) {
    return (
      <section className="flex flex-1 flex-col items-start justify-center gap-4 py-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Please log in
        </h1>
        <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          You need to be logged in to see your personalized study dashboard.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <a
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Go to login
          </a>
          <TryDemoButton />
        </div>
      </section>
    );
  }

  await ensureStudentProfile(authUser.id);

  const { redirectTo, state } = await requireLearnerStep(authUser.id);
  if (redirectTo) {
    redirect(redirectTo);
  }

  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(startOfToday.getDate() - 6);

  let assessment: Awaited<ReturnType<typeof prisma.aiAssessment.findFirst>>;
  let tasks: Awaited<ReturnType<typeof prisma.studyTask.findMany>>;
  let recentTasks: Awaited<ReturnType<typeof prisma.studyTask.findMany>>;
  let studentProfile: Awaited<ReturnType<typeof prisma.studentProfile.findUnique>>;
  let scoreSeries: Awaited<ReturnType<typeof getScoreSeries>>;
  let topicActivity: Awaited<ReturnType<typeof getTopicActivity>>;
  let recentResultsBundle: ResultWithQuiz[];
  let topWeakAreas: Awaited<ReturnType<typeof getTopWeakAreasByFrequency>>;
  let userQuizzesForPath: { topic: string }[];
  let latestStudyPlanRow: Awaited<ReturnType<typeof prisma.recommendation.findFirst>>;

  try {
    const bundle = await Promise.all([
      prisma.aiAssessment.findFirst({
        where: { userId: authUser.id },
        orderBy: { createdAt: "desc" },
      }),
      prisma.studyTask.findMany({
        where: { userId: authUser.id },
        orderBy: { date: "asc" },
        take: 5,
      }),
      prisma.studyTask.findMany({
        where: {
          userId: authUser.id,
          date: {
            gte: sevenDaysAgo,
            lt: new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000),
          },
        },
      }),
      prisma.studentProfile.findUnique({ where: { userId: authUser.id } }),
      getScoreSeries(authUser.id),
      getTopicActivity(authUser.id),
      prisma.result.findMany({
        where: { userId: authUser.id },
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { quiz: { select: { title: true, topic: true } } },
      }),
      getTopWeakAreasByFrequency(authUser.id, 3),
      prisma.quiz.findMany({
        where: { userId: authUser.id },
        select: { topic: true },
        take: 40,
      }),
      prisma.recommendation.findFirst({
        where: { userId: authUser.id, source: "study_plan" },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    [
      assessment,
      tasks,
      recentTasks,
      studentProfile,
      scoreSeries,
      topicActivity,
      recentResultsBundle,
      topWeakAreas,
      userQuizzesForPath,
      latestStudyPlanRow,
    ] = bundle;
  } catch (e) {
    console.error("[StudentAICoach:dashboard] data load failed", e);
    return (
      <section className="flex flex-1 flex-col gap-4 py-10">
        <h1 className="text-xl font-semibold text-zinc-950 dark:text-zinc-50">
          We couldn&apos;t load your dashboard
        </h1>
        <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Something went wrong while loading your data. Check the database connection and try again.
        </p>
        <Link
          href="/dashboard"
          className="inline-flex w-fit rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
        >
          Try again
        </Link>
      </section>
    );
  }

  const recentQuizRows = recentResultsBundle.slice(0, 4);
  const recentResultsForWeak = recentResultsBundle.map((r) => ({
    weakTopics: r.weakTopics,
  }));

  const weakTagSet = new Set<string>();
  for (const row of recentResultsForWeak) {
    const wt = row.weakTopics;
    if (Array.isArray(wt)) {
      wt.forEach((x) => {
        if (typeof x === "string") weakTagSet.add(x);
      });
    }
  }
  for (const w of topWeakAreas) weakTagSet.add(w.topic);
  const weakTopicTagsForPath = [...weakTagSet];

  const profileSubjectList = studentProfile
    ? [
        ...learningSubjectsFromProfile(studentProfile.learningSubjects),
        ...focusSubjectsFromProfile(studentProfile.focusSubjects),
      ]
    : [];

  const adaptivePathPreview = studentProfile
    ? buildAdaptiveLearningPath({
        skillLevel: studentProfile.skillLevel,
        learningStyle: studentProfile.learningStyle,
        weakTopicTags: weakTopicTagsForPath,
        attemptedQuizTopics: [...new Set(userQuizzesForPath.map((q) => q.topic))],
        focusSubjects: [...new Set(profileSubjectList)],
      })
    : [];

  const suggestedFocusTopic = adaptivePathPreview[0]?.title ?? null;

  const aiLearningTip = studentProfile
    ? await generateDashboardLearningTip({
        skillLevel: studentProfile.skillLevel,
        learningStyle: studentProfile.learningStyle,
        weakTopics: topWeakAreas.map((w) => w.topic),
        suggestedFocus: suggestedFocusTopic,
      })
    : null;

  const dashboardTipFallback =
    aiLearningTip ??
    (topWeakAreas.length > 0
      ? `Focus your next session on “${topWeakAreas[0].topic}”—it appears often in your weak-area log. Add OPENAI_API_KEY for richer tips.`
      : "Take a quiz to populate weak-area signals; the adaptive engine will then suggest a precise focus.");

  const focusSubjects =
    assessment && isSubjectsFocus(assessment.subjectsFocus)
      ? assessment.subjectsFocus.subjects
      : null;

  const mergedSubjectsForCareer = [
    ...new Set([
      ...profileSubjectList,
      ...(focusSubjects ?? []),
    ]),
  ];

  let progressStory: Awaited<ReturnType<typeof buildProgressStory>> | null = null;
  let careerPack: Awaited<ReturnType<typeof careerGuidanceHybrid>> | null = null;
  let recommendedVideos: Awaited<ReturnType<typeof getYouTubeVideos>> = [];
  const studyPlanPayload = parseStudyPlanPayload(latestStudyPlanRow?.payload);

  // If questionnaire is complete but study plan missing, trigger generation (non-blocking).
  if (studentProfile && !studyPlanPayload) {
    void refreshStudyPlanRecommendation(authUser.id).catch(() => {});
  }

  if (studentProfile) {
    const videoSeed =
      suggestedFocusTopic ??
      topWeakAreas[0]?.topic ??
      mergedSubjectsForCareer[0] ??
      "Java basics";
    [progressStory, careerPack, recommendedVideos] = await Promise.all([
      buildProgressStory(authUser.id),
      careerGuidanceHybrid({
        skillLevel: studentProfile.skillLevel,
        learningStyle: studentProfile.learningStyle,
        subjects: mergedSubjectsForCareer.length ? mergedSubjectsForCareer : ["Java"],
        weakAreas: topWeakAreas.map((w) => w.topic),
        careerGoal: studentProfile.careerGoal ?? null,
      }),
      getYouTubeVideos(videoSeed, studentProfile.skillLevel, 4),
    ]);
  }

  const todayTasks = tasks.filter((task) => {
    const d = new Date(task.date);
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  });

  const daysWithDone = new Set(
    recentTasks
      .filter((t) => t.status === "DONE")
      .map((t) => {
        const d = new Date(t.date);
        return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      }),
  );

  let streak = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfToday);
    d.setDate(startOfToday.getDate() - i);
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (daysWithDone.has(key)) {
      streak += 1;
    } else {
      if (i === 0) continue;
      break;
    }
  }

  const completedThisWeek = recentTasks.filter(
    (t) => t.status === "DONE",
  ).length;
  const scheduledThisWeek = recentTasks.length;

  const tinyWin =
    todayTasks.find((t) => t.status === "PENDING") ??
    todayTasks[0] ??
    null;

  const isDemoUser = authUser.email.toLowerCase() === DEMO_USER_EMAIL.toLowerCase();

  return (
    <section className="flex flex-1 flex-col gap-6 py-6">
      <CoachBanner />

      {!state.hasQuizAttempts && (
        <div className="rounded-2xl border border-dashed border-indigo-300 bg-indigo-50/80 p-4 text-sm text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-100">
          <p className="font-semibold">Take your first quiz to unlock weak-area insights</p>
          <p className="mt-1 text-xs opacity-90">
            Your questionnaire is saved—next, a quick adaptive quiz identifies weak topics so the coach can
            personalize recommendations.
          </p>
          <div className="mt-3">
            <Link
              href="/quiz"
              className="inline-flex items-center justify-center rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
            >
              Start quiz
            </Link>
          </div>
        </div>
      )}

      {isDemoUser && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          <span className="text-lg" aria-hidden>
            ✨
          </span>
          <div>
            <p className="font-semibold">Demo mode active</p>
            <p className="text-xs opacity-90">
              You&apos;re signed in as the pre-seeded demo learner (intermediate, visual style,
              sample history). Use &quot;Log out&quot; anytime to return to the real signup flow.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Your study dashboard
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Adaptive profile, quiz analytics, questionnaire insights, and daily tasks.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link
            href="/quiz"
            className="rounded-full bg-zinc-900 px-3 py-1.5 font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
          >
            Take quiz
          </Link>
          <Link
            href="/recommendations"
            className="rounded-full border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-600"
          >
            Recommendations
          </Link>
          <Link
            href="/onboarding"
            className="rounded-full border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-600"
          >
            Onboarding
          </Link>
        </div>
      </div>

      {studentProfile && profileSubjectList.length > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/90 p-4 text-sm text-blue-950 dark:border-blue-900/50 dark:bg-blue-950/35 dark:text-blue-100">
          <div className="text-xs font-semibold uppercase tracking-[0.16em]">
            Selected subjects
          </div>
          <p className="mt-2 font-medium">{profileSubjectList.join(" · ")}</p>
          <p className="mt-1 text-xs opacity-90">
            Quizzes, weak-area tagging, and the AI study plan prioritize these tracks.
          </p>
        </div>
      )}

      {studentProfile && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-100">
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Skill level (quiz-based)
            </div>
            <div className="mt-2 text-lg font-semibold">
              {formatSkillLabel(studentProfile.skillLevel)}
            </div>
            <p className="mt-2 text-xs opacity-90">
              Updated automatically after each adaptive quiz using score bands 0–40%, 40–75%,
              75–100%.
            </p>
          </div>
          <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900 dark:border-cyan-900/60 dark:bg-cyan-950/40 dark:text-cyan-100">
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Learning style (MCQ)
            </div>
            <div className="mt-2 text-lg font-semibold">{studentProfile.learningStyle}</div>
            <p className="mt-2 text-xs opacity-90">
              {studentProfile.educationLevel
                ? `Education: ${studentProfile.educationLevel}.`
                : "Finish onboarding to lock education level + refined style scores."}
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
              AI content
            </div>
            <p className="mt-2 text-xs leading-relaxed">
              POST{" "}
              <code className="rounded bg-zinc-100 px-1 text-[10px] dark:bg-zinc-900">
                /api/content/explain
              </code>{" "}
              with topic + session cookie to stream OpenAI explanations tailored to this profile.
            </p>
          </div>
        </div>
      )}

      {studentProfile && (
        <>
          <WhyRecommendationSection
            weakAreas={topWeakAreas.map((w) => w.topic)}
            reason={dashboardTipFallback}
            learningStyle={studentProfile.learningStyle}
          />
          <LearningPathVisualization
            currentLevel={studentProfile.skillLevel}
            nextTopics={adaptivePathPreview.map((t) => t.title)}
          />
        </>
      )}

      {studentProfile && studyPlanPayload && (
        <div className="rounded-3xl border border-sky-200 bg-gradient-to-br from-sky-50/95 to-white p-5 shadow-sm dark:border-sky-900/50 dark:from-sky-950/30 dark:to-zinc-950/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-800 dark:text-sky-200">
              AI study plan
            </div>
            <span className="rounded-full bg-sky-100/80 px-2 py-0.5 text-[10px] font-medium text-sky-950 dark:bg-sky-950/40 dark:text-sky-100">
              Refreshes after onboarding & each quiz
            </span>
          </div>
          <p className="mt-1 text-sm text-sky-950/85 dark:text-sky-100/85">{studyPlanPayload.summary}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {studyPlanPayload.days.slice(0, 7).map((d) => (
              <div
                key={d.day}
                className="rounded-2xl border border-sky-100 bg-white/80 p-3 text-sm dark:border-sky-900/40 dark:bg-zinc-950/60"
              >
                <div className="text-xs font-semibold text-sky-900 dark:text-sky-100">
                  Day {d.day}: {d.title}
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {d.tasks.map((t, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="shrink-0 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                        {t.type}
                      </span>
                      <span>{t.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {studentProfile && !studyPlanPayload && (
        <div className="rounded-3xl border border-dashed border-sky-300 bg-sky-50/80 p-5 text-sm text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-800 dark:text-sky-200">
            AI study plan
          </div>
          <p className="mt-2">
            {process.env.OPENAI_API_KEY
              ? "Generating your personalized 5–7 day plan now… refresh in a moment."
              : "Add OPENAI_API_KEY to generate your personalized plan. Until then, you can start with a quiz + tasks."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link
              href="/recommendations"
              className="rounded-full border border-sky-300 px-3 py-1.5 font-medium dark:border-sky-900/60"
            >
              View recommendations
            </Link>
            <Link
              href="/quiz"
              className="rounded-full bg-zinc-900 px-3 py-1.5 font-medium text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900"
            >
              Take a quiz
            </Link>
          </div>
        </div>
      )}

      {studentProfile && (
        <div className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50/90 to-white p-5 shadow-sm dark:border-rose-900/45 dark:from-rose-950/25 dark:to-zinc-950/80">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-800 dark:text-rose-200">
            Recommended videos
          </div>
          <p className="mt-1 text-sm text-rose-950/80 dark:text-rose-100/80">
            YouTube search biased to your skill tier
            {process.env.YOUTUBE_API_KEY ? "" : " — add YOUTUBE_API_KEY in .env for live results."}
          </p>
          {recommendedVideos.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
              No videos loaded yet. Add a valid YouTube Data API key, or check your network and quota.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recommendedVideos.map((v) => (
                <a
                  key={v.id}
                  href={v.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-sm transition hover:border-rose-300 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  {v.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.thumbnailUrl}
                      alt=""
                      className="aspect-video w-full object-cover opacity-90 transition group-hover:opacity-100"
                    />
                  ) : (
                    <div className="aspect-video w-full bg-rose-100 dark:bg-zinc-800" />
                  )}
                  <div className="p-2 text-xs font-medium text-zinc-900 line-clamp-2 dark:text-zinc-100">
                    {v.title}
                  </div>
                  <div className="px-2 pb-2 text-[10px] text-zinc-500">{v.channelTitle}</div>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {progressStory && studentProfile && (
        <div className="rounded-3xl border border-lime-200 bg-gradient-to-br from-lime-50/80 to-white p-5 shadow-sm dark:border-lime-900/40 dark:from-lime-950/20 dark:to-zinc-950/80">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-lime-900 dark:text-lime-200">
            Progress story
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-lime-100 bg-white/80 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Trend
              </div>
              <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {progressStory.improvementTrend === "up"
                  ? "🟢 Up"
                  : progressStory.improvementTrend === "down"
                    ? "🔴 Down"
                    : "🟡 Flat"}
              </p>
            </div>
            <div className="rounded-2xl border border-lime-100 bg-white/80 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Average score
              </div>
              <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {progressStory.attempts > 0 ? `${progressStory.averageScore}%` : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-lime-100 bg-white/80 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Strengths
              </div>
              <ul className="mt-1 list-inside list-disc text-xs text-zinc-700 dark:text-zinc-300">
                {progressStory.strengths.length === 0 ? (
                  <li>Log more quizzes</li>
                ) : (
                  progressStory.strengths.map((s) => <li key={s}>{s}</li>)
                )}
              </ul>
            </div>
            <div className="rounded-2xl border border-lime-100 bg-white/80 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/60">
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Weaknesses
              </div>
              <ul className="mt-1 list-inside list-disc text-xs text-zinc-700 dark:text-zinc-300">
                {progressStory.weaknesses.length === 0 ? (
                  <li>No persistent tags</li>
                ) : (
                  progressStory.weaknesses.map((s) => <li key={s}>{s}</li>)
                )}
              </ul>
            </div>
          </div>
        </div>
      )}

      {careerPack && studentProfile && (
        <div className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-white p-5 shadow-sm dark:border-amber-900/45 dark:from-amber-950/25 dark:to-zinc-950/80">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-900 dark:text-amber-200">
            Career suggestions
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div>
              <div className="text-[11px] font-medium text-zinc-500">Rule-based</div>
              <ul className="mt-2 space-y-2 text-sm">
                {careerPack.rules.map((r) => (
                  <li
                    key={r.title}
                    className="flex gap-2 rounded-xl border border-zinc-100 bg-white/70 p-2 dark:border-zinc-800 dark:bg-zinc-950/50"
                  >
                    <span aria-hidden>
                      {r.badge === "strong" ? "🟢" : r.badge === "improvement" ? "🟡" : "🔴"}
                    </span>
                    <span>
                      <span className="font-medium text-zinc-900 dark:text-zinc-50">{r.title}</span>
                      <span className="mt-0.5 block text-xs text-zinc-600 dark:text-zinc-400">
                        {r.detail}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-100 bg-white/75 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-950/50">
              <div className="text-[11px] font-medium text-zinc-500">AI career narrative</div>
              {careerPack.ai ? (
                <>
                  <p className="mt-2 font-semibold text-zinc-900 dark:text-zinc-50">
                    {careerPack.ai.headline}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {careerPack.ai.summary}
                  </p>
                  <ul className="mt-2 list-inside list-disc text-xs text-zinc-700 dark:text-zinc-300">
                    {careerPack.ai.roles.map((role) => (
                      <li key={role}>{role}</li>
                    ))}
                  </ul>
                  {careerPack.ai.requiredSkills && careerPack.ai.requiredSkills.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11px] font-medium text-zinc-500">Skills to build</div>
                      <ul className="mt-1 list-inside list-disc text-xs text-zinc-700 dark:text-zinc-300">
                        {careerPack.ai.requiredSkills.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {careerPack.ai.improvementPath && careerPack.ai.improvementPath.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11px] font-medium text-zinc-500">Improvement path</div>
                      <ol className="mt-1 list-inside list-decimal text-xs text-zinc-700 dark:text-zinc-300">
                        {careerPack.ai.improvementPath.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-2 text-xs text-zinc-500">
                  Add OPENAI_API_KEY for a personalized career paragraph.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <DashboardCharts scoreSeries={scoreSeries} topicActivity={topicActivity} />

      {studentProfile && (
        <div className="rounded-3xl border border-fuchsia-200 bg-gradient-to-br from-fuchsia-50/90 to-white p-5 shadow-sm dark:border-fuchsia-900/50 dark:from-fuchsia-950/30 dark:to-zinc-950/80">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-800 dark:text-fuchsia-200">
            AI insights
          </div>
          <p className="mt-1 text-sm text-fuchsia-950/80 dark:text-fuchsia-100/80">
            Weak-area detector + adaptive path preview (same engine as recommendations).
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Top weak areas
              </div>
              <ul className="mt-2 space-y-1 text-sm text-zinc-800 dark:text-zinc-200">
                {topWeakAreas.length === 0 ? (
                  <li className="text-zinc-500">
                    No weak areas yet — take a quiz to unlock insights.
                  </li>
                ) : (
                  topWeakAreas.map((w) => (
                    <li key={w.topic}>
                      <span className="mr-1" aria-hidden>
                        🔴
                      </span>
                      <span className="font-medium">{w.topic}</span>
                      <span className="text-xs text-zinc-500"> · {w.count} signals</span>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Suggested focus
              </div>
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {suggestedFocusTopic ?? "Complete a quiz to unlock targeting"}
              </p>
              {adaptivePathPreview[0]?.reason && (
                <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {adaptivePathPreview[0].reason}
                </p>
              )}
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                Learning tip
              </div>
              <p className="mt-2 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                {dashboardTipFallback}
              </p>
            </div>
            {recentQuizRows[0]?.aiFeedback && (
              <div className="md:col-span-3">
                <div className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
                  Latest AI quiz feedback
                </div>
                <p className="mt-2 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {recentQuizRows[0].aiFeedback}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {recentQuizRows.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
            Recent quizzes
          </div>
          <ul className="mt-3 space-y-2">
            {recentQuizRows.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-100 pb-2 last:border-0 dark:border-zinc-800"
              >
                <span className="font-medium">{r.quiz.topic}</span>
                <span className="text-xs text-zinc-500">
                  {r.scorePercent}% · {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {assessment ? (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100">
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Support level
            </div>
            <div className="mt-2 text-lg font-semibold">
              {assessment.level === "LOW"
                ? "High support needed"
                : assessment.level === "MEDIUM"
                  ? "Medium support"
                  : "Independent learner"}
            </div>
            <p className="mt-2 text-xs text-amber-900/80 dark:text-amber-100/80">
              {assessment.levelExplanation ??
                "Based on your questionnaire, we estimate how much structure and guidance you need right now."}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-100">
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Learning style
            </div>
            <div className="mt-2 text-lg font-semibold capitalize">
              {assessment.learningStyle.replace(/_/g, " ")}
            </div>
            <p className="mt-2 text-xs text-sky-900/80 dark:text-sky-100/80">
              {assessment.learningStyleExplanation ??
                "We&apos;ll prioritize this style when recommending how to study each topic."}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-100">
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">
              Focus subjects
            </div>
            <div className="mt-2 text-sm">
              {focusSubjects && focusSubjects.length > 0
                ? focusSubjects.join(", ")
                : "General improvement across all subjects"}
            </div>
            <p className="mt-2 text-xs text-emerald-900/80 dark:text-emerald-100/80">
              {assessment.subjectsExplanation ??
                "These are the subjects we&apos;ll work on first."}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/70 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
          We haven&apos;t generated a plan for you yet. Please fill out the questionnaire to
          get your personalized study plan.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
          <div className="text-xs font-semibold uppercase tracking-[0.16em]">
            Daily streak
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {streak}
            <span className="ml-1 text-xs font-normal text-zinc-500">
              {streak === 1 ? "day" : "days"}
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Days in the last week where you completed at least one task.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-4 text-sm text-zinc-700 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/80 dark:text-zinc-200">
          <div className="text-xs font-semibold uppercase tracking-[0.16em]">
            This week
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {completedThisWeek}/{scheduledThisWeek || 1}
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Tasks completed in the last 7 days out of all scheduled tasks.
          </p>
        </div>
      </div>

      <ReflectionClient />

      <TinyWinClient
        task={
          tinyWin
            ? {
                id: tinyWin.id,
                subject: tinyWin.subject,
                topic: tinyWin.topic,
                status: tinyWin.status,
              }
            : null
        }
      />

      <TaskListClient
        initialTasks={todayTasks.map((t) => ({
          id: t.id,
          subject: t.subject,
          topic: t.topic,
          type: t.type,
          status: t.status,
        }))}
        dateLabel={today.toLocaleDateString()}
      />
    </section>
  );
}

