
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export async function PATCH(
  request: NextRequest,
  context: RouteContext
) {
  if (!(await verifierAdmin())) {
    return NextResponse.json(
      { message: "Accès réservé à l'administrateur." },
      { status: 401 }
    );
  }

  try {
    const { id } = await context.params;
    const body: unknown = await request.json();

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { message: "Données invalides." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;
    const action = data.action;

    const existante = await prisma.anneeScolaire.findUnique({
      where: { id },
    });

    if (!existante) {
      return NextResponse.json(
        { message: "Année scolaire introuvable." },
        { status: 404 }
      );
    }

    if (action === "activer") {
      if (existante.cloturee) {
        return NextResponse.json(
          { message: "Une année clôturée ne peut pas être réactivée." },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.anneeScolaire.updateMany({
          where: { active: true },
          data: { active: false },
        });

        await tx.anneeScolaire.update({
          where: { id },
          data: { active: true },
        });
      });

      return NextResponse.json({
        message: `L'année ${existante.libelle} est maintenant active.`,
      });
    }

    if (action === "desactiver") {
      await prisma.anneeScolaire.update({
        where: { id },
        data: { active: false },
      });

      return NextResponse.json({
        message: `L'année ${existante.libelle} a été désactivée.`,
      });
    }

    if (action === "cloturer") {
      await prisma.anneeScolaire.update({
        where: { id },
        data: { active: false, cloturee: true },
      });

      return NextResponse.json({
        message: `L'année ${existante.libelle} a été clôturée.`,
      });
    }

    if (action === "modifier") {
      if (existante.cloturee) {
        return NextResponse.json(
          { message: "Une année clôturée ne peut plus être modifiée." },
          { status: 400 }
        );
      }

      const libelle =
        typeof data.libelle === "string" ? data.libelle.trim() : "";

      if (!/^\d{4}-\d{4}$/.test(libelle)) {
        return NextResponse.json(
          { message: "Format attendu : 2026-2027." },
          { status: 400 }
        );
      }

      const [debutAnnee, finAnnee] = libelle.split("-").map(Number);

      if (finAnnee !== debutAnnee + 1) {
        return NextResponse.json(
          { message: "Les deux années doivent être consécutives." },
          { status: 400 }
        );
      }

      if (!dateValide(data.dateDebut) || !dateValide(data.dateFin)) {
        return NextResponse.json(
          { message: "Veuillez saisir des dates valides." },
          { status: 400 }
        );
      }

      const dateDebut = new Date(`${data.dateDebut}T00:00:00.000Z`);
      const dateFin = new Date(`${data.dateFin}T00:00:00.000Z`);

      if (
        dateFin <= dateDebut ||
        dateDebut.getUTCFullYear() !== debutAnnee ||
        dateFin.getUTCFullYear() !== finAnnee
      ) {
        return NextResponse.json(
          {
            message:
              "Les dates doivent correspondre aux années indiquées dans le libellé.",
          },
          { status: 400 }
        );
      }

      const annee = await prisma.anneeScolaire.update({
        where: { id },
        data: { libelle, dateDebut, dateFin },
      });

      return NextResponse.json({
        message: "Année scolaire modifiée avec succès.",
        annee,
      });
    }

    return NextResponse.json(
      { message: "Action non reconnue." },
      { status: 400 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Ce libellé existe déjà." },
        { status: 409 }
      );
    }

    console.error("Erreur sur l'année scolaire :", error);

    return NextResponse.json(
      { message: "Une erreur est survenue lors de l'opération." },
      { status: 500 }
    );
  }
}
