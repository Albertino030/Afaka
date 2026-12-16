
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { DecisionAbsenceExamen } from "@/generated/postgresql";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const DECISIONS_AUTORISEES = [
  "JUSTIFIEE",
  "NON_JUSTIFIEE",
  "NON_CLASSE",
];

export async function PATCH(
  request: Request,
  context: RouteContext
) {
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

    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { message: "Identifiant d'absence invalide." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const decision = body.decision;
    const commentaireDecision =
      typeof body.commentaireDecision === "string"
        ? body.commentaireDecision.trim()
        : "";

    if (!DECISIONS_AUTORISEES.includes(decision)) {
      return NextResponse.json(
        { message: "Décision invalide." },
        { status: 400 }
      );
    }

    if (commentaireDecision.length > 1000) {
      return NextResponse.json(
        { message: "Le commentaire ne doit pas dépasser 1000 caractères." },
        { status: 400 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      orderBy: { dateDebut: "desc" },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 400 }
      );
    }

    if (anneeScolaire.cloturee) {
      return NextResponse.json(
        { message: "Cette année scolaire est clôturée." },
        { status: 403 }
      );
    }

    const absence = await prisma.absenceExamen.findFirst({
      where: {
        id,
        evaluation: {
          enseignement: {
            anneeScolaireId: anneeScolaire.id,
          },
        },
      },
    });

    if (!absence) {
      return NextResponse.json(
        { message: "Absence introuvable pour l'année scolaire active." },
        { status: 404 }
      );
    }

    const absenceModifiee = await prisma.absenceExamen.update({
      where: { id },
      data: {
        decision: decision as DecisionAbsenceExamen,
        commentaireDecision: commentaireDecision || null,
        decideParId: session.id,
        decideLe: new Date(),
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
    });

    return NextResponse.json({
      message: "Décision enregistrée avec succès.",
      absence: absenceModifiee,
    });
  } catch (error) {
    console.error("ERREUR PATCH ABSENCE PROVISEUR :", error);

    return NextResponse.json(
      { message: "Impossible d'enregistrer la décision." },
      { status: 500 }
    );
  }
}
