import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const ROLES_AUTORISES = ["PROVISEUR", "ADMIN"] as const;

export async function GET() {
  await connection();
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Connexion requise." },
        { status: 401 }
      );
    }

    const session = await verifierSession(token);

    if (!session) {
      return NextResponse.json(
        { message: "Session invalide ou expirée." },
        { status: 401 }
      );
    }

    if (!ROLES_AUTORISES.includes(session.role as any)) {
      return NextResponse.json(
        {
          message:
            "Accès réservé au Proviseur ou à l'Administrateur.",
        },
        { status: 403 }
      );
    }

    const utilisateur = await prisma.user.findUnique({
      where: {
        id: session.id,
      },
      select: {
        id: true,
        actif: true,
        role: true,
      },
    });

    if (
      !utilisateur ||
      !utilisateur.actif ||
      !ROLES_AUTORISES.includes(utilisateur.role as any)
    ) {
      return NextResponse.json(
        {
          message: "Compte inactif ou accès refusé.",
        },
        { status: 403 }
      );
    }

    const anneeScolaire =
      await prisma.anneeScolaire.findFirst({
        where: {
          active: true,
          cloturee: false,
        },
        select: {
          id: true,
          libelle: true,
        },
      });

    if (!anneeScolaire) {
      return NextResponse.json({
        anneeScolaire: null,
        presences: [],
        message: "Aucune année scolaire active.",
      });
    }

    const presences =
      await prisma.presencePersonnel.findMany({
        where: {
          anneeScolaireId: anneeScolaire.id,
          user: {
            role: "PROFESSEUR",
          },
        },

        include: {
          user: {
            select: {
              id: true,
              nom: true,
              prenom: true,
              email: true,
              telephone: true,

              professeur: {
                select: {
                  specialite: true,
                },
              },
            },
          },
        },

        orderBy: [
          {
            datePresence: "desc",
          },
          {
            heureArrivee: "desc",
          },
        ],
      });

    return NextResponse.json({
      anneeScolaire,
      presences,
    });
  } catch (error) {
    console.error(
      "GET /api/proviseur/presences :",
      error
    );

    return NextResponse.json(
      {
        message:
          "Erreur lors du chargement des présences.",
      },
      { status: 500 }
    );
  }
}