import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return false;

  try {
    await verifierSession(token);
    return true;
  } catch {
    return false;
  }
}

function dateValide(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value)
  );
}

function validerDonnees(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { erreur: "Données invalides." } as const;
  }

  const data = body as Record<string, unknown>;

  const libelle =
    typeof data.libelle === "string" ? data.libelle.trim() : "";

  if (!/^\d{4}-\d{4}$/.test(libelle)) {
    return {
      erreur: "Le libellé doit respecter le format 2026-2027.",
    } as const;
  }

  const [debutAnnee, finAnnee] = libelle.split("-").map(Number);

  if (finAnnee !== debutAnnee + 1) {
    return {
      erreur: "Les deux années doivent être consécutives.",
    } as const;
  }

  if (!dateValide(data.dateDebut) || !dateValide(data.dateFin)) {
    return {
      erreur: "Veuillez saisir des dates valides.",
    } as const;
  }

  const dateDebut = new Date(`${data.dateDebut}T00:00:00.000Z`);
  const dateFin = new Date(`${data.dateFin}T00:00:00.000Z`);

  if (dateFin <= dateDebut) {
    return {
      erreur: "La date de fin doit être après la date de début.",
    } as const;
  }

  if (
    dateDebut.getUTCFullYear() !== debutAnnee ||
    dateFin.getUTCFullYear() !== finAnnee
  ) {
    return {
      erreur: "Les dates doivent correspondre aux années du libellé.",
    } as const;
  }

  return {
    donnees: {
      libelle,
      dateDebut,
      dateFin,
    },
  } as const;
}

// GET : récupérer les années scolaires
export async function GET() {
  if (!(await verifierAdmin())) {
    return NextResponse.json(
      { message: "Accès réservé à l'administrateur." },
      { status: 401 }
    );
  }

  try {
    const annees = await prisma.anneeScolaire.findMany({
      orderBy: [
        { dateDebut: "desc" },
        { createdAt: "desc" },
      ],
      select: {
        id: true,
        libelle: true,
        dateDebut: true,
        dateFin: true,
        active: true,
        cloturee: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ annees });
  } catch (error) {
    console.error(
      "Erreur de lecture des années scolaires :",
      error
    );

    return NextResponse.json(
      { message: "Impossible de charger les années scolaires." },
      { status: 500 }
    );
  }
}

// POST : créer une année scolaire
export async function POST(request: NextRequest) {
  if (!(await verifierAdmin())) {
    return NextResponse.json(
      { message: "Accès réservé à l'administrateur." },
      { status: 401 }
    );
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Le corps de la requête n'est pas un JSON valide." },
        { status: 400 }
      );
    }

    const validation = validerDonnees(body);

    if ("erreur" in validation) {
      return NextResponse.json(
        { message: validation.erreur },
        { status: 400 }
      );
    }

    const annee = await prisma.anneeScolaire.create({
      data: {
        ...validation.donnees,
        active: false,
        cloturee: false,
      },
    });

    return NextResponse.json(
      {
        message: "Année scolaire créée avec succès.",
        annee,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Cette année scolaire existe déjà." },
        { status: 409 }
      );
    }

    console.error(
      "Erreur de création de l'année scolaire :",
      error
    );

    return NextResponse.json(
      { message: "Impossible de créer cette année scolaire." },
      { status: 500 }
    );
  }
}
