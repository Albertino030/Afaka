
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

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

export async function GET(request: NextRequest) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 },
      );
    }

    const annee = await prisma.anneeScolaire.findFirst({
      where: { active: true, cloturee: false },
      select: { id: true, libelle: true },
    });

    if (!annee) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 },
      );
    }

    const { searchParams } = new URL(request.url);
    const recherche = (searchParams.get("recherche") || "").trim();
    const classeId = searchParams.get("classeId") || "";
    const statut = searchParams.get("statut") || "";
    const type = searchParams.get("type") || "";

    const incidents = await prisma.incident.findMany({
      where: {
        anneeScolaireId: annee.id,
        ...(statut ? { statut: statut as any } : {}),
        ...(type ? { type: type as any } : {}),
        ...(classeId
          ? {
              inscription: {
                classeId,
              },
            }
          : {}),
        ...(recherche
          ? {
              OR: [
                { titre: { contains: recherche } },
                { description: { contains: recherche } },
                {
                  inscription: {
                    eleve: {
                      OR: [
                        { nom: { contains: recherche } },
                        { prenom: { contains: recherche } },
                        { matricule: { contains: recherche } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        inscription: {
          select: {
            id: true,
            classe: {
              select: {
                id: true,
                nom: true,
                niveau: true,
              },
            },
            eleve: {
              select: {
                id: true,
                matricule: true,
                nom: true,
                prenom: true,
              },
            },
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
      orderBy: { dateIncident: "desc" },
    });

    const classes = await prisma.classe.findMany({
      where: { anneeScolaireId: annee.id },
      select: { id: true, nom: true, niveau: true },
      orderBy: { nom: "asc" },
    });

    const inscriptions = await prisma.inscription.findMany({
      where: {
        anneeScolaireId: annee.id,
        statut: "ACTIVE",
        eleve: { actif: true },
      },
      select: {
        id: true,
        eleve: {
          select: {
            matricule: true,
            nom: true,
            prenom: true,
          },
        },
        classe: {
          select: { nom: true, niveau: true },
        },
      },
      orderBy: { eleve: { nom: "asc" } },
    });

    const statistiques = {
      total: incidents.length,
      ouverts: incidents.filter((i) => i.statut === "OUVERT").length,
      enCours: incidents.filter((i) => i.statut === "EN_COURS").length,
      resolus: incidents.filter(
        (i) => i.statut === "RESOLU" || i.statut === "CLOTURE",
      ).length,
      graves: incidents.filter(
        (i) => i.gravite === "ELEVEE" || i.gravite === "CRITIQUE",
      ).length,
    };

    return NextResponse.json({
      anneeScolaire: annee,
      incidents,
      classes,
      inscriptions,
      statistiques,
    });
  } catch (error) {
    console.error("GET incidents surveillant :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des incidents." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await obtenirSession();

    if (!session || !["SURVEILLANT", "ADMIN"].includes(session.role)) {
      return NextResponse.json(
        { message: "Vous n'avez pas le droit de créer un signalement." },
        { status: 403 },
      );
    }

    const annee = await prisma.anneeScolaire.findFirst({
      where: { active: true, cloturee: false },
      select: { id: true },
    });

    if (!annee) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 },
      );
    }

    const body = await request.json();

    const titre = String(body.titre || "").trim();
    const description = String(body.description || "").trim();
    const type = String(body.type || "");
    const gravite = String(body.gravite || "FAIBLE");
    const inscriptionId = body.inscriptionId
      ? String(body.inscriptionId)
      : null;

    if (!titre || !description) {
      return NextResponse.json(
        { message: "Le titre et la description sont obligatoires." },
        { status: 400 },
      );
    }

    if (!TYPES.includes(type as (typeof TYPES)[number])) {
      return NextResponse.json(
        { message: "Type de signalement invalide." },
        { status: 400 },
      );
    }

    if (!GRAVITES.includes(gravite as (typeof GRAVITES)[number])) {
      return NextResponse.json(
        { message: "Niveau de gravité invalide." },
        { status: 400 },
      );
    }

    if (inscriptionId) {
      const inscription = await prisma.inscription.findFirst({
        where: {
          id: inscriptionId,
          anneeScolaireId: annee.id,
          statut: "ACTIVE",
        },
      });

      if (!inscription) {
        return NextResponse.json(
          { message: "L'élève sélectionné n'est pas inscrit dans l'année active." },
          { status: 400 },
        );
      }
    }

    const dateIncident = body.dateIncident
      ? new Date(body.dateIncident)
      : new Date();

    if (Number.isNaN(dateIncident.getTime())) {
      return NextResponse.json(
        { message: "Date de l'incident invalide." },
        { status: 400 },
      );
    }

    const incident = await prisma.incident.create({
      data: {
        anneeScolaireId: annee.id,
        inscriptionId,
        creeParId: session.id,
        titre,
        description,
        type: type as (typeof TYPES)[number],
        gravite: gravite as (typeof GRAVITES)[number],
        statut: "OUVERT",
        dateIncident,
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
      },
    });

    return NextResponse.json(
      {
        message: "Signalement enregistré avec succès.",
        incident,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("POST incidents surveillant :", error);

    return NextResponse.json(
      { message: "Erreur lors de l'enregistrement du signalement." },
      { status: 500 },
    );
  }
}
