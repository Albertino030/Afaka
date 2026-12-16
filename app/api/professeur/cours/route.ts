
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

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

// GET : récupérer les enseignements et les cours du professeur
export async function GET() {
  try {
    const professeur = await obtenirProfesseurConnecte();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès refusé. Veuillez vous reconnecter." },
        { status: 401 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const enseignements = await prisma.enseignement.findMany({
      where: {
        professeurId: professeur.professeurId,
        anneeScolaireId: anneeScolaire.id,
        actif: true,
      },
      include: {
        classe: {
          select: {
            id: true,
            nom: true,
            niveau: true,
          },
        },
        matiere: {
          select: {
            id: true,
            nom: true,
            code: true,
          },
        },
      },
      orderBy: [
        { classe: { nom: "asc" } },
        { matiere: { nom: "asc" } },
      ],
    });

    const cours = await prisma.cours.findMany({
      where: {
        enseignement: {
          professeurId: professeur.professeurId,
          anneeScolaireId: anneeScolaire.id,
        },
      },
      include: {
        enseignement: {
          include: {
            classe: {
              select: {
                id: true,
                nom: true,
                niveau: true,
              },
            },
            matiere: {
              select: {
                id: true,
                nom: true,
                code: true,
              },
            },
          },
        },
      },
      orderBy: {
        dateCours: "desc",
      },
    });

    return NextResponse.json({
      anneeScolaire,
      enseignements,
      cours,
      statistiques: {
        totalEnseignements: enseignements.length,
        totalCours: cours.length,
      },
    });
  } catch (error) {
    console.error("GET COURS PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Impossible de charger les cours." },
      { status: 500 }
    );
  }
}

// POST : enregistrer un nouveau cours
export async function POST(request: Request) {
  try {
    const professeur = await obtenirProfesseurConnecte();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès refusé. Veuillez vous reconnecter." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const enseignementId =
      typeof body.enseignementId === "string"
        ? body.enseignementId.trim()
        : "";

    const dateCours =
      typeof body.dateCours === "string" ? body.dateCours.trim() : "";

    const titre =
      typeof body.titre === "string" ? body.titre.trim() : "";

    const contenu =
      typeof body.contenu === "string" ? body.contenu.trim() : "";

    const remarque =
      typeof body.remarque === "string" ? body.remarque.trim() : "";

    if (!enseignementId || !dateCours) {
      return NextResponse.json(
        { message: "La matière, la classe et la date sont obligatoires." },
        { status: 400 }
      );
    }

    const dateValide = /^\d{4}-\d{2}-\d{2}$/.test(dateCours);
    const date = dateValide
      ? new Date(`${dateCours}T12:00:00`)
      : new Date("invalid");

    if (Number.isNaN(date.getTime())) {
      return NextResponse.json(
        { message: "La date du cours est invalide." },
        { status: 400 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const enseignement = await prisma.enseignement.findFirst({
      where: {
        id: enseignementId,
        professeurId: professeur.professeurId,
        anneeScolaireId: anneeScolaire.id,
        actif: true,
      },
    });

    if (!enseignement) {
      return NextResponse.json(
        { message: "Cet enseignement ne vous est pas affecté." },
        { status: 403 }
      );
    }

    const nouveauCours = await prisma.cours.create({
      data: {
        enseignementId: enseignement.id,
        dateCours: date,
        titre: titre || null,
        contenu: contenu || null,
        remarque: remarque || null,
        creeParId: professeur.userId,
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

    return NextResponse.json(
      {
        message: "Cours enregistré avec succès.",
        cours: nouveauCours,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST COURS PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Impossible d'enregistrer le cours." },
      { status: 500 }
    );
  }
}
