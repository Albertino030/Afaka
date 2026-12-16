
import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  verifierSession,
} from "@/lib/auth";

export async function GET() {
  await connection();
  try {
    // 1. Vérifier la session
    const cookieStore = await cookies();
    const token =
      cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Vous devez vous connecter." },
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

    // 2. Vérifier le rôle
    if (session.role !== "PROFESSEUR") {
      return NextResponse.json(
        { message: "Accès réservé aux professeurs." },
        { status: 403 }
      );
    }

    // 3. Vérifier le compte utilisateur et le profil professeur
    const utilisateur = await prisma.user.findUnique({
      where: {
        id: session.id,
      },
      select: {
        id: true,
        nom: true,
        prenom: true,
        actif: true,
        professeur: {
          select: {
            id: true,
            actif: true,
          },
        },
      },
    });

    if (!utilisateur || !utilisateur.actif) {
      return NextResponse.json(
        {
          message:
            "Votre compte est introuvable ou désactivé.",
        },
        { status: 403 }
      );
    }

    const professeur = utilisateur.professeur;

    if (!professeur || !professeur.actif) {
      return NextResponse.json(
        {
          message:
            "Votre profil professeur est introuvable ou désactivé.",
        },
        { status: 403 }
      );
    }

    // 4. Récupérer l'année scolaire active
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
        emploisDuTemps: [],
        anneeScolaire: null,
        message:
          "Aucune année scolaire active n'est disponible.",
      });
    }

    // 5. Récupérer les séances du professeur connecté
    const emploisDuTemps =
      await prisma.emploiDuTemps.findMany({
        where: {
          anneeScolaireId: anneeScolaire.id,

          enseignement: {
            professeurId: professeur.id,
            actif: true,
            anneeScolaireId: anneeScolaire.id,
          },
        },

        include: {
          enseignement: {
            include: {
              classe: true,
              matiere: true,

              professeur: {
                include: {
                  user: {
                    select: {
                      nom: true,
                      prenom: true,
                    },
                  },
                },
              },
            },
          },
        },

        orderBy: [
          { jour: "asc" },
          { heureDebut: "asc" },
        ],
      });

    // 6. Retourner les résultats
    return NextResponse.json({
      emploisDuTemps,
      anneeScolaire,
    });
  } catch (error) {
    console.error(
      "Erreur GET /api/professeur/emploi-du-temps :",
      error
    );

    return NextResponse.json(
      {
        message:
          "Une erreur est survenue lors du chargement de l'emploi du temps.",
      },
      { status: 500 }
    );
  }
}
