-- CreateEnum
CREATE TYPE "QuestionDifficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- AlterEnum
ALTER TYPE "ProgressKind" ADD VALUE 'RL_DECISION';

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'MEDIUM';

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN     "subject" TEXT;

-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "learningSubjects" JSONB;
