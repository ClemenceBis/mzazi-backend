-- AlterTable
ALTER TABLE "MessageChatbot" ADD COLUMN     "intentionId" TEXT,
ADD COLUMN     "redirection" TEXT,
ADD COLUMN     "sources" JSONB;
