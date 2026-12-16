
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = "albertinochristophe030@gmail.com";

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      nom: true,
      prenom: true,
      email: true,
      role: true,
      actif: true,
    },
  });

  if (!user) {
    console.log("AUCUN COMPTE TROUVE");
    return;
  }

  console.log("Compte trouvé :");
  console.log(user);
}

main()
  .catch((error) => {
    console.error("Erreur :", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
