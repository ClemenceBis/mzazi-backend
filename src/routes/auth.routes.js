import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../db.js";
import { journaliser } from "../utils/journal.js";

const router = express.Router();

// ---------------------------------------------
// INSCRIPTION MEDECIN
// Le compte est créé avec statutValidation = EN_ATTENTE
// Il ne pourra pas se connecter tant qu'un admin ne l'a pas validé
// ---------------------------------------------
router.post("/register/medecin", async (req, res) => {
  const { email, password, nom, prenom, specialite, numeroOrdre, telephone } = req.body;

  if (!email || !password || !nom || !prenom || !specialite || !numeroOrdre) {
    return res.status(400).json({ error: "Champs obligatoires manquants" });
  }

  try {
    const emailExistant = await prisma.utilisateur.findUnique({ where: { email } });
    if (emailExistant) {
      return res.status(409).json({ error: "Cet email est déjà utilisé" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Transaction : on crée l'utilisateur ET le profil médecin ensemble
    // Si l'un échoue, l'autre est annulé (évite les comptes orphelins)
    const resultat = await prisma.$transaction(async (tx) => {
      const utilisateur = await tx.utilisateur.create({
        data: { email, passwordHash, role: "MEDECIN" },
      });

      const medecin = await tx.medecin.create({
        data: {
          userId: utilisateur.id,
          nom,
          prenom,
          specialite,
          numeroOrdre,
          telephone,
          statutValidation: "EN_ATTENTE",
        },
      });

      return { utilisateur, medecin };
    });

    return res.status(201).json({
      message: "Compte créé avec succès. Il doit être validé par un administrateur avant de pouvoir vous connecter.",
      medecinId: resultat.medecin.id,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur lors de l'inscription" });
  }
});

// ---------------------------------------------
// INSCRIPTION PATIENTE
// Compte actif immédiatement, pas de validation admin requise
// ---------------------------------------------
router.post("/register/patiente", async (req, res) => {
  const {
    email, password, nom, prenom, dateNaissance, telephone, adresse, groupeSanguin,
    etatCivil, occupation, nomPartenaire, taille,
  } = req.body;

  if (!email || !password || !nom || !prenom || !dateNaissance) {
    return res.status(400).json({ error: "Champs obligatoires manquants" });
  }

  try {
    const emailExistant = await prisma.utilisateur.findUnique({ where: { email } });
    if (emailExistant) {
      return res.status(409).json({ error: "Cet email est déjà utilisé" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const resultat = await prisma.$transaction(async (tx) => {
      const utilisateur = await tx.utilisateur.create({
        data: { email, passwordHash, role: "PATIENTE" },
      });

      const patiente = await tx.patiente.create({
        data: {
          userId: utilisateur.id,
          nom,
          prenom,
          dateNaissance: new Date(dateNaissance),
          telephone,
          adresse,
          groupeSanguin,
          etatCivil,
          occupation,
          nomPartenaire,
          taille: taille ? parseFloat(taille) : undefined,
        },
      });

      return { utilisateur, patiente };
    });

    // Connexion automatique après inscription (pas besoin de validation)
    const token = jwt.sign(
      {
        userId: resultat.utilisateur.id,
        role: "PATIENTE",
        profileId: resultat.patiente.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      message: "Compte créé avec succès",
      token,
      patienteId: resultat.patiente.id,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur lors de l'inscription" });
  }
});

// ---------------------------------------------
// CONNEXION (commune médecin / patiente / admin)
// ---------------------------------------------
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email et mot de passe requis" });
  }

  try {
    const utilisateur = await prisma.utilisateur.findUnique({
      where: { email },
      include: { medecin: true, patiente: true, administrateur: true },
    });

    if (!utilisateur) {
      return res.status(401).json({ error: "Identifiants incorrects" });
    }

    if (!utilisateur.isActive) {
      return res.status(403).json({ error: "Ce compte a été désactivé" });
    }

    const motDePasseValide = await bcrypt.compare(password, utilisateur.passwordHash);
    if (!motDePasseValide) {
      return res.status(401).json({ error: "Identifiants incorrects" });
    }

    // Vérification spécifique pour les médecins : le compte doit être validé
    if (utilisateur.role === "MEDECIN") {
      if (utilisateur.medecin.statutValidation === "EN_ATTENTE") {
        return res.status(403).json({
          error: "Votre compte est en attente de validation par un administrateur",
        });
      }
      if (utilisateur.medecin.statutValidation === "REJETE") {
        return res.status(403).json({
          error: "Votre demande d'inscription a été rejetée",
        });
      }
    }

    const profil =
      utilisateur.medecin || utilisateur.patiente || utilisateur.administrateur || null;

    await journaliser(req, "CONNEXION", "Utilisateur", utilisateur.id);

    const token = jwt.sign(
      {
        userId: utilisateur.id,
        role: utilisateur.role,
        profileId: profil ? profil.id : null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      token,
      role: utilisateur.role,
      profil,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erreur serveur lors de la connexion" });
  }
});

export default router;
