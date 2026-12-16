import { NextRequest, NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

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

export async function GET(request: NextRequest) {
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
    const classeId = searchParams.get("classeId");
    const examenId = searchParams.get("examenId");

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json({
        anneeScolaire: null,
        classes: [],
        examens: [],
        evaluations: [],
        statistiques: {
          totalExamens: 0,
          totalEvaluations: 0,
          totalNotes: 0,
          totalAbsences: 0,
          moyenneGenerale: null,
        },
      });
    }

    const classes = await prisma.classe.findMany({
      where: { anneeScolaireId: anneeScolaire.id },
      orderBy: { nom: "asc" },
      select: {
        id: true,
        nom: true,
        niveau: true,
      },
    });

    const examens = await prisma.examen.findMany({
      where: { anneeScolaireId: anneeScolaire.id },
      orderBy: { ordre: "asc" },
      select: {
        id: true,
        nom: true,
        ordre: true,
        coefficient: true,
        dateDebut: true,
        dateFin: true,
      },
    });

    const evaluations = await prisma.evaluation.findMany({
      where: {
        ...(examenId ? { examenId } : {}),
        examen: {
          anneeScolaireId: anneeScolaire.id,
        },
        enseignement: {
          anneeScolaireId: anneeScolaire.id,
          ...(classeId ? { classeId } : {}),
        },
      },
      include: {
        examen: {
          select: {
            id: true,
            nom: true,
            ordre: true,
            coefficient: true,
          },
        },
        enseignement: {
          select: {
            id: true,
            actif: true,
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
                statut: true,
                eleve: {
                  select: {
                    id: true,
                    matricule: true,
                    nom: true,
                    prenom: true,
                  },
                },
                classe: {
                  select: {
                    id: true,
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
                classe: {
                  select: {
                    nom: true,
                  },
                },
              },
            },
            signalePar: {
              select: {
                nom: true,
                prenom: true,
                role: true,
              },
            },
            decidePar: {
              select: {
                nom: true,
                prenom: true,
                role: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: [
        { examen: { ordre: "asc" } },
        { enseignement: { classe: { nom: "asc" } } },
        { enseignement: { matiere: { nom: "asc" } } },
      ],
    });

    const totalNotes = evaluations.reduce(
      (total, evaluation) => total + evaluation.notes.length,
      0
    );

    const totalAbsences = evaluations.reduce(
      (total, evaluation) => total + evaluation.absences.length,
      0
    );

    const toutesLesNotes = evaluations.flatMap((evaluation) =>
      evaluation.notes.map((note) => Number(note.valeur))
    );

    const moyenneGenerale =
      toutesLesNotes.length > 0
        ? toutesLesNotes.reduce((total, valeur) => total + valeur, 0) /
          toutesLesNotes.length
        : null;

    return NextResponse.json({
      anneeScolaire,
      classes,
      examens,
      evaluations,
      statistiques: {
        totalExamens: examens.length,
        totalEvaluations: evaluations.length,
        totalNotes,
        totalAbsences,
        moyenneGenerale:
          moyenneGenerale === null
            ? null
            : Number(moyenneGenerale.toFixed(2)),
      },
    });
  } catch (error) {
    console.error("GET /api/admin/notes :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des notes et examens." },
      { status: 500 }
    );
  }
}