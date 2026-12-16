import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "PROVISEUR") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function reponseErreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// PUT : modifier une affectation
export async function PUT(
  request: Request,
  context: RouteContext
) {
  const session = await verifierProviseur();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const { id } = await context.params;
    const body = await request.json();

    const existant = await prisma.enseignement.findUnique({
      where: {
        id,
      },
    });

    if (!existant) {
      return reponseErreur("Affectation introuvable.", 404);
    }

    // Activation ou désactivation
    if (typeof body.actif === "boolean") {
      const enseignement = await prisma.enseignement.update({
        where: {
          id,
        },
        data: {
          actif: body.actif,
        },
      });

      return NextResponse.json({
        message: "Statut modifié avec succès.",
        enseignement,
      });
    }

    const professeurId =
      typeof body.professeurId === "string"
        ? body.professeurId.trim()
        : "";

    const matiereId =
      typeof body.matiereId === "string"
        ? body.matiereId.trim()
        : "";

    const classeId =
      typeof body.classeId === "string"
        ? body.classeId.trim()
        : "";

    if (!professeurId || !matiereId || !classeId) {
      return reponseErreur(
        "Le professeur, la matière et la classe sont obligatoires.",
        400
      );
    }

    // Vérifier le professeur
    const professeur = await prisma.professeur.findFirst({
      where: {
        id: professeurId,
        actif: true,
        user: {
          actif: true,
          role: "PROFESSEUR",
        },
      },
    });

    if (!professeur) {
      return reponseErreur(
        "Le professeur sélectionné est introuvable ou inactif.",
        404
      );
    }

    // Vérifier la matière et la classe
    const [matiere, classe] = await Promise.all([
      prisma.matiere.findUnique({
        where: {
          id: matiereId,
        },
      }),
      prisma.classe.findUnique({
        where: {
          id: classeId,
        },
      }),
    ]);

    if (!matiere) {
      return reponseErreur("Matière introuvable.", 404);
    }

    if (!classe) {
      return reponseErreur("Classe introuvable.", 404);
    }

    const enseignement = await prisma.enseignement.update({
      where: {
        id,
      },
      data: {
        professeurId,
        matiereId,
        classeId,
      },
    });

    return NextResponse.json({
      message: "Affectation modifiée avec succès.",
      enseignement,
    });
  } catch (error) {
    console.error("PUT enseignement :", error);

    return reponseErreur(
      "Impossible de modifier l'affectation.",
      500
    );
  }
}

// DELETE : supprimer une affectation
export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  const session = await verifierProviseur();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const { id } = await context.params;

    const existant = await prisma.enseignement.findUnique({
      where: {
        id,
      },
    });

    if (!existant) {
      return reponseErreur("Affectation introuvable.", 404);
    }

    await prisma.enseignement.delete({
      where: {
        id,
      },
    });

    return NextResponse.json({
      message: "Affectation supprimée avec succès.",
    });
  } catch (error) {
    console.error("DELETE enseignement :", error);

    return reponseErreur(
      "Impossible de supprimer l'affectation.",
      500
    );
  }
}