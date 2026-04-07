import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromToken } from "@/lib/auth";
import QuestionnaireForm, { type QuestionnaireState } from "./QuestionnaireForm";
import { requireLearnerStep } from "@/lib/learner-flow";

export const runtime = "nodejs";

export default async function QuestionnairePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ai_coach_token")?.value;
  const authUser = getCurrentUserFromToken(token);

  if (!authUser) {
    redirect("/login");
  }

  const { redirectTo } = await requireLearnerStep(authUser.id);
  if (redirectTo === "/onboarding") {
    redirect("/onboarding");
  }

  const latest = await prisma.questionnaire.findFirst({
    where: { userId: authUser.id },
    orderBy: { createdAt: "desc" },
  });

  const initialState = (latest?.responses as Partial<QuestionnaireState> | null) ?? null;

  return <QuestionnaireForm initialState={initialState} />;
}

