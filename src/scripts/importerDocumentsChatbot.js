import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { enregistrerDocument, listerDocuments } from "../chatbot/documentsStore.js";
import { modeleEmbeddingActif } from "../chatbot/embeddings.js";
import { prisma } from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER_DOCS = path.resolve(__dirname, "../../docs");

const DOCUMENTS = [
  {
    fichier: "base_connaissance_nutrition_grossesse.md",
    titre: "Nutrition et alimentation pendant la grossesse",
    source:
      "Guide nutrition pendant et après la grossesse, PNNS, Inpes/Afssa, 2007 ; OMS, soins prénatals, 2016 ; Assurance maladie (ameli.fr).",
  },
  {
    fichier: "base_connaissance_petits_maux_grossesse.md",
    titre: "Petits maux courants de la grossesse",
    source:
      "Assurance maladie (ameli.fr), petits maux de la grossesse ; HAS ; OMS, soins prénatals, 2016 ; Guide nutrition PNNS, 2007.",
  },
  {
    fichier: "base_connaissance_hygiene_quotidien_grossesse.md",
    titre: "Hygiène de vie, activité physique et prévention pendant la grossesse",
    source:
      "OMS, soins prénatals, 2016 ; Assurance maladie (ameli.fr) ; HAS ; Guide nutrition PNNS, 2007.",
  },
  {
    fichier: "base_connaissance_allaitement_post_partum.md",
    titre: "Allaitement et suivi après l'accouchement",
    source:
      "OMS/UNICEF, allaitement maternel ; OMS, soins postnatals, 2016 ; Assurance maladie (ameli.fr) ; Guide nutrition PNNS, 2007.",
  },
  {
    fichier: "base_connaissance_suivi_examens_grossesse.md",
    titre: "Suivi de la grossesse, consultations et examens",
    source:
      "OMS, soins prénatals, 2016 ; HAS, suivi de la grossesse ; Assurance maladie (ameli.fr).",
  },
];

// Anciens documents dont l'extraction PDF était illisible (colonnes mélangées).
const ANCIENS_DOCUMENTS_ILLISIBLES = [/^Conseils de nutrition$/i, /^Guide nutrition/i];

async function supprimerDoublons() {
  const documents = await prisma.documentChatbot.findMany({
    orderBy: { updatedAt: "desc" },
  });
  const parTitre = new Map();

  for (const document of documents) {
    const existant = parTitre.get(document.titre);
    if (!existant || document.contenu.length > existant.contenu.length) {
      parTitre.set(document.titre, document);
    }
  }

  for (const document of documents) {
    if (parTitre.get(document.titre)?.id !== document.id) {
      await prisma.documentChatbot.delete({ where: { id: document.id } });
      console.info(`Doublon supprimé : ${document.titre} (${document.id})`);
    }
  }
}

async function supprimerAnciensDocuments() {
  const documents = await prisma.documentChatbot.findMany();
  for (const document of documents) {
    if (ANCIENS_DOCUMENTS_ILLISIBLES.some((motif) => motif.test(document.titre))) {
      await prisma.documentChatbot.delete({ where: { id: document.id } });
      console.info(`Ancien document illisible supprimé : ${document.titre}`);
    }
  }
}

async function main() {
  const mode = await modeleEmbeddingActif();
  console.info(`Mode d'embedding : ${mode.nom}`);

  await supprimerDoublons();
  await supprimerAnciensDocuments();

  const existants = await prisma.documentChatbot.findMany();
  const parTitre = new Map(existants.map((document) => [document.titre, document.id]));

  for (const document of DOCUMENTS) {
    const chemin = path.join(DOSSIER_DOCS, document.fichier);
    if (!fs.existsSync(chemin)) {
      console.warn(`Fichier absent, ignoré : ${chemin}`);
      continue;
    }
    const contenu = fs.readFileSync(chemin, "utf8").trim();
    if (!contenu) {
      console.warn(`Fichier vide, ignoré : ${chemin}`);
      continue;
    }

    const resultat = await enregistrerDocument({
      id: parTitre.get(document.titre),
      titre: document.titre,
      source: document.source,
      contenu,
      actif: true,
    });
    console.info(`[${resultat.nombreChunks} chunks] ${resultat.titre}`);
  }

  console.info("\nDocuments actifs en base :");
  for (const document of await listerDocuments()) {
    console.info(
      `- ${document.titre} | actif=${document.actif} | ${document.nombreChunks} chunks | ${document.modeles.join(", ")}`,
    );
  }
}

try {
  await main();
} catch (erreur) {
  console.error(erreur);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
