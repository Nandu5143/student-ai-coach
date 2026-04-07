-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "careerGoal" TEXT,
ADD COLUMN     "confidenceMap" JSONB,
ADD COLUMN     "consistencyLevel" TEXT,
ADD COLUMN     "goal" TEXT,
ADD COLUMN     "learningPreference" TEXT,
ADD COLUMN     "revisionFrequency" TEXT,
ADD COLUMN     "struggleAreas" JSONB,
ADD COLUMN     "studyHours" TEXT;
