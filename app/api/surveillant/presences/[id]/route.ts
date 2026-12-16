
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const STATUTS = ["ABSENT", "RETARD"] as const;

type RouteContext = {
  params: Promise<{ id: string }>;
};

function heureValide(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  );
}

async function obtenirSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!["SURVEILLANT", "ADMIN"].includes(session.role)) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

async function trouverSignalement(id: string) {
  const annee = await prisma.anneeScolaire.findFirst({
    where: {
      active: true,
      cloturee: false,
    },
    select: {
      id: true,
    },
  });

  if (!annee) return null;

  return prisma.presenceEleve.findFirst({
    where: {
      id,
      statut: {
        in: ["ABSENT", "RETARD"],
      },
      inscription: {
        anneeScolaireId: annee.id,
        statut: "ACTIVE",
      },
    },
    select: {
      id: true,
      inscriptionId: true,
      datePresence: true,
    },
  });
}

// PATCH : modifier uniquement le signalement sélectionné.
export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const signalement = await trouverSignalement(id);

    if (!signalement) {
      return NextResponse.json(
        { message: "Signalement introuvable." },
        { status: 404 }
      );
    }

    const body = await request.json();

    const statut = body.statut;

    const justification =
      typeof body.justification === "string"
        ? body.justification.trim()
        : "";

    if (!STATUTS.includes(statut)) {
      return NextResponse.json(
        { message: "Type de signalement invalide." },
        { status: 400 }
      );
    }

    if (!justification || justification.length > 5000) {
      return NextResponse.json(
        {
          message:
            "Le motif est obligatoire et doit contenir au maximum 5000 caractères.",
        },
        { status: 400 }
      );
    }

    if (
      statut === "RETARD" &&
      !heureValide(body.heureArrivee)
    ) {
      return NextResponse.json(
        {
          message:
            "L'heure d'arrivée est obligatoire pour un retard.",
        },
        { status: 400 }
      );
    }

    let heureArrivee: Date | null = null;

    if (statut === "RETARD") {
      const [heures, minutes] = body.heureArrivee
        .split(":")
        .map(Number);

      heureArrivee = new Date(signalement.datePresence);
      heureArrivee.setUTCHours(heures, minutes, 0, 0);
    }

    await prisma.presenceEleve.update({
      where: {
        id: signalement.id,
      },
      data: {
        statut,
        justification,
        heureArrivee,
        marqueParId: session.id,
      },
    });

    return NextResponse.json({
      message: "Signalement modifié avec succès.",
    });
  } catch (error) {
    console.error(
      "PATCH /api/surveillant/presences/[id] :",
      error
    );

    return NextResponse.json(
      { message: "Erreur lors de la modification." },
      { status: 500 }
    );
  }
}

// DELETE : supprimer uniquement le signalement sélectionné.
export async function DELETE(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const signalement = await trouverSignalement(id);

    if (!signalement) {
      return NextResponse.json(
        { message: "Signalement introuvable." },
        { status: 404 }
      );
    }

    await prisma.presenceEleve.delete({
      where: {
        id: signalement.id,
      },
    });

    return NextResponse.json({
      message: "Signalement supprimé avec succès.",
    });
  } catch (error) {
    console.error(
      "DELETE /api/surveillant/presences/[id] :",
      error
    );

    return NextResponse.json(
      { message: "Erreur lors de la suppression." },
      { status: 500 }
    );
  }
}
