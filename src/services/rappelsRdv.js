import { prisma } from "../db.js";
import { envoyerMail } from "./mailer.js";

const INTERVALLE_MS = 60_000;
let minuteur = null;
let enCours = false;

function formatDateFr(date) {
  return new Date(date).toLocaleString("fr-FR", {
    dateStyle: "full",
    timeStyle: "short",
  });
}

function texteRappel({ prenom, dateRdv, motif, delai }) {
  const quand = formatDateFr(dateRdv);
  const motifTexte = motif?.trim() ? `\nMotif : ${motif.trim()}` : "";
  return [
    `Bonjour ${prenom || ""},`.trim(),
    "",
    `Ceci est un rappel : votre rendez-vous prénatal est prévu dans ${delai}.`,
    `Date et heure : ${quand}.${motifTexte}`,
    "",
    "Si vous ne pouvez pas vous présenter, veuillez contacter votre équipe de suivi.",
    "",
    "— Mzazi, suivi de grossesse",
  ].join("\n");
}

async function envoyerRappel(rdv, type) {
  const email = rdv.grossesse?.patiente?.user?.email;
  if (!email) return false;

  const delai = type === "24h" ? "les 24 prochaines heures" : "la prochaine heure";
  const sujet = type === "24h" ? "Rappel : rendez-vous prénatal dans 24 heures" : "Rappel : rendez-vous prénatal dans 1 heure";
  const prenom = rdv.grossesse?.patiente?.prenom;
  const text = texteRappel({ prenom, dateRdv: rdv.dateRdv, motif: rdv.motif, delai });
  const html = `<p>Bonjour ${prenom || ""},</p>
<p>Ceci est un rappel : votre rendez-vous prénatal est prévu dans <strong>${delai}</strong>.</p>
<p><strong>Date et heure :</strong> ${formatDateFr(rdv.dateRdv)}${rdv.motif?.trim() ? `<br><strong>Motif :</strong> ${rdv.motif.trim()}` : ""}</p>
<p>Si vous ne pouvez pas vous présenter, veuillez contacter votre équipe de suivi.</p>
<p>— Mzazi, suivi de grossesse</p>`;

  const resultat = await envoyerMail({ to: email, subject: sujet, text, html });
  return resultat.envoye;
}

export async function traiterRappelsRdv() {
  if (enCours) return;
  enCours = true;
  try {
    const maintenant = new Date();
    const dans24h = new Date(maintenant.getTime() + 24 * 60 * 60 * 1000);
    const dans1h = new Date(maintenant.getTime() + 60 * 60 * 1000);

    const rendezVous = await prisma.rendezVous.findMany({
      where: {
        statut: { in: ["PLANIFIE", "CONFIRME"] },
        dateRdv: { gt: maintenant },
        OR: [
          { rappel24hEnvoye: false, dateRdv: { lte: dans24h } },
          { rappel1hEnvoye: false, dateRdv: { lte: dans1h } },
        ],
      },
      include: {
        grossesse: {
          include: {
            patiente: {
              include: { user: { select: { email: true } } },
            },
          },
        },
      },
      orderBy: { dateRdv: "asc" },
    });

    for (const rdv of rendezVous) {
      const dateRdv = new Date(rdv.dateRdv);
      const msAvant = dateRdv.getTime() - maintenant.getTime();

      if (!rdv.rappel24hEnvoye && msAvant <= 24 * 60 * 60 * 1000) {
        try {
          const envoye = await envoyerRappel(rdv, "24h");
          if (envoye) {
            await prisma.rendezVous.update({ where: { id: rdv.id }, data: { rappel24hEnvoye: true } });
            rdv.rappel24hEnvoye = true;
          }
        } catch (err) {
          console.error("[rappels-rdv] échec rappel 24h", rdv.id, err.message);
        }
      }

      if (!rdv.rappel1hEnvoye && msAvant <= 60 * 60 * 1000) {
        try {
          const envoye = await envoyerRappel(rdv, "1h");
          if (envoye) {
            await prisma.rendezVous.update({ where: { id: rdv.id }, data: { rappel1hEnvoye: true } });
            rdv.rappel1hEnvoye = true;
          }
        } catch (err) {
          console.error("[rappels-rdv] échec rappel 1h", rdv.id, err.message);
        }
      }
    }
  } catch (err) {
    console.error("[rappels-rdv] erreur traitement", err.message);
  } finally {
    enCours = false;
  }
}

export function demarrerRappelsRdv() {
  if (minuteur) return;
  traiterRappelsRdv().catch((err) => console.error("[rappels-rdv] démarrage", err.message));
  minuteur = setInterval(() => {
    traiterRappelsRdv().catch((err) => console.error("[rappels-rdv]", err.message));
  }, INTERVALLE_MS);
  if (typeof minuteur.unref === "function") minuteur.unref();
  console.log("[rappels-rdv] planificateur démarré (contrôle toutes les minutes)");
}
