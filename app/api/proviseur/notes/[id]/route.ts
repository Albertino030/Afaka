
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);

  if (!session || session.role !== "PROVISEUR") return null;

  return session;
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await verifierProviseur();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const valeur = Number(body.valeur);

    if (!Number.isFinite(valeur) || valeur < 0) {
      return NextResponse.json(
        { message: "La note doit être un nombre positif ou nul." },
        { status: 400 }
      );
    }

    const note = await prisma.note.findUnique({
      where: { id },
      include: {
        evaluation: {
          include: {
            examen: true,
          },
        },
      },
    });

    if (!note) {
      return NextResponse.json(
        { message: "Note introuvable." },
        { status: 404 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      select: { id: true },
    });

    if (
      !anneeScolaire ||
      note.evaluation.examen.anneeScolaireId !== anneeScolaire.id
    ) {
      return NextResponse.json(
        { message: "Cette note ne concerne pas l'année scolaire active." },
        { status: 403 }
      );
    }

    if (valeur > Number(note.evaluation.noteMaximale)) {
      return NextResponse.json(
        {
          message: `La note ne peut pas dépasser ${note.evaluation.noteMaximale}.`,
        },
        { status: 400 }
      );
    }

    const absence = await prisma.absenceExamen.findUnique({
      where: {
        evaluationId_inscriptionId: {
          evaluationId: note.evaluationId,
          inscriptionId: note.inscriptionId,
        },
      },
    });

    if (absence) {
      return NextResponse.json(
        {
          message:
            "Une absence est enregistrée pour cet élève. La note ne peut pas être modifiée.",
        },
        { status: 409 }
      );
    }

    const remarque =
      typeof body.remarque === "string"
        ? body.remarque.trim() || null
        : null;

    const noteModifiee = await prisma.note.update({
      where: { id },
      data: {
        valeur,
        remarque,
      },
    });

    return NextResponse.json({
      message: "Note modifiée avec succès.",
      note: noteModifiee,
    });
  } catch (error) {
    console.error("Erreur PATCH note Proviseur :", error);

    return NextResponse.json(
      { message: "Erreur lors de la modification de la note." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await verifierProviseur();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const note = await prisma.note.findUnique({
      where: { id },
      include: {
        evaluation: {
          include: {
            examen: true,
          },
        },
      },
    });

    if (!note) {
      return NextResponse.json(
        { message: "Note introuvable." },
        { status: 404 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
      select: { id: true },
    });

    if (
      !anneeScolaire ||
      note.evaluation.examen.anneeScolaireId !== anneeScolaire.id
    ) {
      return NextResponse.json(
        { message: "Cette note ne concerne pas l'année scolaire active." },
        { status: 403 }
      );
    }

    await prisma.note.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Note supprimée avec succès.",
    });
  } catch (error) {
    console.error("Erreur DELETE note Proviseur :", error);

    return NextResponse.json(
      { message: "Erreur lors de la suppression de la note." },
      { status: 500 }
    );
  }
}
