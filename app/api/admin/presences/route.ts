
import { NextRequest, NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const STATUTS = ["ABSENT", "RETARD"] as const;

function dateValide(value: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

async function obtenirAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (session.role !== "ADMIN") return null;

    return session;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const session = await obtenirAdmin();

    if (!session) {
      return NextResponse.json(
        { message: "Accès réservé à l'administrateur." },
        { status: 401 }
      );
    }

    const params = request.nextUrl.searchParams;

    const anneeScolaireId =
      params.get("anneeScolaireId")?.trim() || "";

    const classeId = params.get("classeId")?.trim() || "";
    const statutParam = params.get("statut") || "";
    const recherche = params.get("recherche")?.trim() || "";

    const dateDebutParam = params.get("dateDebut");
    const dateFinParam = params.get("dateFin");

    const dateDebut = dateDebutParam
      ? dateValide(dateDebutParam)
      : null;

    const dateFin = dateFinParam
      ? dateValide(dateFinParam)
      : null;

    if (
      (dateDebutParam && !dateDebut) ||
      (dateFinParam && !dateFin)
    ) {
      return NextResponse.json(
        { message: "Une date de recherche est invalide." },
        { status: 400 }
      );
    }

    if (
      dateDebut &&
      dateFin &&
      dateDebut.getTime() > dateFin.getTime()
    ) {
      return NextResponse.json(
        { message: "La date de début doit précéder la date de fin." },
        { status: 400 }
      );
    }

    if (
      statutParam &&
      !STATUTS.includes(statutParam as (typeof STATUTS)[number])
    ) {
      return NextResponse.json(
        { message: "Statut de présence invalide." },
        { status: 400 }
      );
    }

    // Récupérer les années scolaires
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
        classes: [],
        presences: [],
        statistiques: {
          total: 0,
          absents: 0,
          retards: 0,
          elevesConcernes: 0,
        },
      });
    }

    const anneeScolaire =
      anneesScolaires.find((a) => a.id === anneeScolaireId) ??
      anneesScolaires.find((a) => a.active && !a.cloturee) ??
      anneesScolaires[0];

    // Classes de l'année sélectionnée
    const classes = await prisma.classe.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
      },
      select: {
        id: true,
        nom: true,
        niveau: true,
      },
      orderBy: {
        nom: "asc",
      },
    });

    // Construction des filtres
    const where: Prisma.PresenceEleveWhereInput = {
      statut: {
        in: ["ABSENT", "RETARD"],
      },
      inscription: {
        is: {
          anneeScolaireId: anneeScolaire.id,
          statut: "ACTIVE",
          eleve: {
            is: {
              actif: true,
            },
          },
          ...(classeId
            ? {
                classe: {
                  is: {
                    id: classeId,
                  },
                },
              }
            : {}),
        },
      },
    };

    if (statutParam) {
      where.statut = statutParam as Prisma.EnumStatutPresenceFilter;
    }

    if (dateDebut || dateFin) {
      where.datePresence = {
        ...(dateDebut ? { gte: dateDebut } : {}),
        ...(dateFin ? { lte: dateFin } : {}),
      };
    }

    if (recherche) {
      where.OR = [
        {
          justification: {
            contains: recherche,
          },
        },
        {
          inscription: {
            is: {
              eleve: {
                is: {
                  nom: {
                    contains: recherche,
                  },
                },
              },
            },
          },
        },
        {
          inscription: {
            is: {
              eleve: {
                is: {
                  prenom: {
                    contains: recherche,
                  },
                },
              },
            },
          },
        },
        {
          inscription: {
            is: {
              eleve: {
                is: {
                  matricule: {
                    contains: recherche,
                  },
                },
              },
            },
          },
        },
        {
          inscription: {
            is: {
              classe: {
                is: {
                  nom: {
                    contains: recherche,
                  },
                },
              },
            },
          },
        },
      ];
    }

    // Lecture des signalements enregistrés par le Surveillant
    const presences = await prisma.presenceEleve.findMany({
      where,
      select: {
        id: true,
        datePresence: true,
        statut: true,
        heureArrivee: true,
        justification: true,
        createdAt: true,

        inscription: {
          select: {
            id: true,
            eleve: {
              select: {
                nom: true,
                prenom: true,
                matricule: true,
              },
            },
            classe: {
              select: {
                id: true,
                nom: true,
                niveau: true,
              },
            },
          },
        },

        marquePar: {
          select: {
            nom: true,
            prenom: true,
            role: true,
          },
        },
      },

      orderBy: [
        { datePresence: "desc" },
        { createdAt: "desc" },
      ],

      take: 1000,
    });

    const absents = presences.filter(
      (p) => p.statut === "ABSENT"
    ).length;

    const retards = presences.filter(
      (p) => p.statut === "RETARD"
    ).length;

    const elevesConcernes = new Set(
      presences.map((p) => p.inscription.id)
    ).size;

    return NextResponse.json({
      anneeScolaire,
      anneesScolaires,
      classes,
      presences,
      statistiques: {
        total: presences.length,
        absents,
        retards,
        elevesConcernes,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/presences :", error);

    return NextResponse.json(
      {
        message: "Erreur lors du chargement des présences.",
      },
      { status: 500 }
    );
  }
}
