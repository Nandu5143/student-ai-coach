import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/** Guarantee a profile row exists (for users created before adaptive-learning tables). */
export async function ensureStudentProfile(userId: string) {
  await prisma.studentProfile.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function getOrCreateProfile(userId: string) {
  await ensureStudentProfile(userId);
  return prisma.studentProfile.findUniqueOrThrow({ where: { userId } });
}

export async function updateProfileFields(
  userId: string,
  data: Prisma.StudentProfileUpdateInput,
) {
  await ensureStudentProfile(userId);
  return prisma.studentProfile.update({
    where: { userId },
    data,
  });
}
