-- CreateTable
CREATE TABLE "AppPushDevice" (
    "id" UUID NOT NULL,
    "companyUserId" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'ko',
    "appVersion" TEXT,
    "lastSuccessAt" TIMESTAMP(3),
    "lastFailureAt" TIMESTAMP(3),
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppPushDevice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AppPushDevice_token_key" ON "AppPushDevice"("token");

-- CreateIndex
CREATE INDEX "AppPushDevice_companyUserId_idx" ON "AppPushDevice"("companyUserId");

-- AddForeignKey
ALTER TABLE "AppPushDevice" ADD CONSTRAINT "AppPushDevice_companyUserId_fkey" FOREIGN KEY ("companyUserId") REFERENCES "CompanyUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
