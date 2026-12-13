-- CreateEnum
CREATE TYPE "Presentation" AS ENUM ('CEPHALIQUE', 'SIEGE', 'TRANSVERSE');

-- CreateEnum
CREATE TYPE "ResultatTest" AS ENUM ('NEGATIF', 'POSITIF', 'NON_TESTE');

-- CreateEnum
CREATE TYPE "Accessibilite" AS ENUM ('ACCESSIBLE', 'NON_ACCESSIBLE', 'NON_EVALUE');

-- CreateEnum
CREATE TYPE "DecisionCentre" AS ENUM ('CPN_NORMALE', 'REFEREE');

-- CreateEnum
CREATE TYPE "ModeAccouchement" AS ENUM ('EUTOCIQUE', 'DYSTOCIQUE', 'CESARIENNE');

-- CreateEnum
CREATE TYPE "StatutNouveauNe" AS ENUM ('VIVANT', 'MORT_NE', 'DECES_AVANT_24H');

-- CreateEnum
CREATE TYPE "NiveauAlerte" AS ENUM ('ROUGE', 'ORANGE', 'VERT', 'NON_EVALUE');

-- AlterTable
ALTER TABLE "Grossesse" ADD COLUMN     "motifConsultationInitiale" TEXT;

-- AlterTable
ALTER TABLE "Medecin" ADD COLUMN     "aireSante" TEXT,
ADD COLUMN     "formationSanitaire" TEXT,
ADD COLUMN     "zoneSante" TEXT;

-- AlterTable
ALTER TABLE "ParametreGrossesse" ADD COLUMN     "albuminurie" "ResultatTest" NOT NULL DEFAULT 'NON_TESTE',
ADD COLUMN     "bassinPromontoire" "Accessibilite" NOT NULL DEFAULT 'NON_EVALUE',
ADD COLUMN     "bcf" TEXT,
ADD COLUMN     "contractions" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "decisionCentre" "DecisionCentre",
ADD COLUMN     "glycosurie" "ResultatTest" NOT NULL DEFAULT 'NON_TESTE',
ADD COLUMN     "mictalgie" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "moisSemainesAccomplis" TEXT,
ADD COLUMN     "niveauAlerte" "NiveauAlerte" NOT NULL DEFAULT 'NON_EVALUE',
ADD COLUMN     "oedemes" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pertesEau" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pertesPus" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pertesSang" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "presentation" "Presentation",
ADD COLUMN     "raisonReference" TEXT,
ADD COLUMN     "traitementObservation" TEXT;

