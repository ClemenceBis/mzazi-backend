-- CreateEnum
CREATE TYPE "TypeResultat" AS ENUM ('LABORATOIRE', 'ECHOGRAPHIE', 'AUTRE');

-- CreateTable
CREATE TABLE "ResultatExamen" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "type" "TypeResultat" NOT NULL,
    "titre" TEXT NOT NULL,
    "dateResultat" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "conclusion" TEXT,
    "creeParUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultatExamen_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResultatExamen_dateResultat_idx" ON "ResultatExamen"("dateResultat");

-- AddForeignKey
ALTER TABLE "ResultatExamen" ADD CONSTRAINT "ResultatExamen_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultatExamen" ADD CONSTRAINT "ResultatExamen_creeParUserId_fkey" FOREIGN KEY ("creeParUserId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
