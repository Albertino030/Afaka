
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function obtenirProfesseurConnecte() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (session.role !== "PROFESSEUR") return null;

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        actif: true,
        role: true,
        professeur: {
          select: {
            id: true,
            actif: true,
          },
        },
      },
    });

    if (
      !user ||
      !user.actif ||
      user.role !== "PROFESSEUR" ||
      !user.professeur ||
      !user.professeur.actif
    ) {
      return null;
    }

    return {
      userId: user.id,
      professeurId: user.professeur.id,
    };
  } catch {
    return null;
  }
}

// GET : consulter un cours
export async function GET(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const professeur = await obtenirProfesseurConnecte();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès refusé." },
        { status: 401 }
      );
    }

    const { id } = await params;

    const cours = await prisma.cours.findFirst({
      where: {
        id,
        enseignement: {
          professeurId: professeur.professeurId,
        },
      },
      include: {
        enseignement: {
          include: {
            classe: true,
            matiere: true,
          },
        },
      },
    });

    if (!cours) {
      return NextResponse.json(
        { message: "Cours introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json({ cours });
  } catch (error) {
    console.error("GET COURS PAR ID :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer ce cours." },
      { status: 500 }
    );
  }
}

// PATCH : modifier un cours
export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const professeur = await obtenirProfesseurConnecte();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès refusé." },
        { status: 401 }
      );
    }

    const { id } = await params;

    const coursExistant = await prisma.cours.findFirst({
      where: {
        id,
        enseignement: {
          professeurId: professeur.professeurId,
        },
      },
    });

    if (!coursExistant) {
      return NextResponse.json(
        { message: "Cours introuvable ou accès interdit." },
        { status: 404 }
      );
    }

    const body = await request.json();

    const data: {
      dateCours?: Date;
      titre?: string | null;
      contenu?: string | null;
      remarque?: string | null;
    } = {};

    if (body.dateCours !== undefined) {
      if (
        typeof body.dateCours !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(body.dateCours)
      ) {
        return NextResponse.json(
          { message: "La date du cours est invalide." },
          { status: 400 }
        );
      }

      const date = new Date(`${body.dateCours}T12:00:00`);

      if (Number.isNaN(date.getTime())) {
        return NextResponse.json(
          { message: "La date du cours est invalide." },
          { status: 400 }
        );
      }

      data.dateCours = date;
    }

    if (body.titre !== undefined) {
      if (typeof body.titre !== "string") {
        return NextResponse.json(
          { message: "Le titre est invalide." },
          { status: 400 }
        );
      }

      data.titre = body.titre.trim() || null;
    }

    if (body.contenu !== undefined) {
      if (typeof body.contenu !== "string") {
        return NextResponse.json(
          { message: "Le contenu est invalide." },
          { status: 400 }
        );
      }

      data.contenu = body.contenu.trim() || null;
    }

    if (body.remarque !== undefined) {
      if (typeof body.remarque !== "string") {
        return NextResponse.json(
          { message: "La remarque est invalide." },
          { status: 400 }
        );
      }

      data.remarque = body.remarque.trim() || null;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "Aucune modification à enregistrer." },
        { status: 400 }
      );
    }

    const coursModifie = await prisma.cours.update({
      where: { id },
      data,
      include: {
        enseignement: {
          include: {
            classe: true,
            matiere: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: "Cours modifié avec succès.",
      cours: coursModifie,
    });
  } catch (error) {
    console.error("PATCH COURS PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Impossible de modifier le cours." },
      { status: 500 }
    );
  }
}

// DELETE : supprimer un cours
export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const professeur = await obtenirProfesseurConnecte();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès refusé." },
        { status: 401 }
      );
    }

    const { id } = await params;

    const cours = await prisma.cours.findFirst({
      where: {
        id,
        enseignement: {
          professeurId: professeur.professeurId,
        },
      },
      select: { id: true },
    });

    if (!cours) {
      return NextResponse.json(
        { message: "Cours introuvable ou accès interdit." },
        { status: 404 }
      );
    }

    await prisma.cours.delete({
      where: { id: cours.id },
    });

    return NextResponse.json({
      message: "Cours supprimé avec succès.",
    });
  } catch (error) {
    console.error("DELETE COURS PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Impossible de supprimer le cours." },
      { status: 500 }
    );
  }
}
