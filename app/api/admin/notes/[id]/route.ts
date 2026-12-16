import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function verifierAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "ADMIN") return null;

    return session;
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  context: RouteContext
) {
  try {
    const session = await verifierAdmin();

    if (!session) {
      return NextResponse.json(
        { message: "Accès réservé à l'administrateur." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const evaluation = await prisma.evaluation.findFirst({
      where: {
        id,
        examen: {
          anneeScolaire: {
            active: true,
          },
        },
      },
      include: {
        examen: {
          select: {
            id: true,
            nom: true,
            ordre: true,
            coefficient: true,
            dateDebut: true,
            dateFin: true,
          },
        },
        enseignement: {
          select: {
            id: true,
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
            professeur: {
              select: {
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
        notes: {
          include: {
            inscription: {
              select: {
                id: true,
                eleve: {
                  select: {
                    matricule: true,
                    nom: true,
                    prenom: true,
                  },
                },
                classe: {
                  select: {
                    nom: true,
                  },
                },
              },
            },
          },
          orderBy: {
            inscription: {
              eleve: {
                nom: "asc",
              },
            },
          },
        },
        absences: {
          include: {
            inscription: {
              select: {
                id: true,
                eleve: {
                  select: {
                    matricule: true,
                    nom: true,
                    prenom: true,
                  },
                },
              },
            },
            signalePar: {
              select: {
                nom: true,
                prenom: true,
              },
            },
            decidePar: {
              select: {
                nom: true,
                prenom: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!evaluation) {
      return NextResponse.json(
        { message: "Évaluation introuvable dans l'année scolaire active." },
        { status: 404 }
      );
    }

    return NextResponse.json({ evaluation });
  } catch (error) {
    console.error("GET /api/admin/notes/[id] :", error);

    return NextResponse.json(
      { message: "Erreur lors de la consultation de l'évaluation." },
      { status: 500 }
    );
  }
}