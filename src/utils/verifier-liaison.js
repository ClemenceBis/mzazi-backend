import { prisma } from "../db.js";

// Retourne true si le médecin est lié activement à cette patiente, false sinon
export async function estLieActivement(medecinId, patienteId) {
  const liaison = await prisma.liaison.findUnique({
    where: {
      medecinId_patienteId: { medecinId, patienteId },
    },
  });

  return Boolean(liaison && liaison.statut === "ACTIVE");
}
