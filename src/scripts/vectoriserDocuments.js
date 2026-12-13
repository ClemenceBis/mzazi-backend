import "dotenv/config";
import { createRequire } from "module";
import { enregistrerDocument, listerDocuments } from "../chatbot/documentsStore.js";
import { modeleEmbeddingActif } from "../chatbot/embeddings.js";
import { prisma } from "../db.js";

const require = createRequire(import.meta.url);
const CORPUS = require("../chatbot/corpus/oms_recommandations.json");

async function main() {
  const mode = await modeleEmbeddingActif();
  console.info(`Vectorisation avec le mode : ${mode.nom}`);

  const existants = await prisma.documentChatbot.findMany();
  const parTitre = new Map(existants.map((document) => [document.titre, document.id]));

  for (const document of CORPUS) {
    const source = `${document.source} (pages ${document.pages}).`;
    const resultat = await enregistrerDocument({
      id: parTitre.get(document.titre),
      titre: document.titre,
      source,
      contenu: document.contenu,
    });
    console.info(`[${resultat.nombreChunks} chunks] ${resultat.titre}`);
  }

  console.info("\nDocuments actifs en base :");
  for (const document of await listerDocuments()) {
    console.info(`- ${document.titre} | v${document.version} | ${document.nombreChunks} chunks`);
  }
}

try {
  await main();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
