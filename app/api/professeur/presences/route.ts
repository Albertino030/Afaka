
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  verifierSession,
} from "@/lib/auth";


type ActionPresence = "ARRIVEE" | "DEPART" | "ENTREE" | "SORTIE";

type Coordonnees = {
  latitude: number | null;
  longitude: number | null;
  precision: number | null;
};

const LATITUDE_AFAKA = -23.3254167;
const LONGITUDE_AFAKA = 43.6893611;

// Attention : rayon de 100 mètres proposé comme valeur initiale.
// À confirmer selon la limite réelle de l'établissement.
const RAYON_AUTORISE_METRES = 100;

// Précision GPS maximale acceptée.
const PRECISION_MAXIMALE_METRES = 50;

/* =====================================================
   DATE ET JOUR DE MADAGASCAR
===================================================== */

function obtenirDateMadagascar(): Date {
  const maintenant = new Date();

  const parties = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Indian/Antananarivo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(maintenant);

  const annee = Number(
    parties.find((p) => p.type === "year")?.value
  );

  const mois = Number(
    parties.find((p) => p.type === "month")?.value
  );

  const jour = Number(
    parties.find((p) => p.type === "day")?.value
  );

  return new Date(Date.UTC(annee, mois - 1, jour));
}

function obtenirJourMadagascar(): string {
  const date = obtenirDateMadagascar();

  const jours = [
    "DIMANCHE",
    "LUNDI",
    "MARDI",
    "MERCREDI",
    "JEUDI",
    "VENDREDI",
    "SAMEDI",
  ];

  return jours[date.getUTCDay()];
}

/* =====================================================
   VALIDATION DES COORDONNÉES GPS
===================================================== */

function validerCoordonnees(body: unknown): Coordonnees | null {
  if (!body || typeof body !== "object") {
    return null;
  }

  const donnees = body as Record<string, unknown>;

  const latitude = donnees.latitude;
  const longitude = donnees.longitude;
  const precision = donnees.precisionLocalisation;

  // Coordonnées absentes : on les accepte uniquement
  // si les deux sont absentes.
  if (latitude == null && longitude == null) {
    return {
      latitude: null,
      longitude: null,
      precision: null,
    };
  }

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  if (
    typeof precision !== "number" ||
    !Number.isFinite(precision) ||
    precision < 0
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
    precision,
  };
}

/* =====================================================
   DISTANCE ENTRE DEUX COORDONNÉES GPS
===================================================== */

function calculerDistanceMetres(
  latitude1: number,
  longitude1: number,
  latitude2: number,
  longitude2: number
): number {
  const rayonTerre = 6371000;

  const rad = (degre: number) => (degre * Math.PI) / 180;

  const dLatitude = rad(latitude2 - latitude1);
  const dLongitude = rad(longitude2 - longitude1);

  const a =
    Math.sin(dLatitude / 2) ** 2 +
    Math.cos(rad(latitude1)) *
      Math.cos(rad(latitude2)) *
      Math.sin(dLongitude / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return rayonTerre * c;
}

/* =====================================================
   CONTRÔLE DE LA POSITION GPS
===================================================== */

function verifierPosition(coordonnees: Coordonnees) {
  if (
    coordonnees.latitude === null ||
    coordonnees.longitude === null ||
    coordonnees.precision === null
  ) {
    return {
      valide: false,
      message: "La localisation GPS est obligatoire pour enregistrer votre présence.",
    };
  }

  if (coordonnees.precision > PRECISION_MAXIMALE_METRES) {
    return {
      valide: false,
      message: `Votre GPS est trop imprécis (± ${Math.round(
        coordonnees.precision
      )} m). Une précision de ${PRECISION_MAXIMALE_METRES} mètres maximum est exigée.`,
    };
  }

  const distance = calculerDistanceMetres(
    LATITUDE_AFAKA,
    LONGITUDE_AFAKA,
    coordonnees.latitude,
    coordonnees.longitude
  );

  if (distance > RAYON_AUTORISE_METRES) {
    return {
      valide: false,
      message: `Vous êtes à environ ${Math.round(
        distance
      )} mètres de l'établissement. Vous devez être dans un rayon de ${RAYON_AUTORISE_METRES} mètres.`,
    };
  }

  return {
    valide: true,
    message: "",
  };
}

/* =====================================================
   VÉRIFICATION DU PROFESSEUR CONNECTÉ
===================================================== */

async function verifierProfesseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return {
      erreur: NextResponse.json(
        { message: "Vous devez vous connecter." },
        { status: 401 }
      ),
    };
  }

  const session = await verifierSession(token);

  if (!session?.id) {
    return {
      erreur: NextResponse.json(
        { message: "Session invalide." },
        { status: 401 }
      ),
    };
  }

  if (session.role !== "PROFESSEUR") {
    return {
      erreur: NextResponse.json(
        { message: "Accès réservé aux professeurs." },
        { status: 403 }
      ),
    };
  }

  const professeur = await prisma.professeur.findFirst({
    where: {
      userId: session.id,
      actif: true,
      user: {
        actif: true,
        role: "PROFESSEUR",
      },
    },
    select: {
      id: true,
    },
  });

  if (!professeur) {
    return {
      erreur: NextResponse.json(
        { message: "Profil professeur introuvable ou inactif." },
        { status: 404 }
      ),
    };
  }

  return {
    userId: session.id,
    professeurId: professeur.id,
  };
}

