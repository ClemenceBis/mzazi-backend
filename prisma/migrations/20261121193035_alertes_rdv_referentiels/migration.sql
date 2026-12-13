-- CreateEnum
CREATE TYPE "StatutRendezVous" AS ENUM ('PLANIFIE', 'CONFIRME', 'ANNULE', 'TERMINE');

-- AlterTable
ALTER TABLE "SignalementSymptome" ADD COLUMN     "dateLecture" TIMESTAMP(3),
ADD COLUMN     "lue" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "RendezVous" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "dateRdv" TIMESTAMP(3) NOT NULL,
    "motif" TEXT,
    "statut" "StatutRendezVous" NOT NULL DEFAULT 'PLANIFIE',
    "rappelEnvoye" BOOLEAN NOT NULL DEFAULT false,
    "creeParUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RendezVous_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Referentiel" (
    "id" TEXT NOT NULL,
    "cle" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "contenu" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Referentiel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentChatbot" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "chunks" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentChatbot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RendezVous_dateRdv_idx" ON "RendezVous"("dateRdv");

-- CreateIndex
CREATE UNIQUE INDEX "Referentiel_cle_key" ON "Referentiel"("cle");

-- CreateIndex
CREATE INDEX "SignalementSymptome_dateSignalement_idx" ON "SignalementSymptome"("dateSignalement");

-- AddForeignKey
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RendezVous" ADD CONSTRAINT "RendezVous_creeParUserId_fkey" FOREIGN KEY ("creeParUserId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
