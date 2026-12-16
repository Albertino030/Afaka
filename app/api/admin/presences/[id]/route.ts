
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

// GET : consulter un signalement précis.
export async function GET(
  _request: Request,
  context: RouteContext
) {
  try {
    const session = await obtenirAdmin();

    if (!session) {
      return NextResponse.json(
        { message: "Accès réservé à l'administrateur." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const presence = await prisma.presenceEleve.findFirst({
      where: {
        id,
        statut: {
          in: ["ABSENT", "RETARD"],
        },
        inscription: {
          is: {
            anneeScolaire: {
              is: {
                active: true,
                cloturee: false,
              },
            },
            statut: "ACTIVE",
          },
        },
      },
      select: {
        id: true,
        datePresence: true,
        statut: true,
        justification: true,
        heureArrivee: true,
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
    });

    if (!presence) {
      return NextResponse.json(
        { message: "Signalement introuvable dans l'année scolaire active." },
        { status: 404 }
      );
    }

    return NextResponse.json({ presence });
  } catch (error) {
    console.error(
      "GET /api/admin/presences/[id] :",
      error
    );

    return NextResponse.json(
      { message: "Erreur lors de la consultation du signalement." },
      { status: 500 }
    );
  }
}