/* =====================================================
   CALCUL DU RETARD
===================================================== */

function calculerRetard(
  heurePrevue: string,
  heureReelle: Date
): number {
  const [heures, minutes] = heurePrevue.split(":").map(Number);

  const datePrevue = obtenirDateMadagascar();
  datePrevue.setUTCHours(heures, minutes, 0, 0);

  const difference =
    heureReelle.getTime() - datePrevue.getTime();

  return Math.max(0, Math.floor(difference / 60000));
}

/* =====================================================
   GET : CHARGER LES PRÉSENCES
===================================================== */

export async function GET() {
  try {
    const auth = await verifierProfesseur();

    if ("erreur" in auth) {
      return auth.erreur;
    }

    const dateDuJour = obtenirDateMadagascar();
    const jour = obtenirJourMadagascar();

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const [
      presencesDuJour,
      presenceEnCours,
      historique,
      emploisDuTemps,
      presencesCours,
      historiqueCours,
    ] = await Promise.all([
      prisma.presencePersonnel.findMany({
        where: {
          userId: auth.userId,
          anneeScolaireId: anneeScolaire.id,
          datePresence: dateDuJour,
        },
        orderBy: {
          heureArrivee: "asc",
        },
      }),

      prisma.presencePersonnel.findFirst({
        where: {
          userId: auth.userId,
          anneeScolaireId: anneeScolaire.id,
          heureArrivee: { not: null },
          heureDepart: null,
        },
        orderBy: [
          { datePresence: "desc" },
          { heureArrivee: "desc" },
        ],
      }),

      prisma.presencePersonnel.findMany({
        where: {
          userId: auth.userId,
          anneeScolaireId: anneeScolaire.id,
        },
        orderBy: [
          { datePresence: "desc" },
          { heureArrivee: "desc" },
        ],
        take: 30,
      }),

      prisma.emploiDuTemps.findMany({
        where: {
          anneeScolaireId: anneeScolaire.id,
          jour: jour as any,
          type: "COURS",
          touteLaJournee: false,
          enseignement: {
            professeurId: auth.professeurId,
            actif: true,
            anneeScolaireId: anneeScolaire.id,
          },
        },
        include: {
          enseignement: {
            include: {
              matiere: true,
              classe: true,
            },
          },
        },
        orderBy: {
          heureDebut: "asc",
        },
      }),

      prisma.presenceCours.findMany({
        where: {
          professeurId: auth.professeurId,
          anneeScolaireId: anneeScolaire.id,
          dateCours: dateDuJour,
        },
        include: {
          emploiDuTemps: true,
          enseignement: {
            include: {
              matiere: true,
              classe: true,
            },
          },
        },
        orderBy: {
          heureDebut: "asc",
        },
      }),

      prisma.presenceCours.findMany({
        where: {
          professeurId: auth.professeurId,
          anneeScolaireId: anneeScolaire.id,
        },
        include: {
          emploiDuTemps: true,
          enseignement: {
            include: {
              matiere: true,
              classe: true,
            },
          },
        },
        orderBy: {
          dateCours: "desc",
        },
        take: 30,
      }),
    ]);

    const presenceDuJour =
      presencesDuJour.length > 0
        ? presencesDuJour[presencesDuJour.length - 1]
        : null;

    return NextResponse.json({
      success: true,
      anneeScolaire,
      dateDuJour,
      jour,
      presencesDuJour,
      presenceEnCours,
      presenceDuJour,
      historique,
      emploisDuTemps,
      presencesCours,
      historiqueCours,
    });
  } catch (error) {
    console.error("Erreur GET présences professeur :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des présences." },
      { status: 500 }
    );
  }
}