-- AlterTable
ALTER TABLE "Patiente" ADD COLUMN     "etatCivil" TEXT,
ADD COLUMN     "nomPartenaire" TEXT,
ADD COLUMN     "occupation" TEXT,
ADD COLUMN     "taille" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "AntecedentsMedicaux" (
    "id" TEXT NOT NULL,
    "patienteId" TEXT NOT NULL,
    "tuberculose" BOOLEAN NOT NULL DEFAULT false,
    "hypertension" BOOLEAN NOT NULL DEFAULT false,
    "pathologieCardiaque" BOOLEAN NOT NULL DEFAULT false,
    "diabete" BOOLEAN NOT NULL DEFAULT false,
    "hemoglobinopathie" BOOLEAN NOT NULL DEFAULT false,
    "mutilationGenitale" BOOLEAN NOT NULL DEFAULT false,
    "istVihSida" "ResultatTest" NOT NULL DEFAULT 'NON_TESTE',
    "autresProblemes" TEXT,
    "cesarienne" BOOLEAN NOT NULL DEFAULT false,
    "cerclage" BOOLEAN NOT NULL DEFAULT false,
    "fibromeUterin" BOOLEAN NOT NULL DEFAULT false,
    "fractureBassin" BOOLEAN NOT NULL DEFAULT false,
    "parite" INTEGER,
    "gestite" INTEGER,
    "enfantsVivants" INTEGER,
    "nombreAvortements" INTEGER,
    "avortement1erTrimestre" BOOLEAN NOT NULL DEFAULT false,
    "primipareAgeRisque" BOOLEAN NOT NULL DEFAULT false,
    "dateDernierAccouchement" TIMESTAMP(3),
    "intervalleMoins2Ans" BOOLEAN NOT NULL DEFAULT false,
    "dystocieDernierAccouchement" BOOLEAN NOT NULL DEFAULT false,
    "poidsNaissancePlusEleveKg" DOUBLE PRECISION,
    "dernierEnfantPremature" BOOLEAN NOT NULL DEFAULT false,
    "dernierEnfantPostMature" BOOLEAN NOT NULL DEFAULT false,
    "dernierEnfantMortNe" BOOLEAN NOT NULL DEFAULT false,
    "dernierEnfantDecesAvant7Jours" BOOLEAN NOT NULL DEFAULT false,
    "complicationsPostPartum" TEXT,
    "traitementSterilite" TEXT,
    "dateMiseAJour" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AntecedentsMedicaux_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MesurePreventive" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "vat1Date" TIMESTAMP(3),
    "vat2Date" TIMESTAMP(3),
    "vat3Date" TIMESTAMP(3),
    "vat4Date" TIMESTAMP(3),
    "vat5Date" TIMESTAMP(3),
    "sp1Date" TIMESTAMP(3),
    "sp2Date" TIMESTAMP(3),
    "sp3Date" TIMESTAMP(3),
    "sp3PourVihDate" TIMESTAMP(3),
    "dortSousMoustiquaire" BOOLEAN NOT NULL DEFAULT false,
    "supplementationFer" TEXT,
    "vermifugeDate" TIMESTAMP(3),
    "cdvFait" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "MesurePreventive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Accouchement" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "dateAccouchement" TIMESTAMP(3),
    "lieu" TEXT,
    "modeAccouchement" "ModeAccouchement",
    "poidsEnfantKg" DOUBLE PRECISION,
    "sexeEnfant" TEXT,
    "apgar" TEXT,
    "statutNouveauNe" "StatutNouveauNe" NOT NULL DEFAULT 'VIVANT',
    "polio1" BOOLEAN NOT NULL DEFAULT false,
    "bcg" BOOLEAN NOT NULL DEFAULT false,
    "nevirapineCotrimoxazolePVV" TEXT,
    "complicationAccouchement" TEXT,
    "reanimationNouveauNe" BOOLEAN NOT NULL DEFAULT false,
    "complicationPostPartum" TEXT,
    "allaitementExclusifDansHeure" BOOLEAN NOT NULL DEFAULT false,
    "rdvCpon" TIMESTAMP(3),
    "planificationFamiliale" TEXT,
    "ferEtVitamineAMere" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Accouchement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SuiviMaternite" (
    "id" TEXT NOT NULL,
    "accouchementId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "examenPhysique" TEXT,
    "examensParacliniques" TEXT,
    "observations" TEXT,
    "conclusion" TEXT,
    "decision" TEXT,

    CONSTRAINT "SuiviMaternite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AntecedentsMedicaux_patienteId_key" ON "AntecedentsMedicaux"("patienteId");

-- CreateIndex
CREATE UNIQUE INDEX "MesurePreventive_grossesseId_key" ON "MesurePreventive"("grossesseId");

-- CreateIndex
CREATE UNIQUE INDEX "Accouchement_grossesseId_key" ON "Accouchement"("grossesseId");

-- CreateIndex
CREATE UNIQUE INDEX "SuiviMaternite_accouchementId_key" ON "SuiviMaternite"("accouchementId");

-- AddForeignKey
ALTER TABLE "AntecedentsMedicaux" ADD CONSTRAINT "AntecedentsMedicaux_patienteId_fkey" FOREIGN KEY ("patienteId") REFERENCES "Patiente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MesurePreventive" ADD CONSTRAINT "MesurePreventive_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Accouchement" ADD CONSTRAINT "Accouchement_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SuiviMaternite" ADD CONSTRAINT "SuiviMaternite_accouchementId_fkey" FOREIGN KEY ("accouchementId") REFERENCES "Accouchement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
