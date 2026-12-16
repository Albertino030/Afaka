
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

const TYPES = [
  "ABSENCE",
  "RETARD",
  "DISCIPLINE",
  "SECURITE",
  "MATERIEL",
  "AUTRE",
] as const;

const GRAVITES = [
  "FAIBLE",
  "MOYENNE",
  "ELEVEE",
  "CRITIQUE",
] as const;

const STATUTS = ["OUVERT", "EN_COURS", "RESOLU", "CLOTURE"] as const;

async function obtenirSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);
    if (!session) return null;

    const utilisateur = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, role: true, actif: true },
    });

    if (
      !utilisateur ||
      !utilisateur.actif ||
      !["SURVEILLANT", "ADMIN", "PROVISEUR"].includes(
        utilisateur.role,
      )
    ) {
      return null;
    }

    return utilisateur;
  } catch {
    return null;
  }
}

async function trouverIncident(id: string) {
  const annee = await prisma.anneeScolaire.findFirst({
    where: { active: true, cloturee: false },
    select: { id: true },
  });

  if (!annee) return null;

  return prisma.incident.findFirst({
    where: {
      id,
      anneeScolaireId: annee.id,
    },
    include: {
      inscription: {
        include: {
          eleve: true,
          classe: true,
        },
      },
      creePar: {
        select: {
          id: true,
          nom: true,
          prenom: true,
          role: true,
        },
      },
      suiviPar: {
        select: {
          id: true,
          nom: true,
          prenom: true,
          role: true,
        },
      },
    },
  });
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const incident = await trouverIncident(id);

    if (!incident) {
      return NextResponse.json(
        { message: "Signalement introuvable dans l'année active." },
        { status: 404 },
      );
    }

    return NextResponse.json({ incident });
  } catch (error) {
    console.error("GET incident :", error);

    return NextResponse.json(
      { message: "Erreur lors de la consultation du signalement." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const incident = await trouverIncident(id);

    if (!incident) {
      return NextResponse.json(
        { message: "Signalement introuvable." },
        { status: 404 },
      );
    }

    const estAdminOuProviseur = ["ADMIN", "PROVISEUR"].includes(
      session.role,
    );

    if (
      !estAdminOuProviseur &&
      (incident.creeParId !== session.id || incident.statut !== "OUVERT")
    ) {
      return NextResponse.json(
        {
          message:
            "Vous pouvez uniquement modifier vos propres signalements encore ouverts.",
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    const data: Record<string, unknown> = {};

    if (body.titre !== undefined) {
      const titre = String(body.titre).trim();
      if (!titre) {
        return NextResponse.json(
          { message: "Le titre est obligatoire." },
          { status: 400 },
        );
      }
      data.titre = titre;
    }

    if (body.description !== undefined) {
      const description = String(body.description).trim();
      if (!description) {
        return NextResponse.json(
          { message: "La description est obligatoire." },
          { status: 400 },
        );
      }
      data.description = description;
    }

    if (body.type !== undefined) {
      if (!TYPES.includes(body.type)) {
        return NextResponse.json(
          { message: "Type invalide." },
          { status: 400 },
        );
      }
      data.type = body.type;
    }

    if (body.gravite !== undefined) {
      if (!GRAVITES.includes(body.gravite)) {
        return NextResponse.json(
          { message: "Gravité invalide." },
          { status: 400 },
        );
      }
      data.gravite = body.gravite;
    }

    if (body.dateIncident !== undefined) {
      const date = new Date(body.dateIncident);
      if (Number.isNaN(date.getTime())) {
        return NextResponse.json(
          { message: "Date invalide." },
          { status: 400 },
        );
      }
      data.dateIncident = date;
    }

    if (body.statut !== undefined) {
      if (!estAdminOuProviseur) {
        return NextResponse.json(
          { message: "Seul le Proviseur ou l'Admin peut changer le statut." },
          { status: 403 },
        );
      }

      if (!STATUTS.includes(body.statut)) {
        return NextResponse.json(
          { message: "Statut invalide." },
          { status: 400 },
        );
      }

      data.statut = body.statut;
      data.suiviParId = session.id;

      if (body.statut === "RESOLU" || body.statut === "CLOTURE") {
        data.resoluLe = new Date();
        data.resolution =
          body.resolution !== undefined
            ? String(body.resolution).trim() || null
            : incident.resolution;
      } else {
        data.resoluLe = null;
        if (body.resolution !== undefined) {
          data.resolution = String(body.resolution).trim() || null;
        }
      }
    } else if (body.resolution !== undefined && estAdminOuProviseur) {
      data.resolution = String(body.resolution).trim() || null;
      data.suiviParId = session.id;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "Aucune modification fournie." },
        { status: 400 },
      );
    }

    const updated = await prisma.incident.update({
      where: { id },
      data: data as any,
      include: {
        inscription: {
          include: {
            eleve: true,
            classe: true,
          },
        },
        creePar: {
          select: {
            id: true,
            nom: true,
            prenom: true,
            role: true,
          },
        },
        suiviPar: {
          select: {
            id: true,
            nom: true,
            prenom: true,
            role: true,
          },
        },
      },
    });

    return NextResponse.json({
      message: "Signalement mis à jour.",
      incident: updated,
    });
  } catch (error) {
    console.error("PATCH incident :", error);

    return NextResponse.json(
      { message: "Erreur lors de la modification du signalement." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 },
      );
    }

    const { id } = await params;
    const incident = await trouverIncident(id);

    if (!incident) {
      return NextResponse.json(
        { message: "Signalement introuvable." },
        { status: 404 },
      );
    }

    const estAdminOuProviseur = ["ADMIN", "PROVISEUR"].includes(
      session.role,
    );

    if (
      !estAdminOuProviseur &&
      (incident.creeParId !== session.id || incident.statut !== "OUVERT")
    ) {
      return NextResponse.json(
        {
          message:
            "Vous pouvez uniquement supprimer vos propres signalements encore ouverts.",
        },
        { status: 403 },
      );
    }

    await prisma.incident.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Signalement supprimé avec succès.",
    });
  } catch (error) {
    console.error("DELETE incident :", error);

    return NextResponse.json(
      { message: "Erreur lors de la suppression du signalement." },
      { status: 500 },
    );
  }
}
