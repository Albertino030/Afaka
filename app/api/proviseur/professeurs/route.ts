
import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

// Vérifier la session du PROVISEUR
async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const session = await verifierSession(token);

    if (session.role !== "PROVISEUR") {
      return null;
    }

    return session;
  } catch (error) {
    console.error("Vérification session proviseur :", error);
    return null;
  }
}

// GET : récupérer la liste des professeurs actifs
export async function GET() {
  await connection();
  try {
    const session = await verifierProviseur();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé. Connectez-vous avec un compte PROVISEUR." },
        { status: 401 }
      );
    }

    const professeurs = await prisma.professeur.findMany({
      where: {
        actif: true,
        user: {
          actif: true,
          role: "PROFESSEUR",
        },
      },
      select: {
        id: true,
        user: {
          select: {
            nom: true,
            prenom: true,
          },
        },
      },
      orderBy: {
        user: {
          nom: "asc",
        },
      },
    });

    return NextResponse.json({
      professeurs: professeurs.map((professeur) => ({
        id: professeur.id,
        nom: professeur.user.nom,
        prenom: professeur.user.prenom,
      })),
    });
  } catch (error) {
    console.error("GET /api/proviseur/professeurs :", error);

    return NextResponse.json(
      { message: "Impossible de charger la liste des professeurs." },
      { status: 500 }
    );
  }
}
