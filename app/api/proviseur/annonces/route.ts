
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";

const ROLES_AUTORISES = [
  "ADMIN",
  "PROVISEUR",
  "SURVEILLANT",
  "PROFESSEUR",
] as const;

async function obtenirUtilisateur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);

  if (!session?.id) return null;

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nom: true,
      prenom: true,
      email: true,
      role: true,
      actif: true,
    },
  });

  if (
    !utilisateur ||
    !utilisateur.actif ||
    !ROLES_AUTORISES.includes(
      utilisateur.role as (typeof ROLES_AUTORISES)[number]
    )
  ) {
    return null;
  }

  return utilisateur;
}

// GET : annonces publiées visibles par tous.
// Le Proviseur voit également ses propres brouillons et annonces archivées.
export async function GET() {
  try {
    const utilisateur = await obtenirUtilisateur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Session invalide ou accès refusé." },
        { status: 401 }
      );
    }

    const annonces = await prisma.annonce.findMany({
      where:
        utilisateur.role === "PROVISEUR"
          ? {
              OR: [
                { statut: "PUBLIEE" },
                { auteurId: utilisateur.id },
              ],
            }
          : {
              statut: "PUBLIEE",
            },

      select: {
        id: true,
        titre: true,
        contenu: true,
        statut: true,
        publieeLe: true,
        createdAt: true,

        auteur: {
          select: {
            id: true,
            nom: true,
            prenom: true,
            role: true,
          },
        },

        anneeScolaire: {
          select: {
            id: true,
            libelle: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      role: utilisateur.role,
      sessionId: utilisateur.id,
      annonces,
      total: annonces.length,
    });
  } catch (error) {
    console.error("GET annonces :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les annonces." },
      { status: 500 }
    );
  }
}

// POST : création d'une annonce par le Proviseur.
export async function POST(request: Request) {
  try {
    const utilisateur = await obtenirUtilisateur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Session invalide ou accès refusé." },
        { status: 401 }
      );
    }

    if (utilisateur.role !== "PROVISEUR") {
      return NextResponse.json(
        { message: "Seul le Proviseur peut créer une annonce ici." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const titre =
      typeof body.titre === "string" ? body.titre.trim() : "";

    const contenu =
      typeof body.contenu === "string" ? body.contenu.trim() : "";

    if (!titre || !contenu) {
      return NextResponse.json(
        { message: "Le titre et le contenu sont obligatoires." },
        { status: 400 }
      );
    }

    if (titre.length > 200) {
      return NextResponse.json(
        { message: "Le titre ne doit pas dépasser 200 caractères." },
        { status: 400 }
      );
    }

    const anneeActive = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      select: { id: true },
    });

    const annonce = await prisma.annonce.create({
      data: {
        titre,
        contenu,
        statut: "BROUILLON",
        auteurId: utilisateur.id,
        anneeScolaireId: anneeActive?.id ?? null,
      },
      select: {
        id: true,
        titre: true,
        contenu: true,
        statut: true,
        publieeLe: true,
        createdAt: true,

        auteur: {
          select: {
            id: true,
            nom: true,
            prenom: true,
          },
        },

        anneeScolaire: {
          select: {
            id: true,
            libelle: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Annonce enregistrée comme brouillon.",
        annonce,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST annonce Proviseur :", error);

    return NextResponse.json(
      { message: "Impossible de créer l'annonce." },
      { status: 500 }
    );
  }
}
