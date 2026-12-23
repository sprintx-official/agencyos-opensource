-- AlterTable
ALTER TABLE "shifts" ALTER COLUMN "graceMinutes" DROP NOT NULL,
ALTER COLUMN "graceMinutes" DROP DEFAULT;

-- CreateTable
CREATE TABLE "policy_versions" (
    "id" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "changes" JSONB NOT NULL,
    "previous" JSONB NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" TEXT,

    CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "policy_versions_effectiveFrom_createdAt_idx" ON "policy_versions"("effectiveFrom", "createdAt");

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
