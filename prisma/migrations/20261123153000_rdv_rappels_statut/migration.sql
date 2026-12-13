-- AlterTable
ALTER TABLE "RendezVous"
  ADD COLUMN "rappel24hEnvoye" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "rappel1hEnvoye" BOOLEAN NOT NULL DEFAULT false;

UPDATE "RendezVous"
SET "rappel24hEnvoye" = "rappelEnvoye";

ALTER TABLE "RendezVous"
  DROP COLUMN "rappelEnvoye";

CREATE INDEX "RendezVous_statut_dateRdv_idx" ON "RendezVous"("statut", "dateRdv");
