-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'MEDECIN', 'PATIENTE');

-- CreateEnum
CREATE TYPE "StatutValidation" AS ENUM ('EN_ATTENTE', 'VALIDE', 'REJETE');

-- CreateEnum
CREATE TYPE "StatutGrossesse" AS ENUM ('EN_COURS', 'TERMINEE', 'INTERROMPUE');

-- CreateEnum
CREATE TYPE "StatutLiaison" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "Utilisateur" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Utilisateur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Medecin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "specialite" TEXT NOT NULL,
    "numeroOrdre" TEXT NOT NULL,
    "telephone" TEXT,
    "statutValidation" "StatutValidation" NOT NULL DEFAULT 'EN_ATTENTE',
    "valideParAdminId" TEXT,
    "dateValidation" TIMESTAMP(3),
    "dateInscription" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Medecin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Patiente" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "dateNaissance" TIMESTAMP(3) NOT NULL,
    "telephone" TEXT,
    "adresse" TEXT,
    "groupeSanguin" TEXT,

    CONSTRAINT "Patiente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grossesse" (
    "id" TEXT NOT NULL,
    "patienteId" TEXT NOT NULL,
    "ddr" TIMESTAMP(3) NOT NULL,
    "dpa" TIMESTAMP(3) NOT NULL,
    "statut" "StatutGrossesse" NOT NULL DEFAULT 'EN_COURS',
    "dateDebutSuivi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Grossesse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ParametreGrossesse" (
    "id" TEXT NOT NULL,
    "grossesseId" TEXT NOT NULL,
    "dateMesure" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "poids" DOUBLE PRECISION,
    "tensionSystolique" INTEGER,
    "tensionDiastolique" INTEGER,
    "glycemie" DOUBLE PRECISION,
    "hauteurUterine" DOUBLE PRECISION,
    "mouvementsFoetaux" TEXT,
    "notes" TEXT,
    "saisiParUserId" TEXT NOT NULL,

    CONSTRAINT "ParametreGrossesse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Liaison" (
    "id" TEXT NOT NULL,
    "medecinId" TEXT NOT NULL,
    "patienteId" TEXT NOT NULL,
    "codeInvitationId" TEXT,
    "statut" "StatutLiaison" NOT NULL DEFAULT 'ACTIVE',
    "dateLiaison" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Liaison_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodeInvitation" (
    "id" TEXT NOT NULL,
    "medecinId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateExpiration" TIMESTAMP(3) NOT NULL,
    "utilise" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "CodeInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Utilisateur_email_key" ON "Utilisateur"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Medecin_userId_key" ON "Medecin"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Medecin_numeroOrdre_key" ON "Medecin"("numeroOrdre");

-- CreateIndex
CREATE UNIQUE INDEX "Patiente_userId_key" ON "Patiente"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Liaison_codeInvitationId_key" ON "Liaison"("codeInvitationId");

-- CreateIndex
CREATE UNIQUE INDEX "Liaison_medecinId_patienteId_key" ON "Liaison"("medecinId", "patienteId");

-- CreateIndex
CREATE UNIQUE INDEX "CodeInvitation_code_key" ON "CodeInvitation"("code");

-- AddForeignKey
ALTER TABLE "Medecin" ADD CONSTRAINT "Medecin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Medecin" ADD CONSTRAINT "Medecin_valideParAdminId_fkey" FOREIGN KEY ("valideParAdminId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patiente" ADD CONSTRAINT "Patiente_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grossesse" ADD CONSTRAINT "Grossesse_patienteId_fkey" FOREIGN KEY ("patienteId") REFERENCES "Patiente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParametreGrossesse" ADD CONSTRAINT "ParametreGrossesse_grossesseId_fkey" FOREIGN KEY ("grossesseId") REFERENCES "Grossesse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ParametreGrossesse" ADD CONSTRAINT "ParametreGrossesse_saisiParUserId_fkey" FOREIGN KEY ("saisiParUserId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Liaison" ADD CONSTRAINT "Liaison_medecinId_fkey" FOREIGN KEY ("medecinId") REFERENCES "Medecin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Liaison" ADD CONSTRAINT "Liaison_patienteId_fkey" FOREIGN KEY ("patienteId") REFERENCES "Patiente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Liaison" ADD CONSTRAINT "Liaison_codeInvitationId_fkey" FOREIGN KEY ("codeInvitationId") REFERENCES "CodeInvitation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodeInvitation" ADD CONSTRAINT "CodeInvitation_medecinId_fkey" FOREIGN KEY ("medecinId") REFERENCES "Medecin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
