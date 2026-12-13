import express from "express";
import { prisma } from "../db.js";
import { authMiddleware, requireRole } from "../middleware/auth.middleware.js";
import { journaliser } from "../utils/journal.js";
import { assurerReferentiels } from "../referentiels.js";
import { lireReglesExpert, rechargerReglesExpert } from "../expert/moteurInference.js";
import {
  listerDocumentsExpert,
  lireDocumentExpert,
  enregistrerDocumentExpert,
  basculerDocumentExpert,
  supprimerDocumentExpert,
} from "../expert/documentsStore.js";import {
  listerDocuments,
  enregistrerDocument,
  vectoriserDocument,
  supprimerDocument,
  basculerDocument,
  rechargerIndex,
} from "../chatbot/documentsStore.js";

const router = express.Router();

// Toutes les routes ci-dessous nécessitent d'être connecté ET d'avoir le rôle ADMIN
router.use(authMiddleware, requireRole("ADMIN"));

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

function moisGlissants(nombre) {
  const aujourdHui = new Date();
  const periodes = [];
  for (let decalage = nombre - 1; decalage >= 0; decalage -= 1) {
    const debut = new Date(aujourdHui.getFullYear(), aujourdHui.getMonth() - decalage, 1);
    const fin = new Date(debut.getFullYear(), debut.getMonth() + 1, 1);
    periodes.push({ debut, fin, libelle: MOIS_COURTS[debut.getMonth()] });
  }
  return periodes;
}

// Supprime un compte et ses données dépendantes dans l'ordre voulu.
async function supprimerCompte(tx, utilisateur) {
  if (utilisateur.role === "MEDECIN") {
    const medecin = await tx.medecin.findUnique({ where: { userId: utilisateur.id } });
    if (medecin) {
      await tx.codeInvitation.deleteMany({ where: { medecinId: medecin.id } });
      await tx.liaison.deleteMany({ where: { medecinId: medecin.id } });
      await tx.medecin.delete({ where: { id: medecin.id } });
    }
  }

  if (utilisateur.role === "PATIENTE") {
    const patiente = await tx.patiente.findUnique({ where: { userId: utilisateur.id } });
    if (patiente) {
      const grossesses = await tx.grossesse.findMany({
        where: { patienteId: patiente.id },
        select: { id: true },
      });
      const ids = grossesses.map((grossesse) => grossesse.id);

      await tx.messageChatbot.deleteMany({ where: { patienteId: patiente.id } });
      await tx.signalementSymptome.deleteMany({
        where: { grossesseId: { in: ids } },
      });
      await tx.rendezVous.deleteMany({ where: { grossesseId: { in: ids } } });
      await tx.resultatExamen.deleteMany({ where: { grossesseId: { in: ids } } });
      await tx.parametreGrossesse.deleteMany({ where: { grossesseId: { in: ids } } });
      await tx.mesurePreventive.deleteMany({ where: { grossesseId: { in: ids } } });
      const accouchements = await tx.accouchement.findMany({
        where: { grossesseId: { in: ids } },
        select: { id: true },
      });
      await tx.suiviMaternite.deleteMany({
        where: { accouchementId: { in: accouchements.map((item) => item.id) } },
      });
      await tx.accouchement.deleteMany({ where: { grossesseId: { in: ids } } });
      await tx.grossesse.deleteMany({ where: { patienteId: patiente.id } });
      await tx.liaison.deleteMany({ where: { patienteId: patiente.id } });
      await tx.antecedentsMedicaux.deleteMany({ where: { patienteId: patiente.id } });
      await tx.patiente.delete({ where: { id: patiente.id } });
    }
  }

  if (utilisateur.role === "ADMIN") {
    await tx.administrateur.deleteMany({ where: { userId: utilisateur.id } });
  }

  // Les données créées par cet utilisateur sont rattachées à d'autres dossiers.
  await tx.rendezVous.deleteMany({ where: { creeParUserId: utilisateur.id } });
  await tx.resultatExamen.deleteMany({ where: { creeParUserId: utilisateur.id } });
  await tx.parametreGrossesse.deleteMany({ where: { saisiParUserId: utilisateur.id } });
  await tx.medecin.updateMany({
    where: { valideParAdminId: utilisateur.id },
    data: { valideParAdminId: null },
  });

  await tx.utilisateur.delete({ where: { id: utilisateur.id } });
}

// ===============================================
// TABLEAU DE BORD
// ===============================================

