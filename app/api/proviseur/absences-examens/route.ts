
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const DECISIONS = [
  "JUSTIFIEE",
  "NON_JUSTIFIEE",
  "NON_CLASSE",
] as const;

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);

  if (!session || session.role !== "PROVISEUR") return null;

  return session;
}

export async function GET(request: NextRequest) {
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
      return NextResponse.json({ absences: [] });
    }

    const { searchParams } = new URL(request.url);

    const classeId = searchParams.get("classeId");
    const examenId = searchParams.get("examenId");
    const decision = searchParams.get("decision");

    const absences = await prisma.absenceExamen.findMany({
      where: {
        evaluation: {
          examen: {
            anneeScolaireId: anneeScolaire.id,
            ...(examenId ? { id: examenId } : {}),
          },
          enseignement: {
            anneeScolaireId: anneeScolaire.id,
            ...(classeId ? { classeId } : {}),
          },
        },
        ...(decision ? { decision: decision as any } : {}),
      },
      include: {
        evaluation: {
          include: {
            examen: true,
            enseignement: {
              include: {
                classe: true,
                matiere: true,
                professeur: {
                  include: {
                    user: true,
                  },
                },
              },
            },
          },
        },
        inscription: {
          include: {
            eleve: true,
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

    return NextResponse.json({ absences });
  } catch (error) {
    console.error("Erreur GET absences examens :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les absences." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await verifierProviseur();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const { id, decision, commentaireDecision } = body;

    if (
      typeof id !== "string" ||
      !DECISIONS.includes(decision)
    ) {
      return NextResponse.json(
        { message: "Identifiant ou décision invalide." },
        { status: 400 }
      );
    }

    if (
      commentaireDecision !== undefined &&
      commentaireDecision !== null &&
      typeof commentaireDecision !== "string"
    ) {
      return NextResponse.json(
        { message: "Le commentaire est invalide." },
        { status: 400 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      select: { id: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 400 }
      );
    }

    const absence = await prisma.absenceExamen.findUnique({
      where: { id },
      include: {
        evaluation: {
          include: {
            examen: true,
          },
        },
      },
    });

    if (!absence) {
      return NextResponse.json(
        { message: "Absence introuvable." },
        { status: 404 }
      );
    }

    if (
      absence.evaluation.examen.anneeScolaireId !==
      anneeScolaire.id
    ) {
      return NextResponse.json(
        { message: "Cette absence ne concerne pas l'année active." },
        { status: 403 }
      );
    }

    const resultat = await prisma.absenceExamen.updateMany({
      where: {
        id,
        decision: "EN_ATTENTE",
      },
      data: {
        decision,
        commentaireDecision:
          typeof commentaireDecision === "string"
            ? commentaireDecision.trim() || null
            : null,
        decideParId: session.id,
        decideLe: new Date(),
      },
    });

    if (resultat.count === 0) {
      return NextResponse.json(
        { message: "Cette absence a déjà été traitée." },
        { status: 409 }
      );
    }

    const absenceModifiee = await prisma.absenceExamen.findUnique({
      where: { id },
    });

    return NextResponse.json({
      message: "Décision enregistrée avec succès.",
      absence: absenceModifiee,
    });
  } catch (error) {
    console.error("Erreur PATCH absence examen :", error);

    return NextResponse.json(
      { message: "Erreur lors de l'enregistrement de la décision." },
      { status: 500 }
    );
  }
}
