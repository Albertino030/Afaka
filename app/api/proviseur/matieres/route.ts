
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierAcces() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  const session = await verifierSession(token);

  if (
    !session ||
    !["ADMIN", "PROVISEUR"].includes(session.role)
  ) {
    return null;
  }

  return session;
}

// GET : récupérer et rechercher les matières
export async function GET(request: NextRequest) {
  try {
    const session = await verifierAcces();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    const recherche = searchParams.get("recherche")?.trim() ?? "";
    const statut = searchParams.get("statut") ?? "tous";

    const where: {
      OR?: Array<{
        nom?: { contains: string };
        code?: { contains: string };
      }>;
      actif?: boolean;
    } = {};

    if (recherche) {
      where.OR = [
        { nom: { contains: recherche } },
        { code: { contains: recherche } },
      ];
    }

    if (statut === "actif") {
      where.actif = true;
    }

    if (statut === "inactif") {
      where.actif = false;
    }

    const matieres = await prisma.matiere.findMany({
      where,
      orderBy: {
        nom: "asc",
      },
    });

    return NextResponse.json(matieres);
  } catch (error) {
    console.error("GET MATIERES :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des matières." },
      { status: 500 }
    );
  }
}

// POST : créer une matière
export async function POST(request: NextRequest) {
  try {
    const session = await verifierAcces();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const code =
      typeof body.code === "string"
        ? body.code.trim().toUpperCase()
        : "";

    const nom =
      typeof body.nom === "string"
        ? body.nom.trim()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    if (!nom) {
      return NextResponse.json(
        { message: "Le nom de la matière est obligatoire." },
        { status: 400 }
      );
    }

    if (nom.length > 100) {
      return NextResponse.json(
        { message: "Le nom ne doit pas dépasser 100 caractères." },
        { status: 400 }
      );
    }

    if (code.length > 30) {
      return NextResponse.json(
        { message: "Le code ne doit pas dépasser 30 caractères." },
        { status: 400 }
      );
    }

    const nomExistant = await prisma.matiere.findUnique({
      where: { nom },
    });

    if (nomExistant) {
      return NextResponse.json(
        { message: "Cette matière existe déjà." },
        { status: 409 }
      );
    }

    if (code) {
      const codeExistant = await prisma.matiere.findUnique({
        where: { code },
      });

      if (codeExistant) {
        return NextResponse.json(
          { message: "Ce code est déjà utilisé." },
          { status: 409 }
        );
      }
    }

    const matiere = await prisma.matiere.create({
      data: {
        nom,
        code: code || null,
        description: description || null,
        actif: true,
      },
    });

    return NextResponse.json(
      {
        message: "Matière créée avec succès.",
        matiere,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST MATIERES :", error);

    return NextResponse.json(
      { message: "Erreur lors de la création de la matière." },
      { status: 500 }
    );
  }
}
