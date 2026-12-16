import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

// GET : consulter une matière
export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await verifierAcces();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const matiere = await prisma.matiere.findUnique({
      where: { id },
    });

    if (!matiere) {
      return NextResponse.json(
        { message: "Matière introuvable." },
        { status: 404 }
      );
    }

    return NextResponse.json(matiere);
  } catch (error) {
    console.error("GET MATIERE :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement de la matière." },
      { status: 500 }
    );
  }
}

// PUT : modifier ou réactiver une matière
export async function PUT(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await verifierAcces();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const matiereExistante = await prisma.matiere.findUnique({
      where: { id },
    });

    if (!matiereExistante) {
      return NextResponse.json(
        { message: "Matière introuvable." },
        { status: 404 }
      );
    }

    const nom =
      typeof body.nom === "string"
        ? body.nom.trim()
        : "";

    const code =
      typeof body.code === "string"
        ? body.code.trim().toUpperCase()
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

    if (nom.length > 100 || code.length > 30) {
      return NextResponse.json(
        { message: "Le nom ou le code est trop long." },
        { status: 400 }
      );
    }

    // Vérifier les doublons de nom
    const doublonNom = await prisma.matiere.findFirst({
      where: {
        nom,
        NOT: { id },
      },
    });

    if (doublonNom) {
      return NextResponse.json(
        { message: "Ce nom de matière est déjà utilisé." },
        { status: 409 }
      );
    }

    // Vérifier les doublons de code
    if (code) {
      const doublonCode = await prisma.matiere.findFirst({
        where: {
          code,
          NOT: { id },
        },
      });

      if (doublonCode) {
        return NextResponse.json(
          { message: "Ce code est déjà utilisé." },
          { status: 409 }
        );
      }
    }

    // Modifier les informations et réactiver si demandé
    const matiere = await prisma.matiere.update({
      where: { id },
      data: {
        nom,
        code: code || null,
        description: description || null,

        ...(typeof body.actif === "boolean"
          ? { actif: body.actif }
          : {}),
      },
    });

    const message =
      body.actif === true && !matiereExistante.actif
        ? "Matière réactivée avec succès."
        : "Matière modifiée avec succès.";

    return NextResponse.json({
      message,
      matiere,
    });
  } catch (error) {
    console.error("PUT MATIERE :", error);

    return NextResponse.json(
      { message: "Erreur lors de la modification de la matière." },
      { status: 500 }
    );
  }
}

// DELETE : désactiver une matière
export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const session = await verifierAcces();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const matiere = await prisma.matiere.findUnique({
      where: { id },
    });

    if (!matiere) {
      return NextResponse.json(
        { message: "Matière introuvable." },
        { status: 404 }
      );
    }

    if (!matiere.actif) {
      return NextResponse.json(
        { message: "Cette matière est déjà désactivée." },
        { status: 400 }
      );
    }

    const matiereDesactivee = await prisma.matiere.update({
      where: { id },
      data: {
        actif: false,
      },
    });

    return NextResponse.json({
      message: "Matière désactivée avec succès.",
      matiere: matiereDesactivee,
    });
  } catch (error) {
    console.error("DELETE MATIERE :", error);

    return NextResponse.json(
      { message: "Erreur lors de la désactivation de la matière." },
      { status: 500 }
    );
  }
}