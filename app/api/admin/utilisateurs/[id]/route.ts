
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const ROLES = [
  "ADMIN",
  "PROVISEUR",
  "SURVEILLANT",
  "PROFESSEUR",
] as const;

type Role = (typeof ROLES)[number];

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function verifierAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "ADMIN") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function texte(valeur: unknown): string {
  return typeof valeur === "string" ? valeur.trim() : "";
}

function roleValide(valeur: unknown): valeur is Role {
  return (
    typeof valeur === "string" &&
    ROLES.includes(valeur as Role)
  );
}

function reponseErreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function emailValide(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  const session = await verifierAdmin();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  const { id } = await context.params;

  if (!id?.trim()) {
    return reponseErreur("Identifiant invalide.", 400);
  }

  try {
    const body: unknown = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return reponseErreur("Données invalides.", 400);
    }

    const donnees = body as Record<string, unknown>;

    const utilisateurExistant = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        nom: true,
        prenom: true,
        email: true,
        telephone: true,
        role: true,
        actif: true,
      },
    });

    if (!utilisateurExistant) {
      return reponseErreur(
        "Utilisateur introuvable.",
        404
      );
    }

    // Activation ou désactivation du compte.
    if (
      donnees.action === "activer" ||
      donnees.action === "desactiver"
    ) {
      const actif = donnees.action === "activer";

      if (!actif && session.id === id) {
        return reponseErreur(
          "Tu ne peux pas désactiver ton propre compte.",
          400
        );
      }

      if (
        !actif &&
        utilisateurExistant.role === "ADMIN" &&
        utilisateurExistant.actif
      ) {
        const nombreAdminsActifs =
          await prisma.user.count({
            where: {
              role: "ADMIN",
              actif: true,
            },
          });

        if (nombreAdminsActifs <= 1) {
          return reponseErreur(
            "Impossible de désactiver le dernier administrateur actif.",
            400
          );
        }
      }

      const utilisateur = await prisma.user.update({
        where: { id },
        data: { actif },
        select: {
          id: true,
          nom: true,
          prenom: true,
          email: true,
          telephone: true,
          role: true,
          actif: true,
          createdAt: true,
        },
      });

      return NextResponse.json({
        message: actif
          ? "Utilisateur activé avec succès."
          : "Utilisateur désactivé avec succès.",
        utilisateur,
      });
    }

    // Modification des informations du compte.
    const nom = texte(donnees.nom);
    const prenom = texte(donnees.prenom);
    const email = texte(donnees.email).toLowerCase();
    const telephone = texte(donnees.telephone);
    const role = texte(donnees.role);

    if (!nom || !prenom || !email) {
      return reponseErreur(
        "Nom, prénom et email sont obligatoires.",
        400
      );
    }

    if (!roleValide(role)) {
      return reponseErreur(
        "Veuillez sélectionner un rôle valide.",
        400
      );
    }

    if (!emailValide(email)) {
      return reponseErreur(
        "Adresse email invalide.",
        400
      );
    }

    const emailUtilise = await prisma.user.findFirst({
      where: {
        email,
        NOT: { id },
      },
      select: { id: true },
    });

    if (emailUtilise) {
      return reponseErreur(
        "Cette adresse email est déjà utilisée.",
        409
      );
    }

    // Protection du dernier administrateur actif.
    if (
      utilisateurExistant.role === "ADMIN" &&
      role !== "ADMIN" &&
      utilisateurExistant.actif
    ) {
      const nombreAdminsActifs =
        await prisma.user.count({
          where: {
            role: "ADMIN",
            actif: true,
          },
        });

      if (nombreAdminsActifs <= 1) {
        return reponseErreur(
          "Impossible de retirer le rôle du dernier administrateur actif.",
          400
        );
      }
    }

    if (session.id === id && role !== "ADMIN") {
      return reponseErreur(
        "Tu ne peux pas retirer ton propre rôle ADMIN.",
        400
      );
    }

    // Modification du compte et synchronisation du profil.
    const utilisateur = await prisma.$transaction(
      async (tx) => {
        const utilisateurModifie =
          await tx.user.update({
            where: { id },
            data: {
              nom,
              prenom,
              email,
              telephone: telephone || null,
              role,
            },
            select: {
              id: true,
              nom: true,
              prenom: true,
              email: true,
              telephone: true,
              role: true,
              actif: true,
              createdAt: true,
            },
          });

        if (role === "PROFESSEUR") {
          // Créer le profil s'il n'existe pas.
          // Le réactiver s'il avait été désactivé.
          await tx.professeur.upsert({
            where: {
              userId: utilisateurModifie.id,
            },
            create: {
              userId: utilisateurModifie.id,
              specialite: null,
              actif: true,
            },
            update: {
              actif: true,
            },
          });
        } else if (
          utilisateurExistant.role === "PROFESSEUR"
        ) {
          // Le compte n'est plus professeur :
          // conserver le profil et le désactiver.
          await tx.professeur.updateMany({
            where: {
              userId: utilisateurModifie.id,
            },
            data: {
              actif: false,
            },
          });
        }

        return utilisateurModifie;
      }
    );

    return NextResponse.json({
      message: "Utilisateur modifié avec succès.",
      utilisateur,
    });
  } catch (erreur) {
    if (
      erreur instanceof
        Prisma.PrismaClientKnownRequestError &&
      erreur.code === "P2002"
    ) {
      return reponseErreur(
        "Cette adresse email est déjà utilisée.",
        409
      );
    }

    console.error("Erreur PATCH utilisateur :", erreur);

    return reponseErreur(
      "Impossible de modifier cet utilisateur.",
      500
    );
  }
}
