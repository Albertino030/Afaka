
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function obtenirSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);
    const rolesAutorises = ["ADMIN", "SECRETAIRE", "PROVISEUR"];

    return rolesAutorises.includes(session.role) ? session : null;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json({
        anneeScolaire: null,
        classes: [],
        message: "Aucune année scolaire active.",
      });
    }

    const classes = await prisma.classe.findMany({
      where: { anneeScolaireId: anneeScolaire.id },
      include: {
        _count: {
          select: {
            inscriptions: true,
            enseignements: true,
          },
        },
      },
      orderBy: [{ niveau: "asc" }, { nom: "asc" }],
    });

    return NextResponse.json({ anneeScolaire, classes });
  } catch (error) {
    console.error("[CLASSES] GET :", error);

    return NextResponse.json(
      { message: "Impossible de charger les classes." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { message: "Données invalides." },
        { status: 400 }
      );
    }

    const donnees = body as Record<string, unknown>;
    const nom =
      typeof donnees.nom === "string" ? donnees.nom.trim() : "";
    const niveau =
      typeof donnees.niveau === "string"
        ? donnees.niveau.trim()
        : "";
    const capaciteBrute = donnees.capacite;

    if (!nom || !niveau || nom.length > 100 || niveau.length > 50) {
      return NextResponse.json(
        { message: "Le nom et le niveau sont obligatoires." },
        { status: 400 }
      );
    }

    let capacite: number | null = null;

    if (
      capaciteBrute !== undefined &&
      capaciteBrute !== null &&
      capaciteBrute !== ""
    ) {
      capacite = Number(capaciteBrute);

      if (!Number.isInteger(capacite) || capacite < 1) {
        return NextResponse.json(
          { message: "La capacité doit être un entier positif." },
          { status: 400 }
        );
      }
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Activez une année scolaire avant de créer une classe." },
        { status: 400 }
      );
    }

    const classe = await prisma.classe.create({
      data: {
        nom,
        niveau,
        capacite,
        anneeScolaireId: anneeScolaire.id,
      },
    });

    return NextResponse.json(
      { message: "Classe créée avec succès.", classe },
      { status: 201 }
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Ce nom de classe existe déjà pour cette année scolaire." },
        { status: 409 }
      );
    }

    console.error("[CLASSES] POST :", error);

    return NextResponse.json(
      { message: "Impossible de créer la classe." },
      { status: 500 }
    );
  }
}
