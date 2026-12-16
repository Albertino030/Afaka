
import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

export async function GET() {
  await connection();
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Vous devez vous connecter." },
        { status: 401 }
      );
    }

    const session = await verifierSession(token);

    if (session.role !== "PROVISEUR") {
      return NextResponse.json(
        { message: "Accès réservé au Proviseur." },
        { status: 403 }
      );
    }

    // Récupérer l'année scolaire active.
    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      orderBy: { dateDebut: "desc" },
    });

    if (!anneeScolaire) {
      return NextResponse.json({
        absences: [],
        anneeScolaire: null,
        message: "Aucune année scolaire active.",
      });
    }

    // Récupérer les absences signalées par les professeurs.
    const absences = await prisma.absenceExamen.findMany({
      where: {
        evaluation: {
          enseignement: {
            anneeScolaireId: anneeScolaire.id,
          },
        },
      },
      include: {
        inscription: {
          include: {
            eleve: true,
            classe: true,
          },
        },
        evaluation: {
          include: {
            examen: true,
            enseignement: {
              include: {
                matiere: true,
                classe: true,
                professeur: {
                  include: {
                    user: true,
                  },
                },
              },
            },
          },
        },
        signalePar: true,
        decidePar: true,
      },
      orderBy: [
        { decision: "asc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      absences,
      anneeScolaire,
    });
  } catch (error) {
    console.error("ERREUR GET ABSENCES PROVISEUR :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les absences." },
      { status: 500 }
    );
  }
}
