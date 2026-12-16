
import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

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

function dateValide(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (Number.isNaN(date.getTime())) return null;

  return date;
}

export async function GET(request: Request) {
  await connection();
  try {
    const session = await verifierAdmin();

    if (!session) {
      return NextResponse.json(
        { message: "Accès réservé à l'administrateur." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const anneeScolaireId = searchParams.get("anneeScolaireId");
    const professeurId = searchParams.get("professeurId");
    const classeId = searchParams.get("classeId");
    const matiereId = searchParams.get("matiereId");
    const recherche = searchParams.get("recherche")?.trim() || "";
    const dateDebut = dateValide(searchParams.get("dateDebut"));
    const dateFin = dateValide(searchParams.get("dateFin"));

    // Années scolaires disponibles
    const anneesScolaires = await prisma.anneeScolaire.findMany({
      orderBy: {
        dateDebut: "desc",
      },
      select: {
        id: true,
        libelle: true,
        active: true,
        cloturee: true,
      },
    });

    if (anneesScolaires.length === 0) {
      return NextResponse.json({
        anneeScolaire: null,
        anneesScolaires: [],
        enseignements: [],
        cours: [],
        statistiques: {
          total: 0,
          professeurs: 0,
          matieres: 0,
        },
      });
    }

    // Année choisie, sinon année active, sinon année la plus récente
    const anneeScolaire =
      (anneeScolaireId
        ? anneesScolaires.find((a) => a.id === anneeScolaireId)
        : anneesScolaires.find((a) => a.active && !a.cloturee)) ||
      (!anneeScolaireId ? anneesScolaires[0] : null);

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Année scolaire introuvable." },
        { status: 404 }
      );
    }

    // Enseignements disponibles pour alimenter les filtres
    const enseignements = await prisma.enseignement.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
      },
      select: {
        id: true,
        professeurId: true,
        classeId: true,
        matiereId: true,
        professeur: {
          select: {
            id: true,
            user: {
              select: {
                nom: true,
                prenom: true,
              },
            },
          },
        },
        classe: {
          select: {
            id: true,
            nom: true,
            niveau: true,
          },
        },
        matiere: {
          select: {
            id: true,
            nom: true,
            code: true,
          },
        },
      },
      orderBy: {
        classe: {
          nom: "asc",
        },
      },
    });

    // Construction des filtres
    const enseignementWhere: Prisma.EnseignementWhereInput = {
      anneeScolaireId: anneeScolaire.id,
    };

    if (professeurId) {
      enseignementWhere.professeurId = professeurId;
    }

    if (classeId) {
      enseignementWhere.classeId = classeId;
    }

    if (matiereId) {
      enseignementWhere.matiereId = matiereId;
    }

    const where: Prisma.CoursWhereInput = {
      enseignement: {
        is: enseignementWhere,
      },
    };

    // Filtre par période
    if (dateDebut || dateFin) {
      const dateCours: Prisma.DateTimeFilter = {};

      if (dateDebut) {
        dateCours.gte = dateDebut;
      }

      if (dateFin) {
        const lendemain = new Date(dateFin);
        lendemain.setUTCDate(lendemain.getUTCDate() + 1);
        dateCours.lt = lendemain;
      }

      where.dateCours = dateCours;
    }

    // Recherche dans le titre, le contenu, la remarque,
    // le professeur, la classe et la matière
    if (recherche) {
      where.OR = [
        {
          titre: {
            contains: recherche,
          },
        },
        {
          contenu: {
            contains: recherche,
          },
        },
        {
          remarque: {
            contains: recherche,
          },
        },
        {
          enseignement: {
            is: {
              professeur: {
                is: {
                  user: {
                    is: {
                      nom: {
                        contains: recherche,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        {
          enseignement: {
            is: {
              professeur: {
                is: {
                  user: {
                    is: {
                      prenom: {
                        contains: recherche,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        {
          enseignement: {
            is: {
              classe: {
                nom: {
                  contains: recherche,
                },
              },
            },
          },
        },
        {
          enseignement: {
            is: {
              matiere: {
                nom: {
                  contains: recherche,
                },
              },
            },
          },
        },
      ];
    }

    const cours = await prisma.cours.findMany({
      where,
      include: {
        enseignement: {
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
            classe: {
              select: {
                nom: true,
                niveau: true,
              },
            },
            matiere: {
              select: {
                nom: true,
                code: true,
              },
            },
            anneeScolaire: {
              select: {
                libelle: true,
              },
            },
          },
        },
        creePar: {
          select: {
            nom: true,
            prenom: true,
          },
        },
      },
      orderBy: [
        {
          dateCours: "desc",
        },
        {
          createdAt: "desc",
        },
      ],
    });

    const statistiques = {
      total: cours.length,
      professeurs: new Set(
        cours.map((c) => c.enseignement.professeurId)
      ).size,
      matieres: new Set(
        cours.map((c) => c.enseignement.matiereId)
      ).size,
    };

    return NextResponse.json({
      anneeScolaire,
      anneesScolaires,
      enseignements,
      cours,
      statistiques,
    });
  } catch (error) {
    console.error("Erreur API Admin cours :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des leçons." },
      { status: 500 }
    );
  }
}
