-- AlterTable
ALTER TABLE "Users" ADD COLUMN "cognitoSub" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Users_cognitoSub_key" ON "Users"("cognitoSub");
