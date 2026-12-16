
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

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  context: RouteContext
) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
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

    const existante = await prisma.classe.findUnique({
      where: { id },
    });

    if (!existante) {
      return NextResponse.json(
        { message: "Classe introuvable." },
        { status: 404 }
      );
    }

    const nom =
      typeof donnees.nom === "string"
        ? donnees.nom.trim()
        : existante.nom;

    const niveau =
      typeof donnees.niveau === "string"
        ? donnees.niveau.trim()
        : existante.niveau;

    if (!nom || nom.length > 100 || !niveau || niveau.length > 50) {
      return NextResponse.json(
        { message: "Le nom et le niveau sont obligatoires." },
        { status: 400 }
      );
    }

    let capacite = existante.capacite;

    if ("capacite" in donnees) {
      const valeur = donnees.capacite;

      if (valeur === null || valeur === "") {
        capacite = null;
      } else {
        const nombre = Number(valeur);

        if (!Number.isInteger(nombre) || nombre < 1) {
          return NextResponse.json(
            { message: "La capacité doit être un entier positif." },
            { status: 400 }
          );
        }

        capacite = nombre;
      }
    }

    const classe = await prisma.classe.update({
      where: { id },
      data: { nom, niveau, capacite },
    });

    return NextResponse.json({
      message: "Classe modifiée avec succès.",
      classe,
    });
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

    console.error("[CLASSES] PATCH :", error);

    return NextResponse.json(
      { message: "Impossible de modifier la classe." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const classe = await prisma.classe.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            inscriptions: true,
            enseignements: true,
          },
        },
      },
    });

    if (!classe) {
      return NextResponse.json(
        { message: "Classe introuvable." },
        { status: 404 }
      );
    }

    if (
      classe._count.inscriptions > 0 ||
      classe._count.enseignements > 0
    ) {
      return NextResponse.json(
        {
          message:
            "Cette classe est déjà utilisée par des inscriptions ou des enseignements. Elle ne peut pas être supprimée.",
        },
        { status: 409 }
      );
    }

    await prisma.classe.delete({ where: { id } });

    return NextResponse.json({
      message: "Classe supprimée avec succès.",
    });
  } catch (error) {
    console.error("[CLASSES] DELETE :", error);

    return NextResponse.json(
      { message: "Impossible de supprimer la classe." },
      { status: 500 }
    );
  }
}
