
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

export async function GET(
  _request: Request,
  { params }: RouteContext,
) {
  try {
    const session = await obtenirSession();

    if (!session) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 },
      );
    }

    const { id } = await params;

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

    const inscription = await prisma.inscription.findFirst({
      where: {
        id,
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
        eleve: {
          actif: true,
        },
      },
      select: {
        id: true,
        dateInscription: true,
        remarque: true,
        eleve: {
          select: {
            id: true,
            matricule: true,
            nom: true,
            prenom: true,
            sexe: true,
            dateNaissance: true,
            lieuNaissance: true,
            adresse: true,
            quartier: true,
            nomParent: true,
            telephoneParent: true,
            telephoneParent2: true,
            professionTuteur: true,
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
            datePresence: true,
            statut: true,
            heureArrivee: true,
            justification: true,
            createdAt: true,
            marquePar: {
              select: {
                nom: true,
                prenom: true,
                role: true,
              },
            },
          },
          orderBy: {
            datePresence: "desc",
          },
        },
        incidents: {
          where: {
            anneeScolaireId: anneeScolaire.id,
          },
          select: {
            id: true,
            titre: true,
            description: true,
            type: true,
            gravite: true,
            statut: true,
            dateIncident: true,
            resolution: true,
            resoluLe: true,
            creePar: {
              select: {
                nom: true,
                prenom: true,
                role: true,
              },
            },
            suiviPar: {
              select: {
                nom: true,
                prenom: true,
                role: true,
              },
            },
          },
          orderBy: {
            dateIncident: "desc",
          },
        },
      },
    });

    if (!inscription) {
      return NextResponse.json(
        { message: "Élève introuvable dans l'année scolaire active." },
        { status: 404 },
      );
    }

    const absences = inscription.presences.filter(
      (presence) => presence.statut === "ABSENT",
    ).length;

    const retards = inscription.presences.filter(
      (presence) => presence.statut === "RETARD",
    ).length;

    const absencesJustifiees = inscription.presences.filter(
      (presence) => presence.statut === "JUSTIFIE",
    ).length;

    const incidentsOuverts = inscription.incidents.filter(
      (incident) =>
        incident.statut === "OUVERT" ||
        incident.statut === "EN_COURS",
    ).length;

    return NextResponse.json({
      anneeScolaire,
      inscription: {
        id: inscription.id,
        dateInscription: inscription.dateInscription,
        remarque: inscription.remarque,
      },
      eleve: inscription.eleve,
      classe: inscription.classe,
      statistiques: {
        absences,
        retards,
        absencesJustifiees,
        incidents: inscription.incidents.length,
        incidentsOuverts,
      },
      historiquePresences: inscription.presences,
      incidents: inscription.incidents,
    });
  } catch (error) {
    console.error(
      "Erreur GET /api/surveillant/suivi-eleves/[id] :",
      error,
    );

    return NextResponse.json(
      { message: "Erreur lors du chargement de la fiche de l'élève." },
      { status: 500 },
    );
  }
}