/* =====================================================
   POST : ARRIVÉE / DÉPART / ENTRÉE / SORTIE
===================================================== */

export async function POST(request: NextRequest) {
  try {
    const auth = await verifierProfesseur();

    if ("erreur" in auth) {
      return auth.erreur;
    }

    const body = await request.json();
    const action = body.action as ActionPresence;

    const actionsAutorisees: ActionPresence[] = [
      "ARRIVEE",
      "DEPART",
      "ENTREE",
      "SORTIE",
    ];

    if (!actionsAutorisees.includes(action)) {
      return NextResponse.json(
        { message: "Action invalide." },
        { status: 400 }
      );
    }

    const coordonnees = validerCoordonnees(body);

    if (!coordonnees) {
      return NextResponse.json(
        { message: "Coordonnées GPS invalides." },
        { status: 400 }
      );
    }

    // Toutes les actions de présence exigent une position
    // vérifiée sur le campus.
    const controleGPS = verifierPosition(coordonnees);

    if (!controleGPS.valide) {
      return NextResponse.json(
        { message: controleGPS.message },
        { status: 403 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: {
        active: true,
        cloturee: false,
      },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const maintenant = new Date();
    const dateDuJour = obtenirDateMadagascar();

    /* ARRIVÉE À L'ÉTABLISSEMENT */

    if (action === "ARRIVEE") {
      const presenceOuverte =
        await prisma.presencePersonnel.findFirst({
          where: {
            userId: auth.userId,
            anneeScolaireId: anneeScolaire.id,
            heureArrivee: { not: null },
            heureDepart: null,
          },
        });

      if (presenceOuverte) {
        return NextResponse.json(
          {
            message:
              "Vous avez déjà une période de présence en cours. Enregistrez d'abord votre départ.",
            presence: presenceOuverte,
          },
          { status: 409 }
        );
      }

      const presence =
        await prisma.presencePersonnel.create({
          data: {
            userId: auth.userId,
            anneeScolaireId: anneeScolaire.id,
            datePresence: dateDuJour,
            heureArrivee: maintenant,
            statut: "PRESENT",
            latitude: coordonnees.latitude,
            longitude: coordonnees.longitude,
            precisionLocalisation: coordonnees.precision,
          },
        });

      return NextResponse.json({
        success: true,
        message: "Votre arrivée a été enregistrée.",
        presence,
      }, { status: 201 });
    }

    /* DÉPART DE L'ÉTABLISSEMENT */

    if (action === "DEPART") {
      const presenceId = body.presenceId;

      if (typeof presenceId !== "string" || !presenceId.trim()) {
        return NextResponse.json(
          { message: "Identifiant de présence manquant." },
          { status: 400 }
        );
      }

      const resultat =
        await prisma.presencePersonnel.updateMany({
          where: {
            id: presenceId,
            userId: auth.userId,
            anneeScolaireId: anneeScolaire.id,
            heureArrivee: { not: null },
            heureDepart: null,
          },
          data: {
            heureDepart: maintenant,
            latitudeDepart: coordonnees.latitude,
            longitudeDepart: coordonnees.longitude,
            precisionDepart: coordonnees.precision,
          },
        });

      if (resultat.count === 0) {
        return NextResponse.json(
          {
            message:
              "Cette période n'existe pas, ne vous appartient pas ou est déjà terminée.",
          },
          { status: 409 }
        );
      }

      const presence = await prisma.presencePersonnel.findUnique({
        where: { id: presenceId },
      });

      return NextResponse.json({
        success: true,
        message: "Votre départ a été enregistré.",
        presence,
      });
    }

    /* ENTRÉE DANS UN COURS */

    if (action === "ENTREE") {
      const emploiDuTempsId = body.emploiDuTempsId;

      if (
        typeof emploiDuTempsId !== "string" ||
        !emploiDuTempsId.trim()
      ) {
        return NextResponse.json(
          { message: "Séance de cours manquante." },
          { status: 400 }
        );
      }

      const jour = obtenirJourMadagascar();

      const seance = await prisma.emploiDuTemps.findFirst({
        where: {
          id: emploiDuTempsId,
          anneeScolaireId: anneeScolaire.id,
          jour: jour as any,
          type: "COURS",
          touteLaJournee: false,
          enseignement: {
            professeurId: auth.professeurId,
            actif: true,
            anneeScolaireId: anneeScolaire.id,
          },
        },
        include: {
          enseignement: true,
        },
      });

      if (!seance || !seance.enseignement) {
        return NextResponse.json(
          {
            message:
              "Ce cours ne vous appartient pas ou n'est pas prévu aujourd'hui.",
          },
          { status: 404 }
        );
      }

      if (!seance.heureDebut || !seance.heureFin) {
        return NextResponse.json(
          { message: "Les horaires de ce cours sont incomplets." },
          { status: 400 }
        );
      }

      const presenceExistante =
        await prisma.presenceCours.findFirst({
          where: {
            professeurId: auth.professeurId,
            emploiDuTempsId: seance.id,
            dateCours: dateDuJour,
          },
        });

      if (presenceExistante) {
        return NextResponse.json(
          {
            message:
              "La présence de ce cours a déjà été enregistrée.",
            presence: presenceExistante,
          },
          { status: 409 }
        );
      }

      const autreCoursEnCours =
        await prisma.presenceCours.findFirst({
          where: {
            professeurId: auth.professeurId,
            dateCours: dateDuJour,
            statut: "EN_COURS",
          },
        });

      if (autreCoursEnCours) {
        return NextResponse.json(
          {
            message:
              "Vous avez déjà un cours en cours. Enregistrez d'abord sa sortie.",
            presence: autreCoursEnCours,
          },
          { status: 409 }
        );
      }

      const retardMinutes = calculerRetard(
        seance.heureDebut,
        maintenant
      );

      const presence = await prisma.presenceCours.create({
        data: {
          professeurId: auth.professeurId,
          enseignementId: seance.enseignement.id,
          emploiDuTempsId: seance.id,
          anneeScolaireId: anneeScolaire.id,
          dateCours: dateDuJour,
          heureDebut: maintenant,
          statut: "EN_COURS",
          latitudeDebut: coordonnees.latitude,
          longitudeDebut: coordonnees.longitude,
          precisionDebut: coordonnees.precision,
        },
        include: {
          emploiDuTemps: true,
          enseignement: {
            include: {
              matiere: true,
              classe: true,
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        message:
          retardMinutes > 0
            ? `Entrée enregistrée avec ${retardMinutes} minute(s) de retard.`
            : "Entrée du cours enregistrée à l'heure.",
        retardMinutes,
        presence,
      }, { status: 201 });
    }

    /* SORTIE D'UN COURS */

    if (action === "SORTIE") {
      const presenceId = body.presenceId;

      if (typeof presenceId !== "string" || !presenceId.trim()) {
        return NextResponse.json(
          { message: "Identifiant de présence manquant." },
          { status: 400 }
        );
      }

      const resultat = await prisma.presenceCours.updateMany({
        where: {
          id: presenceId,
          professeurId: auth.professeurId,
          anneeScolaireId: anneeScolaire.id,
          statut: "EN_COURS",
        },
        data: {
          heureFin: maintenant,
          statut: "TERMINE",
          latitudeFin: coordonnees.latitude,
          longitudeFin: coordonnees.longitude,
          precisionFin: coordonnees.precision,
        },
      });

      if (resultat.count === 0) {
        return NextResponse.json(
          { message: "Présence introuvable ou déjà terminée." },
          { status: 409 }
        );
      }

      const presence = await prisma.presenceCours.findUnique({
        where: { id: presenceId },
      });

      return NextResponse.json({
        success: true,
        message: "Sortie du cours enregistrée.",
        presence,
      });
    }

    return NextResponse.json(
      { message: "Action non prise en charge." },
      { status: 400 }
    );
  } catch (error) {
    console.error("Erreur API présences professeur :", error);

    return NextResponse.json(
      {
        message: "Erreur lors de l'enregistrement de la présence.",
      },
      { status: 500 }
    );
  }
}
