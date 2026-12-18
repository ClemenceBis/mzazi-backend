import express from "express";
import { prisma } from "../db.js";
import { authMiddleware, requireRole } from "../middleware/auth.middleware.js";
import { extraireChampsParametre } from "../utils/parametre-fields.js";
import { evaluerSymptomes } from "../expert/moteurInference.js";
import { nettoyerChampsDate } from "../utils/nettoyer-dates.js";
import { journaliser } from "../utils/journal.js";
import { extraireChunks } from "../chatbot/chunking.js";
import { rechercherSegments } from "../chatbot/recherche.js";
import { genererReponseRag } from "../chatbot/generation.js";
import { assurerReferentiels, CONSEILS_GROSSESSE, SYMPTOMES_REFERENTIEL } from "../referentiels.js";
import { envoyerMail, mailerConfigure } from "../services/mailer.js";

const router = express.Router();

// Les références documentaires restent enregistrées avec le message dans la base
// (traçabilité), mais ne sont jamais transmises à l'application mobile.
function messageSansReferences(message) {
  const messagePublic = { ...message };
  delete messagePublic.sources;
  return messagePublic;
}

// Toutes les routes ci-dessous nécessitent d'être connecté ET d'avoir le rôle PATIENTE
router.use(authMiddleware, requireRole("PATIENTE"));

// ===============================================
// LIAISON AVEC UN MEDECIN
// ===============================================

router.post("/lier-medecin", async (req, res) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: "Code d'invitation requis" });
  }

  try {
    const codeInvitation = await prisma.codeInvitation.findUnique({
      where: { code },
      include: { medecin: { include: { user: { select: { email: true } } } } },
    });

    if (!codeInvitation) {
      return res.status(404).json({ error: "Code d'invitation invalide" });
    }
    if (codeInvitation.utilise) {
      return res.status(400).json({ error: "Ce code a déjà été utilisé" });
    }
    if (codeInvitation.dateExpiration < new Date()) {
      return res.status(400).json({ error: "Ce code a expiré" });
    }

    const liaisonExistante = await prisma.liaison.findUnique({
      where: {
        medecinId_patienteId: {
          medecinId: codeInvitation.medecinId,
          patienteId: req.user.profileId,
        },
      },
    });
    if (liaisonExistante) {
      return res.status(409).json({ error: "Vous êtes déjà liée à ce médecin" });
    }

    const liaison = await prisma.$transaction(async (tx) => {
      const nouvelleLiaison = await tx.liaison.create({
        data: {
          medecinId: codeInvitation.medecinId,
          patienteId: req.user.profileId,
          codeInvitationId: codeInvitation.id,
          statut: "ACTIVE",
        },
      });
      await tx.codeInvitation.update({
        where: { id: codeInvitation.id },
        data: { utilise: true },
      });
      return nouvelleLiaison;
    });

    await journaliser(req, "LIAISON_MEDECIN", "Liaison", liaison.id, {
      medecinId: codeInvitation.medecinId,
    });

    return res.status(201).json({
      message: `Vous êtes maintenant liée au Dr ${codeInvitation.medecin.nom}`,
      liaison,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/mon-medecin", async (req, res) => {
  try {
    const liaisons = await prisma.liaison.findMany({
      where: { patienteId: req.user.profileId, statut: "ACTIVE" },
      include: { medecin: { include: { user: { select: { email: true } } } } },
    });
    return res.json(liaisons);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// GROSSESSES
// ===============================================

// Démarrer le suivi d'une nouvelle grossesse
router.post("/grossesses", async (req, res) => {
  const { ddr } = req.body;

  if (!ddr) {
    return res.status(400).json({ error: "La date des dernières règles (ddr) est requise" });
  }

  try {
    const dateDdr = new Date(ddr);

    // Calcul automatique de la DPA (date prévue d'accouchement) : DDR + 280 jours (méthode standard)
    const dpa = new Date(dateDdr);
    dpa.setDate(dpa.getDate() + 280);

    const grossesse = await prisma.grossesse.create({
      data: {
        patienteId: req.user.profileId,
        ddr: dateDdr,
        dpa,
      },
    });

    await journaliser(req, "DEBUT_GROSSESSE", "Grossesse", grossesse.id, { ddr });
    return res.status(201).json(grossesse);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Voir l'historique de ses grossesses
router.get("/grossesses", async (req, res) => {
  try {
    const grossesses = await prisma.grossesse.findMany({
      where: { patienteId: req.user.profileId },
      orderBy: { dateDebutSuivi: "desc" },
    });
    return res.json(grossesses);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Mettre à jour le statut d'une grossesse (ex: la marquer "terminée")
router.patch("/grossesses/:id", async (req, res) => {
  const { id } = req.params;
  const { statut } = req.body;

  if (!["EN_COURS", "TERMINEE", "INTERROMPUE"].includes(statut)) {
    return res.status(400).json({ error: "Statut invalide" });
  }

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id } });
    if (!grossesse || grossesse.patienteId !== req.user.profileId) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const grossesseMaj = await prisma.grossesse.update({
      where: { id },
      data: { statut },
    });
    return res.json(grossesseMaj);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// PARAMETRES DE GROSSESSE
// ===============================================

// Ajouter une mesure
router.post("/grossesses/:grossesseId/parametres", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse || grossesse.patienteId !== req.user.profileId) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const parametre = await prisma.parametreGrossesse.create({
      data: {
        grossesseId,
        ...extraireChampsParametre(req.body),
        saisiParUserId: req.user.userId,
      },
    });

    return res.status(201).json(parametre);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Voir l'historique des mesures d'une grossesse
router.get("/grossesses/:grossesseId/parametres", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse || grossesse.patienteId !== req.user.profileId) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const parametres = await prisma.parametreGrossesse.findMany({
      where: { grossesseId },
      include: { saisiParUser: { select: { email: true, role: true } } },
      orderBy: { dateMesure: "desc" },
    });

    return res.json(parametres);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Modifier une mesure (uniquement celle qu'on a soi-même saisie)
router.patch("/parametres/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const parametre = await prisma.parametreGrossesse.findUnique({ where: { id } });
    if (!parametre) {
      return res.status(404).json({ error: "Paramètre introuvable" });
    }
    if (parametre.saisiParUserId !== req.user.userId) {
      return res.status(403).json({ error: "Vous ne pouvez modifier que vos propres saisies" });
    }

    const parametreMaj = await prisma.parametreGrossesse.update({
      where: { id },
      data: extraireChampsParametre(req.body),
    });

    return res.json(parametreMaj);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Supprimer une mesure (uniquement celle qu'on a soi-même saisie)
router.delete("/parametres/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const parametre = await prisma.parametreGrossesse.findUnique({ where: { id } });
    if (!parametre) {
      return res.status(404).json({ error: "Paramètre introuvable" });
    }
    if (parametre.saisiParUserId !== req.user.userId) {
      return res.status(403).json({ error: "Vous ne pouvez supprimer que vos propres saisies" });
    }

    await prisma.parametreGrossesse.delete({ where: { id } });
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// ANTECEDENTS MEDICAUX (lecture seule — remplis par le médecin)
// ===============================================

router.get("/antecedents", async (req, res) => {
  try {
    const antecedents = await prisma.antecedentsMedicaux.findUnique({
      where: { patienteId: req.user.profileId },
    });
    return res.json(antecedents);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// MESURES PREVENTIVES (lecture seule)
// ===============================================

router.get("/grossesses/:grossesseId/mesures-preventives", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse || grossesse.patienteId !== req.user.profileId) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const mesures = await prisma.mesurePreventive.findUnique({ where: { grossesseId } });
    return res.json(mesures);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// ACCOUCHEMENT (lecture seule)
// ===============================================

router.get("/grossesses/:grossesseId/accouchement", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse || grossesse.patienteId !== req.user.profileId) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const accouchement = await prisma.accouchement.findUnique({ where: { grossesseId } });
    return res.json(accouchement);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Mise à jour des antécédents par la patiente elle-même
// (upsert : les crée s'ils n'existent pas encore, sinon les met à jour)
router.put("/antecedents", async (req, res) => {
  const patienteId = req.user.profileId;

  try {
    const donnees = nettoyerChampsDate({ ...req.body }, ["dateDernierAccouchement"]);
    delete donnees.id;
    delete donnees.patienteId;

    const antecedents = await prisma.antecedentsMedicaux.upsert({
      where: { patienteId },
      create: { patienteId, ...donnees },
      update: donnees,
    });

    return res.json(antecedents);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Déclaration de symptômes -> passe par le moteur d'inférence -> crée l'alerte
router.post("/grossesses/:grossesseId/symptomes", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findFirst({
      where: { id: grossesseId, patienteId: req.user.profileId },
    });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const symptomes = { ...req.body };
    delete symptomes.id;
    delete symptomes.grossesseId;

    const { niveau, detail, conseil } = evaluerSymptomes(symptomes);

    // La liaison conditionne la notification du medecin.
    // L'evaluation et le conseil d'orientation restent disponibles sans medecin lie.
    const liaison = await prisma.liaison.findFirst({
      where: { patienteId: req.user.profileId, statut: "ACTIVE" },
      include: {
        medecin: { include: { user: { select: { email: true } } } },
        patiente: { select: { prenom: true, nom: true, telephone: true } },
      },
    });

    const signalement = await prisma.signalementSymptome.create({
      data: { grossesseId, ...symptomes, niveauAlerte: niveau, detailAlerte: detail },
    });

    let notificationMedecin = { tentee: false, envoyee: false, raison: null };
    if (niveau === "ROUGE" && liaison?.medecin?.user?.email) {
      notificationMedecin.tentee = true;
      if (!mailerConfigure()) {
        notificationMedecin.raison = "smtp_non_configure";
        console.warn("[alerte-rouge] SMTP non configuré - email médecin non envoyé:", liaison.medecin.user.email);
      } else {
        const nomPatiente = [liaison.patiente?.prenom, liaison.patiente?.nom].filter(Boolean).join(" ") || "Une patiente";
        const sujet = "Alerte rouge - symptôme signalé sur Mzazi";
        const texte = [
          "Bonjour,",
          "",
          `${nomPatiente} a signalé des symptômes évalués comme une alerte rouge sur Mzazi.`,
          "",
          "Niveau d'alerte : ROUGE",
          `Détail : ${detail || "Signes nécessitant une attention rapide."}`,
          `Conseil affiché à la patiente : ${conseil || ""}`,
          liaison.patiente?.telephone ? `Téléphone de la patiente : ${liaison.patiente.telephone}` : null,
          "",
          "Merci de vérifier la situation et de contacter la patiente rapidement si nécessaire.",
          "",
          "— Mzazi, suivi de grossesse",
        ].filter(Boolean).join("\n");
        const html = `
          <div style="font-family:Arial,sans-serif;line-height:1.5;color:#4a1f2d">
            <h2 style="margin:0 0 12px;color:#b42318">Alerte rouge - symptôme signalé</h2>
            <p><strong>${nomPatiente}</strong> a signalé des symptômes évalués comme une <strong>alerte rouge</strong> sur Mzazi.</p>
            <p><strong>Détail :</strong> ${detail || "Signes nécessitant une attention rapide."}</p>
            <p><strong>Conseil affiché à la patiente :</strong> ${conseil || ""}</p>
            ${liaison.patiente?.telephone ? `<p><strong>Téléphone de la patiente :</strong> ${liaison.patiente.telephone}</p>` : ""}
            <p>Merci de vérifier la situation et de contacter la patiente rapidement si nécessaire.</p>
            <p style="color:#7a4b5a">— Mzazi, suivi de grossesse</p>
          </div>`;
        try {
          await envoyerMail({ to: liaison.medecin.user.email, subject: sujet, text: texte, html });
          notificationMedecin.envoyee = true;
        } catch (mailErr) {
          notificationMedecin.raison = "echec_envoi";
          console.error("[alerte-rouge] échec envoi email médecin:", mailErr);
        }
      }
    } else if (niveau === "ROUGE" && !liaison?.medecin?.user?.email) {
      notificationMedecin.raison = "medecin_non_lie_ou_email_absent";
    }

    await journaliser(req, "DECLARATION_SYMPTOMES", "SignalementSymptome", signalement.id, {
      niveauAlerte: niveau,
      medecinLie: Boolean(liaison),
      notificationMedecin,
    });

    return res.status(201).json({
      ...signalement,
      conseilAlerte: conseil,
      medecinLie: Boolean(liaison),
      notificationMedecin,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Historique des signalements (le plus récent en premier)
router.get("/grossesses/:grossesseId/symptomes", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findFirst({
      where: { id: grossesseId, patienteId: req.user.profileId },
    });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const signalements = await prisma.signalementSymptome.findMany({
      where: { grossesseId },
      orderBy: { dateSignalement: "desc" },
    });

    return res.json(signalements);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Envoi d'un message au chatbot récupératif (RAG) : les phrases affichées
// proviennent de la base documentaire ; les sources sont renvoyées avec la réponse.
router.post("/chatbot/message", async (req, res) => {
  const patienteId = req.user.profileId;
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message vide" });
  }

  try {
    const question = message.trim();

    await prisma.messageChatbot.create({
      data: { patienteId, role: "UTILISATRICE", contenu: question },
    });

    const segments = await rechercherSegments(question);
    const reponse = genererReponseRag(question, segments);

    const messageBot = await prisma.messageChatbot.create({
      data: {
        patienteId,
        role: "ASSISTANT",
        contenu: reponse.contenu,
        sources: reponse.sources,
        redirection: reponse.redirection,
        intentionId: reponse.intentionId,
      },
    });

    return res.status(201).json(messageSansReferences(messageBot));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Historique de la conversation, du plus ancien au plus récent
router.get("/chatbot/historique", async (req, res) => {
  const patienteId = req.user.profileId;

  try {
    const messages = await prisma.messageChatbot.findMany({
      where: { patienteId },
      orderBy: { createdAt: "asc" },
    });
    return res.json(messages.map(messageSansReferences));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/grossesses/:grossesseId/resultats", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findFirst({
      where: { id: grossesseId, patienteId: req.user.profileId },
    });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const resultats = await prisma.resultatExamen.findMany({
      where: { grossesseId },
      orderBy: { dateResultat: "desc" },
      select: {
        id: true,
        type: true,
        titre: true,
        dateResultat: true,
        description: true,
        conclusion: true,
      },
    });
    return res.json(resultats);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/grossesses/:grossesseId/suivi-maternite", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findFirst({
      where: { id: grossesseId, patienteId: req.user.profileId },
    });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const accouchement = await prisma.accouchement.findUnique({ where: { grossesseId } });
    if (!accouchement) return res.json(null);

    const suivi = await prisma.suiviMaternite.findUnique({
      where: { accouchementId: accouchement.id },
    });
    return res.json(suivi);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// CONSEILS PAR SEMAINE DE GROSSESSE
// ===============================================

function calculerSemaineGrossesse(grossesse) {
  if (!grossesse) return null;
  const ddr = grossesse.ddr ? new Date(grossesse.ddr) : null;
  if (ddr && !Number.isNaN(ddr.getTime())) {
    const diff = Date.now() - ddr.getTime();
    const semaine = Math.floor(diff / (7 * 24 * 60 * 60 * 1000));
    return Math.max(1, Math.min(42, semaine));
  }
  const dpa = grossesse.dpa ? new Date(grossesse.dpa) : null;
  if (dpa && !Number.isNaN(dpa.getTime())) {
    const diff = dpa.getTime() - Date.now();
    const restant = Math.ceil(diff / (7 * 24 * 60 * 60 * 1000));
    return Math.max(1, Math.min(42, 40 - restant));
  }
  return null;
}

router.get("/recommandations", async (req, res) => {
  try {
    await assurerReferentiels(prisma);
    const [referentiel, grossesse] = await Promise.all([
      prisma.referentiel.findUnique({ where: { cle: "conseils_grossesse" } }),
      prisma.grossesse.findFirst({
        where: { patienteId: req.user.profileId, statut: "EN_COURS" },
        orderBy: { dateDebutSuivi: "desc" },
        select: { ddr: true, dpa: true },
      }),
    ]);

    const conseils =
      Array.isArray(referentiel?.contenu) && referentiel.contenu.length > 0
        ? referentiel.contenu
        : CONSEILS_GROSSESSE;
    const semaineActuelle = calculerSemaineGrossesse(grossesse);

    return res.json({ semaineActuelle, conseils });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/referentiels/symptomes", async (req, res) => {
  try {
    await assurerReferentiels(prisma);
    const referentiel = await prisma.referentiel.findUnique({ where: { cle: "symptomes" } });
    const contenu = referentiel?.actif ? referentiel.contenu : null;

    return res.json(
      Array.isArray(contenu) && contenu.length > 0 ? contenu : SYMPTOMES_REFERENTIEL,
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/rendez-vous", async (req, res) => {
  try {
    const debutJournee = new Date();
    debutJournee.setHours(0, 0, 0, 0);

    const [rendezVous, liaison] = await Promise.all([
      prisma.rendezVous.findMany({
        where: {
          grossesse: { patienteId: req.user.profileId },
          dateRdv: { gte: debutJournee },
          statut: { not: "ANNULE" },
        },
        include: { grossesse: { select: { ddr: true, dpa: true } } },
        orderBy: { dateRdv: "asc" },
      }),
      prisma.liaison.findFirst({
        where: { patienteId: req.user.profileId, statut: "ACTIVE" },
        include: { medecin: { select: { nom: true, prenom: true } } },
      }),
    ]);

    const medecinNom = liaison
      ? `Dr ${liaison.medecin.nom} ${liaison.medecin.prenom ?? ""}`.trim()
      : null;

    return res.json(
      rendezVous.map((rdv) => ({
        id: rdv.id,
        dateRdv: rdv.dateRdv,
        motif: rdv.motif,
        statut: rdv.statut,
        medecinNom,
      })),
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
