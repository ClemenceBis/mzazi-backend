-- CreateEnum
CREATE TYPE "RoleMessage" AS ENUM ('UTILISATRICE', 'ASSISTANT');

-- CreateTable
CREATE TABLE "MessageChatbot" (
    "id" TEXT NOT NULL,
    "patienteId" TEXT NOT NULL,
    "role" "RoleMessage" NOT NULL,
    "contenu" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageChatbot_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "MessageChatbot" ADD CONSTRAINT "MessageChatbot_patienteId_fkey" FOREIGN KEY ("patienteId") REFERENCES "Patiente"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
