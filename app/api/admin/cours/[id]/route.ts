
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "ADMIN") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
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

    const cours = await prisma.cours.findUnique({
      where: { id },
      include: {
        enseignement: {
          include: {
            professeur: {
              include: {
                user: {
                  select: {
                    nom: true,
                    prenom: true,
                    email: true,
                  },
                },
              },
            },
            classe: {
              select: {
                nom: true,
                niveau: true,
              },
            },
            matiere: {
              select: {
                nom: true,
                code: true,
              },
            },
            anneeScolaire: {
              select: {
                id: true,
                libelle: true,
              },
            },
          },
        },
        creePar: {
          select: {
            nom: true,
            prenom: true,
          },
        },
      },
    });

    if (!cours) {
      return NextResponse.json(
        { message: "Leçon introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ cours });
  } catch (error) {
    console.error("Erreur API Admin détail cours :", error);

    return NextResponse.json(
      { message: "Erreur lors de la consultation de la leçon." },
      { status: 500 }
    );
  }
}