router.get("/statistiques", async (req, res) => {
  try {
    const debutJournee = new Date();
    debutJournee.setHours(0, 0, 0, 0);

    const [
      totalUtilisateurs,
      medecins,
      patientes,
      admins,
      medecinsEnAttente,
      grossessesEnCours,
      alertesNonLues,
      alertesRouges,
      rendezVousAVenir,
      messagesChatbot,
    ] = await Promise.all([
      prisma.utilisateur.count(),
      prisma.medecin.count(),
      prisma.patiente.count(),
      prisma.administrateur.count(),
      prisma.medecin.count({ where: { statutValidation: "EN_ATTENTE" } }),
      prisma.grossesse.count({ where: { statut: "EN_COURS" } }),
      prisma.signalementSymptome.count({ where: { lue: false } }),
      prisma.signalementSymptome.count({ where: { niveauAlerte: "ROUGE" } }),
      prisma.rendezVous.count({
        where: { dateRdv: { gte: debutJournee }, statut: { not: "ANNULE" } },
      }),
      prisma.messageChatbot.count(),
    ]);

    const periodes = moisGlissants(6);
    const evolution = await Promise.all(
      periodes.map(async (periode) => {
        const [comptes, grossesses, signalements] = await Promise.all([
          prisma.utilisateur.count({
            where: { createdAt: { gte: periode.debut, lt: periode.fin } },
          }),
          prisma.grossesse.count({
            where: { dateDebutSuivi: { gte: periode.debut, lt: periode.fin } },
          }),
          prisma.signalementSymptome.count({
            where: { dateSignalement: { gte: periode.debut, lt: periode.fin } },
          }),
        ]);
        return { mois: periode.libelle, comptes, grossesses, signalements };
      }),
    );

    const groupesAlerte = await prisma.signalementSymptome.groupBy({
      by: ["niveauAlerte"],
      _count: { _all: true },
    });
    const niveaux = ["ROUGE", "ORANGE", "VERT", "NON_EVALUE"];
    const alertesParNiveau = niveaux.map((niveau) => ({
      niveau,
      valeur: groupesAlerte.find((groupe) => groupe.niveauAlerte === niveau)?._count?._all ?? 0,
    }));

    return res.json({
      utilisateurs: {
        total: totalUtilisateurs,
        medecins,
        patientes,
        admins,
      },
      medecinsEnAttente,
      grossessesEnCours,
      alertesNonLues,
      alertesRouges,
      rendezVousAVenir,
      messagesChatbot,
      evolution,
      alertesParNiveau,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// GESTION DES COMPTES
// ===============================================

router.get("/utilisateurs", async (req, res) => {
  const role = String(req.query.role ?? "").toUpperCase();

  try {
    const utilisateurs = await prisma.utilisateur.findMany({
      where: ["MEDECIN", "PATIENTE", "ADMIN"].includes(role) ? { role } : {},
      include: {
        medecin: true,
        patiente: true,
        administrateur: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(
      utilisateurs.map((utilisateur) => ({
        id: utilisateur.id,
        email: utilisateur.email,
        isActive: utilisateur.isActive,
        createdAt: utilisateur.createdAt,
        role: utilisateur.role,
        profil:
          utilisateur.medecin ??
          utilisateur.patiente ??
          utilisateur.administrateur ??
          null,
        statutValidation: utilisateur.medecin?.statutValidation ?? null,
      })),
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.patch("/utilisateurs/:id/toggle-active", async (req, res) => {
  const { id } = req.params;

  if (id === req.user.userId) {
    return res.status(400).json({ error: "Vous ne pouvez pas désactiver votre propre compte" });
  }

  try {
    const utilisateur = await prisma.utilisateur.findUnique({ where: { id } });
    if (!utilisateur) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }

    const misAJour = await prisma.utilisateur.update({
      where: { id },
      data: { isActive: !utilisateur.isActive },
    });

    await journaliser(req, "COMPTE_ACTIVATION", "Utilisateur", id, {
      isActive: misAJour.isActive,
    });

    return res.json({ message: "Statut du compte mis à jour", isActive: misAJour.isActive });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.delete("/utilisateurs/:id", async (req, res) => {
  const { id } = req.params;

  if (id === req.user.userId) {
    return res.status(400).json({ error: "Vous ne pouvez pas supprimer votre propre compte" });
  }

  try {
    const utilisateur = await prisma.utilisateur.findUnique({ where: { id } });
    if (!utilisateur) {
      return res.status(404).json({ error: "Utilisateur introuvable" });
    }

    await prisma.$transaction((tx) => supprimerCompte(tx, utilisateur));
    await journaliser(req, "COMPTE_SUPPRESSION", "Utilisateur", id, {
      email: utilisateur.email,
    });

    return res.json({ message: "Compte et données associées supprimés" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Impossible de supprimer ce compte (des données liées empêchent la suppression)",
    });
  }
});

// ===============================================
// VALIDATION DES MÉDECINS
// ===============================================

router.get("/medecins/en-attente", async (req, res) => {
  try {
    const medecins = await prisma.medecin.findMany({
      where: { statutValidation: "EN_ATTENTE" },
      include: { user: { select: { email: true, createdAt: true } } },
      orderBy: { dateInscription: "asc" },
    });
    return res.json(medecins);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.patch("/medecins/:id/valider", async (req, res) => {
  const { id } = req.params;

  try {
    const medecin = await prisma.medecin.update({
      where: { id },
      data: {
        statutValidation: "VALIDE",
        valideParAdminId: req.user.userId,
        dateValidation: new Date(),
      },
    });

    await journaliser(req, "MEDECIN_VALIDE", "Medecin", id);
    return res.json({ message: "Médecin validé", medecin });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur ou médecin introuvable" });
  }
});

router.patch("/medecins/:id/rejeter", async (req, res) => {
  const { id } = req.params;

  try {
    const medecin = await prisma.medecin.update({
      where: { id },
      data: {
        statutValidation: "REJETE",
        valideParAdminId: req.user.userId,
        dateValidation: new Date(),
      },
    });

    await journaliser(req, "MEDECIN_REJETE", "Medecin", id);
    return res.json({ message: "Médecin rejeté", medecin });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur ou médecin introuvable" });
  }
});

// ===============================================
// JOURNAL D'ACTIVITÉ
// ===============================================

router.get("/journal", async (req, res) => {
  const limite = Math.min(Math.max(Number.parseInt(req.query.limit ?? "100", 10) || 100, 1), 500);

  try {
    const entrees = await prisma.journalActivite.findMany({
      include: { utilisateur: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: limite,
    });

    return res.json(
      entrees.map((entree) => ({
        id: entree.id,
        utilisateurId: entree.utilisateurId,
        action: entree.action,
        entite: entree.entite,
        entiteId: entree.entiteId,
        details: entree.details,
        createdAt: entree.createdAt,
        userEmail: entree.utilisateur?.email ?? null,
      })),
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// RÉFÉRENTIELS (système expert, données de référence, documents du chatbot)
// ===============================================

router.get("/regles-expert", (req, res) => {
  try {
    return res.json(lireReglesExpert());
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// DOCUMENTS DU SYSTEME EXPERT (regles SI/ALORS en JSON)
// ===============================================

router.get("/documents-expert", async (req, res) => {
  try {
    return res.json(await listerDocumentsExpert());
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/documents-expert/:id", async (req, res) => {
  try {
    const document = await lireDocumentExpert(req.params.id);
    if (!document) return res.status(404).json({ error: "Document expert introuvable" });
    return res.json(document);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/documents-expert", async (req, res) => {
  const { titre, source, contenu, actif } = req.body ?? {};
  try {
    const document = await enregistrerDocumentExpert({ titre, source, contenu, actif });
    await rechargerReglesExpert();
    await journaliser(req, "DOCUMENT_EXPERT_CREE", "DocumentExpert", document.id, {
      titre: document.titre,
    });
    return res.status(201).json(document);
  } catch (err) {
    console.warn(`[admin/documents-expert] ${err.message}`);
    return res.status(err.status ?? 400).json({ error: err.message || "Impossible d'enregistrer le document expert" });
  }
});

router.put("/documents-expert/:id", async (req, res) => {
  const { id } = req.params;
  const { titre, source, contenu, actif } = req.body ?? {};
  try {
    const document = await enregistrerDocumentExpert({ id, titre, source, contenu, actif });
    await rechargerReglesExpert();
    await journaliser(req, "DOCUMENT_EXPERT_MODIFIE", "DocumentExpert", id, {
      titre: document.titre,
    });
    return res.json(document);
  } catch (err) {
    console.warn(`[admin/documents-expert] ${err.message}`);
    return res.status(err.status ?? 400).json({ error: err.message || "Impossible de modifier le document expert" });
  }
});

router.patch("/documents-expert/:id/toggle-active", async (req, res) => {
  const { id } = req.params;
  try {
    const document = await basculerDocumentExpert(id);
    if (!document) return res.status(404).json({ error: "Document expert introuvable" });
    await rechargerReglesExpert();
    await journaliser(req, "DOCUMENT_EXPERT_ACTIVATION", "DocumentExpert", id, {
      actif: document.actif,
    });
    return res.json(document);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.delete("/documents-expert/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await supprimerDocumentExpert(id);
    await rechargerReglesExpert();
    await journaliser(req, "DOCUMENT_EXPERT_SUPPRIME", "DocumentExpert", id);
    return res.json({ message: "Document expert supprimé" });
  } catch (err) {
    console.error(err);
    return res.status(404).json({ error: "Document expert introuvable" });
  }
});
router.get("/referentiels", async (req, res) => {
  try {
    await assurerReferentiels(prisma);
    const referentiels = await prisma.referentiel.findMany({ orderBy: { cle: "asc" } });
    return res.json(referentiels);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/referentiels/:cle", async (req, res) => {
  const { cle } = req.params;
  const { libelle, contenu, actif } = req.body;

  if (contenu === undefined) {
    return res.status(400).json({ error: "Contenu requis" });
  }

  try {
    await assurerReferentiels(prisma);
    const referentiel = await prisma.referentiel.findUnique({ where: { cle } });
    if (!referentiel) {
      return res.status(404).json({ error: "Référentiel introuvable" });
    }

    let valeur = contenu;
    if (typeof valeur === "string" && ["symptomes", "conseils_grossesse", "contacts_oms", "conseils_trimestres"].includes(cle)) {
      try {
        valeur = JSON.parse(valeur);
      } catch {
        return res.status(400).json({ error: "Le contenu doit être un JSON valide" });
      }
    }

    const misAJour = await prisma.referentiel.update({
      where: { cle },
      data: {
        libelle: libelle?.trim() || referentiel.libelle,
        contenu: valeur,
        actif: actif === undefined ? referentiel.actif : Boolean(actif),
        version: { increment: 1 },
      },
    });

    await journaliser(req, "REFERENTIEL_MODIFIE", "Referentiel", misAJour.id, { cle });
    return res.json(misAJour);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// BASE DOCUMENTAIRE DU CHATBOT (stockage centralisé)
// ===============================================

router.get("/documents", async (req, res) => {
  try {
    return res.json(await listerDocuments());
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/documents", async (req, res) => {
  const { titre, source, contenu, actif } = req.body ?? {};

  try {
    const document = await enregistrerDocument({ titre, source, contenu, actif });
    await journaliser(req, "DOCUMENT_CHATBOT_CREE", "DocumentChatbot", document.id, {
      titre: document.titre,
    });
    return res.status(201).json(document);
  } catch (err) {
    // Erreurs de validation attendues : pas de pile d'appels dans les logs.
    console.warn(`[admin/documents] ${err.message}`);
    return res.status(400).json({ error: err.message || "Impossible d'enregistrer le document" });
  }
});

router.put("/documents/:id", async (req, res) => {
  const { id } = req.params;
  const { titre, source, contenu, actif } = req.body ?? {};

  try {
    const document = await enregistrerDocument({ id, titre, source, contenu, actif });
    await journaliser(req, "DOCUMENT_CHATBOT_MODIFIE", "DocumentChatbot", id, {
      titre: document.titre,
    });
    return res.json(document);
  } catch (err) {
    console.warn(`[admin/documents] ${err.message}`);
    return res.status(400).json({ error: err.message || "Impossible de modifier le document" });
  }
});

router.patch("/documents/:id/toggle-active", async (req, res) => {
  const { id } = req.params;

  try {
    const document = await basculerDocument(id);
    if (!document) return res.status(404).json({ error: "Document introuvable" });
    await journaliser(req, "DOCUMENT_CHATBOT_ACTIVATION", "DocumentChatbot", id, {
      actif: document.actif,
    });
    return res.json(document);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/documents/:id/vectoriser", async (req, res) => {
  const { id } = req.params;

  try {
    const document = await vectoriserDocument(id);
    if (!document) return res.status(404).json({ error: "Document introuvable" });
    await journaliser(req, "DOCUMENT_CHATBOT_VECTORISE", "DocumentChatbot", id, {
      titre: document.titre,
    });
    return res.json(document);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Vectorisation impossible" });
  }
});

router.post("/documents/revectoriser", async (req, res) => {
  try {
    const documents = await listerDocuments();
    const resultats = [];
    for (const document of documents) {
      resultats.push(await vectoriserDocument(document.id));
    }
    await rechargerIndex();
    await journaliser(req, "DOCUMENTS_CHATBOT_REVECTORISES", "DocumentChatbot", null, {
      nombre: resultats.length,
    });
    return res.json({ nombre: resultats.length, documents: resultats });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Re-vectorisation impossible" });
  }
});

router.delete("/documents/:id", async (req, res) => {
  const { id } = req.params;

  try {
    await supprimerDocument(id);
    await journaliser(req, "DOCUMENT_CHATBOT_SUPPRIME", "DocumentChatbot", id);
    return res.json({ message: "Document supprimé" });
  } catch (err) {
    console.error(err);
    return res.status(404).json({ error: "Document introuvable" });
  }
});

export default router;
