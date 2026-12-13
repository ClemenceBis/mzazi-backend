import { prisma } from "../db.js";

// Trace les actions sensibles (connexions, validations, accès aux dossiers, ...).
// Le journal ne doit jamais faire échouer l'action métier principale.
export async function journaliser(req, action, entite = null, entiteId = null, details = null) {
  try {
    await prisma.journalActivite.create({
      data: {
        utilisateurId: req?.user?.userId ?? null,
        action,
        entite,
        entiteId,
        details:
          details == null
            ? null
            : typeof details === "string"
              ? details
              : JSON.stringify(details),
      },
    });
  } catch (err) {
    console.error("Journal d'activité :", err.message);
  }
}
