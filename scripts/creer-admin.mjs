
import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const prisma = new PrismaClient();
const rl = createInterface({ input: stdin, output: stdout });

async function main() {
  const nom = (await rl.question("Nom de l'administrateur : ")).trim();
  const prenom = (await rl.question("Prénom : ")).trim();
  const email = (
    await rl.question("Adresse e-mail : ")
  ).trim().toLowerCase();

  const password = process.env.ADMIN_PASSWORD;

  if (!nom || !prenom || !email || !email.includes("@")) {
    throw new Error("Nom, prénom et adresse e-mail valides obligatoires.");
  }

  if (!password || password.length < 12) {
    throw new Error(
      "Définis ADMIN_PASSWORD avec un mot de passe d'au moins 12 caractères.",
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    throw new Error(
      "Cette adresse e-mail existe déjà. Aucun compte n'a été modifié.",
    );
  }

  const passwordHash = await hash(password, 12);

  await prisma.user.create({
    data: {
      nom,
      prenom,
      email,
      passwordHash,
      role: "ADMIN",
      actif: true,
      doitChangerMotDePasse: true,
    },
  });

  console.log("Compte ADMIN créé avec succès.");
  console.log("E-mail :", email);
  console.log("Mot de passe : défini (non affiché).");
}

main()
  .catch((error) => {
    console.error("Création du compte impossible :", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    rl.close();
    await prisma.$disconnect();
  });
