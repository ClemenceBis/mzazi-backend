import express from "express";
import crypto from "crypto";
import { prisma } from "../db.js";
import { authMiddleware, requireRole } from "../middleware/auth.middleware.js";
import { estLieActivement } from "../utils/verifier-liaison.js";
import { extraireChampsParametre } from "../utils/parametre-fields.js";
import { nettoyerChampsDate } from "../utils/nettoyer-dates.js";
import { journaliser } from "../utils/journal.js";

const router = express.Router();

// Toutes les routes ci-dessous nécessitent d'être connecté ET d'avoir le rôle MEDECIN
router.use(authMiddleware, requireRole("MEDECIN"));

// ===============================================
// STATISTIQUES RÉELLES DU TABLEAU DE BORD MÉDECIN
// ===============================================

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

// Filtre pour les modèles liés à une grossesse (signalements, rendez-vous, paramètres).
const filtrePatientesSuivies = (medecinId) => ({
  grossesse: {
    patiente: {
      liaisons: { some: { medecinId, statut: "ACTIVE" } },
    },
  },
});

// Sur le modèle Grossesse lui-même, la relation commence directement à `patiente`.
const filtreGrossessesSuivies = (medecinId) => ({
  patiente: {
    liaisons: { some: { medecinId, statut: "ACTIVE" } },
  },
});

function moisGLissants(nombre) {
  const aujourdHui = new Date();
  const periodes = [];
  for (let decalage = nombre - 1; decalage >= 0; decalage -= 1) {
    const debut = new Date(aujourdHui.getFullYear(), aujourdHui.getMonth() - decalage, 1);
    const fin = new Date(debut.getFullYear(), debut.getMonth() + 1, 1);
    periodes.push({ debut, fin, libelle: MOIS_COURTS[debut.getMonth()] });
  }
  return periodes;
}

