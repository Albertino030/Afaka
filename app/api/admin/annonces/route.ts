
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";

const ROLES_AUTORISES = [
  "ADMIN",
  "PROVISEUR",
  "SURVEILLANT",
  "PROFESSEUR",
] as const;

async function verifierUtilisateur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);
  if (!session) return null;

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nom: true,
      prenom: true,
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

// GET : tous les utilisateurs actifs peuvent consulter les annonces publiées.
// Le Proviseur peut également consulter les brouillons et les annonces archivées.
export async function GET() {
  try {
    const utilisateur = await verifierUtilisateur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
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
          : { statut: "PUBLIEE" },
      include: {
        auteur: {
          select: {
            id: true,
            nom: true,
            prenom: true,
          },
        },
      },
      orderBy: [
        { publieeLe: "desc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      role: utilisateur.role,
      sessionId: utilisateur.id,
      annonces,
    });
  } catch (error) {
    console.error("GET annonces Proviseur :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les annonces." },
      { status: 500 }
    );
  }
}

// POST : seul le Proviseur peut créer une annonce.
export async function POST(request: NextRequest) {
  try {
    const utilisateur = await verifierUtilisateur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    if (utilisateur.role !== "PROVISEUR") {
      return NextResponse.json(
        { message: "Seul le Proviseur peut créer une annonce." },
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
      include: {
        auteur: {
          select: {
            id: true,
            nom: true,
            prenom: true,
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
