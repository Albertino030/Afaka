
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function obtenirSession() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) return null;

    const session = await verifierSession(token);

    if (!session || !["SURVEILLANT", "ADMIN"].includes(session.role)) {
      return null;
    }

    return session;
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

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
      select: {
        id: true,
        libelle: true,
      },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 },
      );
    }

    const { searchParams } = new URL(request.url);

    const classeId = searchParams.get("classeId") || "";
    const recherche = (searchParams.get("recherche") || "").trim();

    const classes = await prisma.classe.findMany({
      where: {
        anneeScolaireId: anneeScolaire.id,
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
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
        eleve: {
          actif: true,
          ...(recherche
            ? {
                OR: [
                  {
                    nom: {
                      contains: recherche,
                    },
                  },
                  {
                    prenom: {
                      contains: recherche,
                    },
                  },
                  {
                    matricule: {
                      contains: recherche,
                    },
                  },
                ],
              }
            : {}),
        },
        ...(classeId ? { classeId } : {}),
      },
      select: {
        id: true,
        eleve: {
          select: {
            id: true,
            matricule: true,
            nom: true,
            prenom: true,
            sexe: true,
            dateNaissance: true,
            telephoneParent: true,
            nomParent: true,
          },
        },
        classe: {
          select: {
            id: true,
            nom: true,
            niveau: true,
          },
        },
        presences: {
          where: {
            statut: {
              in: ["ABSENT", "RETARD", "JUSTIFIE"],
            },
          },
          select: {
            id: true,
            statut: true,
          },
        },
        incidents: {
          where: {
            anneeScolaireId: anneeScolaire.id,
          },
          select: {
            id: true,
            statut: true,
            gravite: true,
            type: true,
          },
        },
      },
      orderBy: [
        { eleve: { nom: "asc" } },
        { eleve: { prenom: "asc" } },
      ],
    });

    const eleves = inscriptions.map((inscription) => {
      const absences = inscription.presences.filter(
        (presence) => presence.statut === "ABSENT",
      ).length;

      const retards = inscription.presences.filter(
        (presence) => presence.statut === "RETARD",
      ).length;

      const incidentsOuverts = inscription.incidents.filter(
        (incident) =>
          incident.statut === "OUVERT" ||
          incident.statut === "EN_COURS",
      ).length;

      return {
        id: inscription.id,
        eleve: inscription.eleve,
        classe: inscription.classe,
        statistiques: {
          absences,
          retards,
          incidents: inscription.incidents.length,
          incidentsOuverts,
        },
      };
    });

    const statistiques = {
      totalEleves: eleves.length,
      totalAbsences: eleves.reduce(
        (total, eleve) => total + eleve.statistiques.absences,
        0,
      ),
      totalRetards: eleves.reduce(
        (total, eleve) => total + eleve.statistiques.retards,
        0,
      ),
      totalIncidents: eleves.reduce(
        (total, eleve) => total + eleve.statistiques.incidents,
        0,
      ),
    };

    return NextResponse.json({
      anneeScolaire,
      classes,
      eleves,
      statistiques,
    });
  } catch (error) {
    console.error(
      "Erreur GET /api/surveillant/suivi-eleves :",
      error,
    );

    return NextResponse.json(
      { message: "Erreur lors du chargement du suivi des élèves." },
      { status: 500 },
    );
  }
}
