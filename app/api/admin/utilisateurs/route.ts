
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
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

function emailValide(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function reponseErreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// GET : récupérer les utilisateurs
export async function GET() {
  const session = await verifierAdmin();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const utilisateurs = await prisma.user.findMany({
      select: {
        id: true,
        nom: true,
        prenom: true,
        email: true,
        telephone: true,
        role: true,
        actif: true,
        doitChangerMotDePasse: true,
        createdAt: true,
      },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    });

    return NextResponse.json({ utilisateurs });
  } catch (erreur) {
    console.error("Erreur GET utilisateurs :", erreur);

    return reponseErreur(
      "Impossible de charger les utilisateurs.",
      500
    );
  }
}

// POST : créer un utilisateur
export async function POST(request: Request) {
  const session = await verifierAdmin();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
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

    const nom = texte(donnees.nom);
    const prenom = texte(donnees.prenom);
    const email = texte(donnees.email).toLowerCase();
    const telephone = texte(donnees.telephone);
    const roleBrut = donnees.role;
    const role = texte(roleBrut);

    console.log("Diagnostic création utilisateur :", {
      roleRecu: roleBrut,
      roleNormalise: role,
      rolesAutorises: ROLES,
    });

    if (!nom || !prenom || !email) {
      return reponseErreur(
        "Le nom, le prénom et l'email sont obligatoires.",
        400
      );
    }

    if (!roleValide(role)) {
      return reponseErreur(
        "Veuillez sélectionner un rôle valide : Administrateur, Proviseur, Surveillant ou Professeur.",
        400
      );
    }

    if (!emailValide(email)) {
      return reponseErreur("Adresse email invalide.", 400);
    }

    const existant = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existant) {
      return reponseErreur(
        "Cette adresse email est déjà utilisée.",
        409
      );
    }

    // Génération du mot de passe temporaire.
    const motDePasseTemporaire =
      randomBytes(12).toString("base64url");

    const passwordHash = await hash(
      motDePasseTemporaire,
      12
    );

    // Création du compte et du profil professeur dans
    // une seule transaction.
    const utilisateur = await prisma.$transaction(
      async (tx) => {
        const nouvelUtilisateur = await tx.user.create({
          data: {
            nom,
            prenom,
            email,
            telephone: telephone || null,
            role,
            passwordHash,
            actif: true,
            doitChangerMotDePasse: true,
          },
          select: {
            id: true,
            nom: true,
            prenom: true,
            email: true,
            telephone: true,
            role: true,
            actif: true,
            doitChangerMotDePasse: true,
            createdAt: true,
          },
        });

        // Si le compte est un professeur, créer son profil.
        if (role === "PROFESSEUR") {
          await tx.professeur.create({
            data: {
              userId: nouvelUtilisateur.id,
              specialite: null,
              actif: true,
            },
          });
        }

        return nouvelUtilisateur;
      }
    );

    return NextResponse.json(
      {
        message: "Utilisateur créé avec succès.",
        utilisateur,
        motDePasseTemporaire,
      },
      { status: 201 }
    );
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

    console.error("Erreur POST utilisateurs :", erreur);

    return reponseErreur(
      "Impossible de créer l'utilisateur.",
      500
    );
  }
}
