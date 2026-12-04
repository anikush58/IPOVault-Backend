-- CreateEnum
CREATE TYPE "UserApplicationStatus" AS ENUM ('APPLIED', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "user_ipo_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" TEXT NOT NULL,
    "ipo_id" UUID NOT NULL,
    "status" "UserApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_ipo_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_ipo_applications_user_id_idx" ON "user_ipo_applications"("user_id");

-- CreateIndex
CREATE INDEX "user_ipo_applications_ipo_id_status_idx" ON "user_ipo_applications"("ipo_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "user_ipo_applications_user_id_ipo_id_key" ON "user_ipo_applications"("user_id", "ipo_id");

-- AddForeignKey
ALTER TABLE "user_ipo_applications" ADD CONSTRAINT "user_ipo_applications_ipo_id_fkey" FOREIGN KEY ("ipo_id") REFERENCES "ipos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
