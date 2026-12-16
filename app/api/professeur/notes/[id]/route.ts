
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function obtenirProfesseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (session.role !== "PROFESSEUR") return null;

    const professeur = await prisma.professeur.findFirst({
      where: {
        userId: session.id,
        actif: true,
        user: { actif: true, role: "PROFESSEUR" },
      },
      select: { id: true },
    });

    if (!professeur) return null;

    return { professeur };
  } catch {
    return null;
  }
}

function convertirNote(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") {
    return null;
  }

  const texte = String(value).trim();

  if (!/^\d+([,.]\d{1,2})?$/.test(texte)) return null;

  const valeur = Number(texte.replace(",", "."));

  if (!Number.isFinite(valeur) || valeur < 0 || valeur > 20) {
    return null;
  }

  return valeur;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const authentification = await obtenirProfesseur();

    if (!authentification) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const valeur = convertirNote(body.valeur);

    if (valeur === null) {
      return NextResponse.json(
        { message: "La note doit être comprise entre 0 et 20." },
        { status: 400 }
      );
    }

    const note = await prisma.note.findFirst({
      where: {
        id,
        evaluation: {
          enseignement: {
            professeurId: authentification.professeur.id,
          },
          examen: {
            anneeScolaire: {
              active: true,
              cloturee: false,
            },
          },
        },
      },
      select: {
        id: true,
        evaluationId: true,
        inscriptionId: true,
      },
    });

    if (!note) {
      return NextResponse.json(
        { message: "Note introuvable ou accès refusé." },
        { status: 404 }
      );
    }

    const absence = await prisma.absenceExamen.findUnique({
      where: {
        evaluationId_inscriptionId: {
          evaluationId: note.evaluationId,
          inscriptionId: note.inscriptionId,
        },
      },
      select: { id: true },
    });

    if (absence) {
      return NextResponse.json(
        { message: "Une absence est enregistrée pour cet élève." },
        { status: 409 }
      );
    }

    await prisma.note.update({
      where: { id },
      data: {
        valeur,
        remarque:
          typeof body.remarque === "string"
            ? body.remarque.trim() || null
            : undefined,
      },
    });

    return NextResponse.json({
      message: "Note modifiée avec succès.",
    });
  } catch (error) {
    console.error("PATCH NOTE :", error);

    return NextResponse.json(
      { message: "Erreur lors de la modification de la note." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const authentification = await obtenirProfesseur();

    if (!authentification) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const note = await prisma.note.findFirst({
      where: {
        id,
        evaluation: {
          enseignement: {
            professeurId: authentification.professeur.id,
          },
          examen: {
            anneeScolaire: {
              active: true,
              cloturee: false,
            },
          },
        },
      },
      select: { id: true },
    });

    if (!note) {
      return NextResponse.json(
        { message: "Note introuvable ou accès refusé." },
        { status: 404 }
      );
    }

    await prisma.note.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Note supprimée avec succès.",
    });
  } catch (error) {
    console.error("DELETE NOTE :", error);

    return NextResponse.json(
      { message: "Erreur lors de la suppression de la note." },
      { status: 500 }
    );
  }
}