router.get("/statistiques", async (req, res) => {
  const medecinId = req.user.profileId;
  const maintenant = new Date();
  const debutMoisCourant = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
  const filtre = filtrePatientesSuivies(medecinId);
  const filtreGrossesses = filtreGrossessesSuivies(medecinId);

  try {
    const [
      patientesLiees,
      grossessesEnCours,
      alertesNonLues,
      alertesRougesNonLues,
      rendezVousAVenir,
      consultationsCeMois,
      nouvellesPatientesCeMois,
      grossessesActives,
      groupesAlerte,
      prochainsRendezVous,
      signalementsRecents,
      activitesRecentes,
    ] = await Promise.all([
      prisma.liaison.count({ where: { medecinId, statut: "ACTIVE" } }),
      prisma.grossesse.count({ where: { ...filtreGrossesses, statut: "EN_COURS" } }),
      prisma.signalementSymptome.count({ where: { ...filtre, lue: false } }),
      prisma.signalementSymptome.count({ where: { ...filtre, lue: false, niveauAlerte: "ROUGE" } }),
      prisma.rendezVous.count({
        where: { ...filtre, dateRdv: { gte: maintenant }, statut: { not: "ANNULE" } },
      }),
      prisma.parametreGrossesse.count({
        where: { ...filtre, dateMesure: { gte: debutMoisCourant } },
      }),
      prisma.liaison.count({
        where: { medecinId, statut: "ACTIVE", dateLiaison: { gte: debutMoisCourant } },
      }),
      prisma.grossesse.findMany({
        where: { ...filtreGrossesses, statut: "EN_COURS" },
        select: { id: true, ddr: true },
      }),
      prisma.signalementSymptome.groupBy({
        by: ["niveauAlerte"],
        where: filtre,
        _count: { _all: true },
      }),
      prisma.rendezVous.findMany({
        where: { ...filtre, dateRdv: { gte: maintenant }, statut: { not: "ANNULE" } },
        include: {
          grossesse: {
            include: { patiente: { select: { id: true, nom: true, prenom: true } } },
          },
        },
        orderBy: { dateRdv: "asc" },
        take: 5,
      }),
      prisma.signalementSymptome.findMany({
        where: { ...filtre, lue: false, niveauAlerte: { in: ["ROUGE", "ORANGE"] } },
        include: {
          grossesse: {
            include: { patiente: { select: { id: true, nom: true, prenom: true } } },
          },
        },
        orderBy: { dateSignalement: "desc" },
        take: 20,
      }),
      prisma.journalActivite.findMany({
        where: { utilisateurId: req.user.userId },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: { id: true, action: true, entite: true, entiteId: true, createdAt: true },
      }),
    ]);

    const periodes = moisGLissants(6);
    const evolution = await Promise.all(
      periodes.map(async (periode) => {
        const [patientes, consultations, alertes] = await Promise.all([
          prisma.liaison.count({
            where: {
              medecinId,
              statut: "ACTIVE",
              dateLiaison: { gte: periode.debut, lt: periode.fin },
            },
          }),
          prisma.parametreGrossesse.count({
            where: { ...filtre, dateMesure: { gte: periode.debut, lt: periode.fin } },
          }),
          prisma.signalementSymptome.count({
            where: { ...filtre, dateSignalement: { gte: periode.debut, lt: periode.fin } },
          }),
        ]);
        return { mois: periode.libelle, patientes, consultations, alertes };
      }),
    );

    const parTrimestre = { T1: 0, T2: 0, T3: 0 };
    let ageGestationnelTotal = 0;
    let grossessesTermeProche = 0;

    for (const grossesse of grossessesActives) {
      const semaines = Math.max(0, Math.floor((maintenant - new Date(grossesse.ddr)) / (7 * 24 * 60 * 60 * 1000)));
      ageGestationnelTotal += semaines;
      if (semaines < 14) parTrimestre.T1 += 1;
      else if (semaines < 28) parTrimestre.T2 += 1;
      else parTrimestre.T3 += 1;
      if (semaines >= 37) grossessesTermeProche += 1;
    }

    const niveaux = ["ROUGE", "ORANGE", "VERT", "NON_EVALUE"];
    const alertesParNiveau = niveaux.map((niveau) => ({
      niveau,
      valeur: groupesAlerte.find((groupe) => groupe.niveauAlerte === niveau)?._count?._all ?? 0,
    }));

    const priorite = { ROUGE: 0, ORANGE: 1 };
    const alertesPrioritaires = signalementsRecents
      .sort((a, b) => (priorite[a.niveauAlerte] ?? 9) - (priorite[b.niveauAlerte] ?? 9))
      .slice(0, 3)
      .map((signalement) => ({
        id: signalement.id,
        patienteId: signalement.grossesse?.patiente?.id ?? null,
        prenom: signalement.grossesse?.patiente?.prenom ?? "",
        nom: signalement.grossesse?.patiente?.nom ?? "",
        niveauAlerte: signalement.niveauAlerte,
        dateSignalement: signalement.dateSignalement,
        detailAlerte: signalement.detailAlerte,
      }));

    return res.json({
      genereLe: maintenant,
      synthese: {
        patientesLiees,
        grossessesEnCours,
        alertesNonLues,
        alertesRougesNonLues,
        rendezVousAVenir,
        consultationsCeMois,
        nouvellesPatientesCeMois,
        grossessesTermeProche,
        ageGestationnelMoyen: grossessesActives.length ? Math.round(ageGestationnelTotal / grossessesActives.length) : null,
      },
      evolution,
      alertesParNiveau,
      parTrimestre,
      prochainRendezVous: prochainsRendezVous.map((rdv) => ({
        id: rdv.id,
        grossesseId: rdv.grossesseId,
        patienteId: rdv.grossesse?.patiente?.id ?? null,
        nom: rdv.grossesse?.patiente?.nom ?? "",
        prenom: rdv.grossesse?.patiente?.prenom ?? "",
        dateRdv: rdv.dateRdv,
        motif: rdv.motif,
        statut: rdv.statut,
      })),
      alertesPrioritaires,
      activitesRecentes: activitesRecentes.map((entree) => ({
        id: entree.id,
        action: entree.action,
        entite: entree.entite,
        entiteId: entree.entiteId,
        createdAt: entree.createdAt,
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur lors du chargement des statistiques" });
  }
});

// ===============================================
// CODES D'INVITATION
// ===============================================

router.post("/codes-invitation", async (req, res) => {
  try {
    const suffixe = crypto.randomBytes(4).toString("hex").toUpperCase();
    const code = `MED-${suffixe}`;

    const dateExpiration = new Date();
    dateExpiration.setDate(dateExpiration.getDate() + 7);

    const codeInvitation = await prisma.codeInvitation.create({
      data: { medecinId: req.user.profileId, code, dateExpiration },
    });

    return res.status(201).json(codeInvitation);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.get("/codes-invitation", async (req, res) => {
  try {
    const codes = await prisma.codeInvitation.findMany({
      where: { medecinId: req.user.profileId },
      orderBy: { dateCreation: "desc" },
    });
    return res.json(codes);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// PATIENTES LIEES
// ===============================================

router.get("/patientes", async (req, res) => {
  try {
    const liaisons = await prisma.liaison.findMany({
      where: { medecinId: req.user.profileId, statut: "ACTIVE" },
      include: {
        patiente: {
          include: {
            user: { select: { email: true } },
            grossesses: { where: { statut: "EN_COURS" }, take: 1 },
          },
        },
      },
      orderBy: { dateLiaison: "desc" },
    });
    return res.json(liaisons);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// GROSSESSES D'UNE PATIENTE LIEE
// ===============================================

router.get("/patientes/:patienteId/grossesses", async (req, res) => {
  const { patienteId } = req.params;

  try {
    const lie = await estLieActivement(req.user.profileId, patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const grossesses = await prisma.grossesse.findMany({
      where: { patienteId },
      orderBy: { dateDebutSuivi: "desc" },
    });
    return res.json(grossesses);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// PARAMETRES DE GROSSESSE (consultation + saisie par le médecin)
// ===============================================

// Voir l'historique des mesures d'une grossesse (si la patiente est bien liée à ce médecin)
router.get("/grossesses/:grossesseId/parametres", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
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

// Ajouter une mesure lors d'une consultation
router.post("/grossesses/:grossesseId/parametres", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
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

// Modifier une mesure (uniquement celle que ce médecin a lui-même saisie)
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

// Supprimer une mesure (uniquement celle que ce médecin a lui-même saisie)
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
// ANTECEDENTS MEDICAUX (fiche CPN, section I)
// ===============================================

router.get("/patientes/:patienteId/antecedents", async (req, res) => {
  const { patienteId } = req.params;

  try {
    const lie = await estLieActivement(req.user.profileId, patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const antecedents = await prisma.antecedentsMedicaux.findUnique({ where: { patienteId } });
    // null si jamais renseignés — ce n'est pas une erreur, juste "pas encore rempli"
    return res.json(antecedents);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// Créer ou mettre à jour les antécédents en une seule route (upsert)
router.put("/patientes/:patienteId/antecedents", async (req, res) => {
  const { patienteId } = req.params;

  try {
    const lie = await estLieActivement(req.user.profileId, patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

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

// ===============================================
// MESURES PREVENTIVES (VAT, SP, MII, fer, vermifuge, CDV)
// ===============================================

router.get("/grossesses/:grossesseId/mesures-preventives", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const mesures = await prisma.mesurePreventive.findUnique({ where: { grossesseId } });
    return res.json(mesures);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/grossesses/:grossesseId/mesures-preventives", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

          const donnees = nettoyerChampsDate({ ...req.body }, [
        "vat1Date", "vat2Date", "vat3Date", "vat4Date", "vat5Date",
        "sp1Date", "sp2Date", "sp3Date", "sp3PourVihDate", "vermifugeDate",
      ]);
      delete donnees.id;
      delete donnees.grossesseId;

    const mesures = await prisma.mesurePreventive.upsert({
      where: { grossesseId },
      create: { grossesseId, ...donnees },
      update: donnees,
    });

    return res.json(mesures);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// ACCOUCHEMENT
// ===============================================

router.get("/grossesses/:grossesseId/accouchement", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const accouchement = await prisma.accouchement.findUnique({ where: { grossesseId } });
    return res.json(accouchement);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/grossesses/:grossesseId/accouchement", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const donnees = nettoyerChampsDate({ ...req.body }, ["dateAccouchement", "rdvCpon"]);
    delete donnees.id;
    delete donnees.grossesseId;
    
    const accouchement = await prisma.accouchement.upsert({
      where: { grossesseId },
      create: { grossesseId, ...donnees },
      update: donnees,
    });

    return res.json(accouchement);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// ALERTES DES PATIENTES SUIVIES
// ===============================================

const CHAMPS_SYMPTOME = [
  "pertesSang",
  "cephaleesSeveres",
  "troublesVisuels",
  "oedemesBrutaux",
  "pertesEau",
  "douleursAbdominales",
  "mouvementsFoetauxDiminues",
  "fievre",
  "dyspnee",
  "contractions",
];

const ORDRE_ALERTE = { ROUGE: 0, ORANGE: 1, VERT: 2, NON_EVALUE: 3 };

function formaterAlerte(signalement) {
  const symptomes = {};
  for (const champ of CHAMPS_SYMPTOME) symptomes[champ] = Boolean(signalement[champ]);

  const patiente = signalement.grossesse?.patiente;
  return {
    id: signalement.id,
    patienteId: patiente?.id ?? null,
    grossesseId: signalement.grossesseId,
    nom: patiente?.nom ?? "",
    prenom: patiente?.prenom ?? "",
    dateSignalement: signalement.dateSignalement,
    niveauAlerte: signalement.niveauAlerte,
    detailAlerte: signalement.detailAlerte,
    lue: signalement.lue,
    symptomes,
  };
}

router.get("/alertes", async (req, res) => {
  try {
    const nonLues = String(req.query.nonLues ?? "").toLowerCase() === "true";
    const signalements = await prisma.signalementSymptome.findMany({
      where: {
        grossesse: {
          patiente: {
            liaisons: {
              some: { medecinId: req.user.profileId, statut: "ACTIVE" },
            },
          },
        },
        ...(nonLues ? { lue: false } : {}),
      },
      include: { grossesse: { include: { patiente: true } } },
      orderBy: { dateSignalement: "desc" },
    });

    const alertes = signalements.map(formaterAlerte).sort((a, b) => {
      const priorite = (ORDRE_ALERTE[a.niveauAlerte] ?? 9) - (ORDRE_ALERTE[b.niveauAlerte] ?? 9);
      if (priorite !== 0) return priorite;
      if (a.lue !== b.lue) return a.lue ? 1 : -1;
      return new Date(b.dateSignalement) - new Date(a.dateSignalement);
    });

    return res.json(alertes);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.patch("/alertes/:id/lue", async (req, res) => {
  const { id } = req.params;

  try {
    const signalement = await prisma.signalementSymptome.findUnique({
      where: { id },
      include: { grossesse: true },
    });
    if (!signalement) {
      return res.status(404).json({ error: "Alerte introuvable" });
    }

    const lie = await estLieActivement(req.user.profileId, signalement.grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const alerte = await prisma.signalementSymptome.update({
      where: { id },
      data: { lue: true, dateLecture: new Date() },
    });

    await journaliser(req, "ALERTE_LUE", "SignalementSymptome", id);
    return res.json(alerte);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// RENDEZ-VOUS DE SUIVI PRENATAL
// ===============================================

router.post("/grossesses/:grossesseId/rendez-vous", async (req, res) => {
  const { grossesseId } = req.params;
  const { dateRdv, motif } = req.body;
  const datePlanifiee = new Date(dateRdv);

  if (!dateRdv || Number.isNaN(datePlanifiee.getTime())) {
    return res.status(400).json({ error: "Date de rendez-vous invalide" });
  }

  // Une tolérance d'une minute évite les faux positifs liés au temps de transmission.
  if (datePlanifiee.getTime() < Date.now() - 60_000) {
    return res.status(400).json({ error: "La date du rendez-vous ne peut pas être dans le passé" });
  }

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }

    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const rendezVous = await prisma.rendezVous.create({
      data: {
        grossesseId,
        dateRdv: datePlanifiee,
        motif: motif?.trim() || null,
        statut: "PLANIFIE",
        creeParUserId: req.user.userId,
      },
    });

    await journaliser(req, "RDV_PLANIFIE", "RendezVous", rendezVous.id, {
      grossesseId,
      dateRdv: rendezVous.dateRdv,
    });

    return res.status(201).json(rendezVous);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

const STATUTS_RDV = ["PLANIFIE", "CONFIRME", "TERMINE", "ANNULE"];

router.get("/rendez-vous", async (req, res) => {
  try {
    const rendezVous = await prisma.rendezVous.findMany({
      where: {
        grossesse: {
          patiente: {
            liaisons: {
              some: { medecinId: req.user.profileId, statut: "ACTIVE" },
            },
          },
        },
      },
      include: {
        grossesse: { include: { patiente: { select: { id: true, nom: true, prenom: true } } } },
      },
      orderBy: { dateRdv: "asc" },
    });

    return res.json(
      rendezVous.map((rdv) => ({
        id: rdv.id,
        grossesseId: rdv.grossesseId,
        patienteId: rdv.grossesse?.patiente?.id ?? null,
        nom: rdv.grossesse?.patiente?.nom ?? "",
        prenom: rdv.grossesse?.patiente?.prenom ?? "",
        dateRdv: rdv.dateRdv,
        motif: rdv.motif,
        statut: rdv.statut,
      })),
    );
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.patch("/rendez-vous/:id/statut", async (req, res) => {
  const { id } = req.params;
  const statut = String(req.body?.statut || "").toUpperCase();

  if (!STATUTS_RDV.includes(statut)) {
    return res.status(400).json({ error: "Statut de rendez-vous invalide" });
  }

  try {
    const rendezVous = await prisma.rendezVous.findUnique({
      where: { id },
      include: { grossesse: { select: { patienteId: true } } },
    });
    if (!rendezVous) return res.status(404).json({ error: "Rendez-vous introuvable" });

    const lie = await estLieActivement(req.user.profileId, rendezVous.grossesse.patienteId);
    if (!lie) return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });

    const misAJour = await prisma.rendezVous.update({
      where: { id },
      data: { statut },
    });

    await journaliser(req, "RDV_STATUT_MODIFIE", "RendezVous", id, {
      ancienStatut: rendezVous.statut,
      nouveauStatut: statut,
    });

    return res.json(misAJour);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// RÉSULTATS D'EXAMENS (laboratoire / échographie)
// ===============================================

const TYPES_RESULTAT = ["LABORATOIRE", "ECHOGRAPHIE", "AUTRE"];

router.get("/grossesses/:grossesseId/resultats", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const resultats = await prisma.resultatExamen.findMany({
      where: { grossesseId },
      include: { creeParUser: { select: { email: true } } },
      orderBy: { dateResultat: "desc" },
    });
    return res.json(resultats);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.post("/grossesses/:grossesseId/resultats", async (req, res) => {
  const { grossesseId } = req.params;
  const { type, titre, dateResultat, description, conclusion } = req.body;

  if (!TYPES_RESULTAT.includes(type) || !titre?.trim()) {
    return res.status(400).json({ error: "Type et titre du résultat requis" });
  }

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const resultat = await prisma.resultatExamen.create({
      data: {
        grossesseId,
        type,
        titre: titre.trim(),
        dateResultat: dateResultat ? new Date(dateResultat) : new Date(),
        description: description?.trim() || null,
        conclusion: conclusion?.trim() || null,
        creeParUserId: req.user.userId,
      },
    });

    await journaliser(req, "RESULTAT_EXAMEN_AJOUTE", "ResultatExamen", resultat.id, {
      grossesseId,
      type,
    });
    return res.status(201).json(resultat);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.delete("/resultats/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const resultat = await prisma.resultatExamen.findUnique({
      where: { id },
      include: { grossesse: true },
    });
    if (!resultat) {
      return res.status(404).json({ error: "Résultat introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, resultat.grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    await prisma.resultatExamen.delete({ where: { id } });
    await journaliser(req, "RESULTAT_EXAMEN_SUPPRIME", "ResultatExamen", id);
    return res.status(204).send();
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

// ===============================================
// SUIVI À LA MATERNITÉ (après référence / accouchement)
// ===============================================

router.get("/grossesses/:grossesseId/suivi-maternite", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const accouchement = await prisma.accouchement.findUnique({ where: { grossesseId } });
    if (!accouchement) {
      return res.json(null);
    }

    const suivi = await prisma.suiviMaternite.findUnique({
      where: { accouchementId: accouchement.id },
    });
    return res.json(suivi);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

router.put("/grossesses/:grossesseId/suivi-maternite", async (req, res) => {
  const { grossesseId } = req.params;

  try {
    const grossesse = await prisma.grossesse.findUnique({ where: { id: grossesseId } });
    if (!grossesse) {
      return res.status(404).json({ error: "Grossesse introuvable" });
    }
    const lie = await estLieActivement(req.user.profileId, grossesse.patienteId);
    if (!lie) {
      return res.status(403).json({ error: "Vous n'êtes pas lié à cette patiente" });
    }

    const accouchement = await prisma.accouchement.findUnique({ where: { grossesseId } });
    if (!accouchement) {
      return res
        .status(409)
        .json({ error: "Enregistrez d'abord les informations d'accouchement" });
    }

    const donnees = nettoyerChampsDate({ ...req.body }, ["date"]);
    delete donnees.id;
    delete donnees.accouchementId;

    const suivi = await prisma.suiviMaternite.upsert({
      where: { accouchementId: accouchement.id },
      create: { accouchementId: accouchement.id, ...donnees },
      update: donnees,
    });

    await journaliser(req, "SUIVI_MATERNITE", "SuiviMaternite", suivi.id, { grossesseId });
    return res.json(suivi);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur" });
  }
});

export default router;
