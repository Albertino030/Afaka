
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const STATUTS = ["ABSENT", "RETARD"] as const;

function dateValide(value: unknown): Date | null {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    return null;
  }

  return date;
}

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

// GET : charger les élèves et tous les signalements d'une date.
export async function GET(request: NextRequest) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const annee = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
      select: {
        id: true,
        libelle: true,
      },
    });

    if (!annee) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const dateParam = request.nextUrl.searchParams.get("date");
    const date = dateValide(dateParam);

    if (!date) {
      return NextResponse.json(
        { message: "Date invalide. Utilisez AAAA-MM-JJ." },
        { status: 400 }
      );
    }

    const classes = await prisma.classe.findMany({
      where: {
        anneeScolaireId: annee.id,
      },
      select: {
        id: true,
        nom: true,
        niveau: true,
      },
      orderBy: {
        nom: "asc",
      },
    });

    const inscriptions = await prisma.inscription.findMany({
      where: {
        anneeScolaireId: annee.id,
        statut: "ACTIVE",
        eleve: {
          actif: true,
        },
      },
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
      orderBy: [
        { classe: { nom: "asc" } },
        { eleve: { nom: "asc" } },
      ],
    });

    const eleves = inscriptions.map((inscription) => ({
      inscriptionId: inscription.id,
      nom: inscription.eleve.nom,
      prenom: inscription.eleve.prenom,
      matricule: inscription.eleve.matricule,
      classeId: inscription.classe.id,
      classe: inscription.classe.nom,
      niveau: inscription.classe.niveau,
    }));

    // Chaque enregistrement est récupéré individuellement.
    const signalements = await prisma.presenceEleve.findMany({
      where: {
        datePresence: date,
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
        statut: true,
        justification: true,
        heureArrivee: true,
        inscription: {
          select: {
            eleve: {
              select: {
                nom: true,
                prenom: true,
                matricule: true,
              },
            },
            classe: {
              select: {
                nom: true,
                niveau: true,
              },
            },
          },
        },
      },
      orderBy: [
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      anneeScolaire: annee,
      classes,
      eleves,
      signalements: signalements.map((s) => ({
        id: s.id,
        inscriptionId: s.inscriptionId,
        statut: s.statut,
        justification: s.justification,
        heureArrivee: s.heureArrivee,
        eleve: s.inscription.eleve,
        classe: s.inscription.classe,
      })),
    });
  } catch (error) {
    console.error("GET /api/surveillant/presences :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des données." },
      { status: 500 }
    );
  }
}

// POST : toujours créer un nouveau signalement.
export async function POST(request: NextRequest) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const inscriptionId =
      typeof body.inscriptionId === "string"
        ? body.inscriptionId.trim()
        : "";

    const date = dateValide(body.date);
    const statut = body.statut;

    const justification =
      typeof body.justification === "string"
        ? body.justification.trim()
        : "";

    if (!inscriptionId || !date || !STATUTS.includes(statut)) {
      return NextResponse.json(
        { message: "Les informations envoyées sont invalides." },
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

    const annee = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
      select: {
        id: true,
      },
    });

    if (!annee) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const inscription = await prisma.inscription.findFirst({
      where: {
        id: inscriptionId,
        anneeScolaireId: annee.id,
        statut: "ACTIVE",
        eleve: {
          actif: true,
        },
      },
      select: {
        id: true,
      },
    });

    if (!inscription) {
      return NextResponse.json(
        {
          message:
            "Cet élève n'est pas inscrit dans l'année scolaire active.",
        },
        { status: 404 }
      );
    }

    let heureArrivee: Date | null = null;

    if (statut === "RETARD") {
      const [heures, minutes] = body.heureArrivee
        .split(":")
        .map(Number);

      heureArrivee = new Date(date);
      heureArrivee.setUTCHours(heures, minutes, 0, 0);
    }

    // IMPORTANT : create et non update.
    // Plusieurs retards du même élève le même jour sont autorisés.
    const nouveauSignalement = await prisma.presenceEleve.create({
      data: {
        inscriptionId,
        datePresence: date,
        statut,
        justification,
        heureArrivee,
        marqueParId: session.id,
      },
      select: {
        id: true,
      },
    });

    return NextResponse.json(
      {
        message: "Le signalement a été enregistré avec succès.",
        signalementId: nouveauSignalement.id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/surveillant/presences :", error);

    return NextResponse.json(
      {
        message:
          "Erreur lors de l'enregistrement du signalement.",
      },
      { status: 500 }
    );
  }
}
