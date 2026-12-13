-- CreateTable
CREATE TABLE "SignalementSymptome" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "dateSignalement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pertesSang" BOOLEAN NOT NULL DEFAULT false,
    "cephaleesSeveres" BOOLEAN NOT NULL DEFAULT false,
    "troublesVisuels" BOOLEAN NOT NULL DEFAULT false,
    "oedemesBrutaux" BOOLEAN NOT NULL DEFAULT false,
    "pertesEau" BOOLEAN NOT NULL DEFAULT false,
    "douleursAbdominales" BOOLEAN NOT NULL DEFAULT false,
    "mouvementsFoetauxDiminues" BOOLEAN NOT NULL DEFAULT false,
    "fievre" BOOLEAN NOT NULL DEFAULT false,
    "dyspnee" BOOLEAN NOT NULL DEFAULT false,
    "contractions" BOOLEAN NOT NULL DEFAULT false,
    "autresSymptomes" TEXT,
    "niveauAlerte" "NiveauAlerte" NOT NULL DEFAULT 'NON_EVALUE',
    "detailAlerte" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignalementSymptome_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "SignalementSymptome" ADD CONSTRAINT "SignalementSymptome_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
