-- CreateTable
CREATE TABLE "DocumentExpert" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "regles" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentExpert_pkey" PRIMARY KEY ("id")
);
