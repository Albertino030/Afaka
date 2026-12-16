
import { NextRequest, NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);

  if (!session || session.role !== "PROVISEUR") return null;

  return session;
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const session = await verifierProviseur();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json({
        anneeScolaire: null,
        classes: [],
        examens: [],
        inscriptions: [],
        enseignements: [],
        evaluations: [],
      });
    }

    const { searchParams } = new URL(request.url);
    const classeId = searchParams.get("classeId");

    const classes = await prisma.classe.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
      },
      orderBy: {
        nom: "asc",
      },
    });

    const examens = await prisma.examen.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
      },
      orderBy: {
        ordre: "asc",
      },
    });

    if (!classeId) {
      return NextResponse.json({
        anneeScolaire,
        classes,
        examens,
        inscriptions: [],
        enseignements: [],
        evaluations: [],
      });
    }

    const classe = await prisma.classe.findFirst({
      where: {
        id: classeId,
        anneeScolaireId: anneeScolaire.id,
      },
    });

    if (!classe) {
      return NextResponse.json(
        { message: "Classe introuvable pour cette année scolaire." },
        { status: 404 }
      );
    }

    const inscriptions = await prisma.inscription.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
        classeId,
        statut: "ACTIVE",
      },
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
      orderBy: {
        eleve: {
          nom: "asc",
        },
      },
    });

    const enseignements = await prisma.enseignement.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
        classeId,
        actif: true,
      },
      include: {
        matiere: true,
      },
      orderBy: {
        matiere: {
          nom: "asc",
        },
      },
    });

    const evaluations = await prisma.evaluation.findMany({
      where: {
        examen: {
          anneeScolaireId: anneeScolaire.id,
        },
        enseignement: {
          anneeScolaireId: anneeScolaire.id,
          classeId,
          actif: true,
        },
      },
      include: {
        notes: {
          select: {
            id: true,
            inscriptionId: true,
            valeur: true,
            remarque: true,
          },
        },
        absences: {
          select: {
            id: true,
            inscriptionId: true,
            motif: true,
            decision: true,
            commentaireDecision: true,
          },
        },
      },
      orderBy: {
        dateEvaluation: "asc",
      },
    });

    return NextResponse.json({
      anneeScolaire,
      classe,
      classes,
      examens,
      inscriptions,
      enseignements,
      evaluations,
    });
  } catch (error) {
    console.error("Erreur GET proviseur notes :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des résultats." },
      { status: 500 }
    );
  }
}
