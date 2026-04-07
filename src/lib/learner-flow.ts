import { prisma } from "@/lib/prisma";

export type LearnerFlowState = {
  hasProfile: boolean;
  onboardingDone: boolean;
  hasQuestionnaire: boolean;
  hasQuizAttempts: boolean;
  nextPath: "/onboarding" | "/questionnaire" | "/dashboard" | "/quiz";
};

export async function getLearnerFlowState(userId: string): Promise<LearnerFlowState> {
  const [profile, questionnaire, result] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId },
      select: { id: true, onboardingDone: true },
    }),
    prisma.questionnaire.findFirst({
      where: { userId },
      select: { id: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.result.findFirst({
      where: { userId },
      select: { id: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const hasProfile = Boolean(profile);
  const onboardingDone = Boolean(profile?.onboardingDone);
  const hasQuestionnaire = Boolean(questionnaire);
  const hasQuizAttempts = Boolean(result);

  const nextPath: LearnerFlowState["nextPath"] = !hasProfile || !onboardingDone
    ? "/onboarding"
    : !hasQuestionnaire
      ? "/questionnaire"
      : "/dashboard";

  return {
    hasProfile,
    onboardingDone,
    hasQuestionnaire,
    hasQuizAttempts,
    nextPath: hasQuizAttempts ? nextPath : (nextPath === "/dashboard" ? "/quiz" : nextPath),
  };
}

export async function requireLearnerStep(
  userId: string,
): Promise<{ redirectTo: "/onboarding" | "/questionnaire" | null; state: LearnerFlowState }> {
  const state = await getLearnerFlowState(userId);
  if (!state.hasProfile || !state.onboardingDone) return { redirectTo: "/onboarding", state };
  if (!state.hasQuestionnaire) return { redirectTo: "/questionnaire", state };
  return { redirectTo: null, state };
}

