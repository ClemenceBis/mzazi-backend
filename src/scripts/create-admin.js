import "dotenv/config";
import bcrypt from "bcrypt";
import { prisma } from "../db.js";

// Usage : npx tsx src/scripts/create-admin.js email@exemple.com MotDePasse123
async function main() {
  const [, , email, password] = process.argv;

  if (!email || !password) {
    console.error("Usage : npx tsx src/scripts/create-admin.js <email> <mot_de_passe>");
    process.exit(1);
  }

  const existant = await prisma.utilisateur.findUnique({ where: { email } });
  if (existant) {
    console.error("Un compte avec cet email existe déjà.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const admin = await prisma.utilisateur.create({
    data: {
      email,
      passwordHash,
      role: "ADMIN",
      administrateur: {
        create: { nom: "Administrateur", prenom: "Système" },
      },
    },
    include: { administrateur: true },
  });

  console.log("Compte admin créé avec succès :");
  console.log({ id: admin.id, email: admin.email, role: admin.role });
}

main()
  .catch((err) => {
    console.error("Erreur :", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });