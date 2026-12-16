import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "PROVISEUR") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function reponseErreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// GET : afficher les affectations
export async function GET(request: Request) {
  const session = await verifierProviseur();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const { searchParams } = new URL(request.url);

    const recherche = searchParams.get("recherche")?.trim() ?? "";
    const statut = searchParams.get("statut") ?? "tous";

    const where: any = {};

    if (statut === "actifs") {
      where.actif = true;
    } else if (statut === "inactifs") {
      where.actif = false;
    }

    if (recherche) {
      where.OR = [
        {
          professeur: {
            user: {
              nom: {
                contains: recherche,
              },
            },
          },
        },
        {
          professeur: {
            user: {
              prenom: {
                contains: recherche,
              },
            },
          },
        },
        {
          matiere: {
            nom: {
              contains: recherche,
            },
          },
        },
        {
          classe: {
            nom: {
              contains: recherche,
            },
          },
        },
      ];
    }

    const enseignements = await prisma.enseignement.findMany({
      where,
      include: {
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
        matiere: true,
        classe: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json({
      enseignements: enseignements.map((item) => ({
        id: item.id,
        professeurId: item.professeurId,
        matiereId: item.matiereId,
        classeId: item.classeId,
        actif: item.actif,
        professeur: {
          id: item.professeur.id,
          nom: item.professeur.user.nom,
          prenom: item.professeur.user.prenom,
        },
        matiere: {
          id: item.matiere.id,
          nom: item.matiere.nom,
        },
        classe: {
          id: item.classe.id,
          nom: item.classe.nom,
        },
      })),
    });
  } catch (error) {
    console.error("GET enseignements :", error);

    return reponseErreur(
      "Impossible de charger les enseignements.",
      500
    );
  }
}

// POST : créer une affectation
export async function POST(request: Request) {
  const session = await verifierProviseur();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const body = await request.json();

    const professeurId =
      typeof body.professeurId === "string"
        ? body.professeurId.trim()
        : "";

    const matiereId =
      typeof body.matiereId === "string"
        ? body.matiereId.trim()
        : "";

    const classeId =
      typeof body.classeId === "string"
        ? body.classeId.trim()
        : "";

    if (!professeurId || !matiereId || !classeId) {
      return reponseErreur(
        "Le professeur, la matière et la classe sont obligatoires.",
        400
      );
    }

    // Vérifier le professeur
    const professeur = await prisma.professeur.findFirst({
      where: {
        id: professeurId,
        actif: true,
        user: {
          actif: true,
          role: "PROFESSEUR",
        },
      },
    });

    if (!professeur) {
      return reponseErreur(
        "Le professeur sélectionné est introuvable ou inactif.",
        404
      );
    }

    // Vérifier la matière et la classe
    const [matiere, classe] = await Promise.all([
      prisma.matiere.findUnique({
        where: {
          id: matiereId,
        },
      }),
      prisma.classe.findUnique({
        where: {
          id: classeId,
        },
      }),
    ]);

    if (!matiere) {
      return reponseErreur("Matière introuvable.", 404);
    }

    if (!classe) {
      return reponseErreur("Classe introuvable.", 404);
    }

    // Récupérer l'année scolaire active
    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
      },
    });

    if (!anneeScolaire) {
      return reponseErreur(
        "Aucune année scolaire active. Veuillez activer une année scolaire avant de créer une affectation.",
        400
      );
    }

    // Créer l'affectation avec l'année scolaire
    const enseignement = await prisma.enseignement.create({
      data: {
        professeurId,
        matiereId,
        classeId,
        anneeScolaireId: anneeScolaire.id,
        actif: true,
      },
    });

    return NextResponse.json(
      {
        message: "Affectation créée avec succès.",
        enseignement,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("POST enseignements :", error);

    return reponseErreur(
      "Impossible de créer l'affectation.",
      500
    );
  }
}