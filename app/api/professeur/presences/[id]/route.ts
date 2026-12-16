
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";


function dateMadagascar() {
  const maintenant = new Date();

  const parties = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Indian/Antananarivo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(maintenant);

  const annee = Number(parties.find((p) => p.type === "year")?.value);
  const mois = Number(parties.find((p) => p.type === "month")?.value);
  const jour = Number(parties.find((p) => p.type === "day")?.value);

  return new Date(Date.UTC(annee, mois - 1, jour));
}

function coordonneesValides(body: any) {
  const latitude = Number(body.latitude);
  const longitude = Number(body.longitude);
  const precision = Number(body.precisionLocalisation);

  return {
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    precisionLocalisation: Number.isFinite(precision) ? precision : null,
  };
}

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

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.id },
    include: {
      professeur: true,
    },
  });

  if (
    !utilisateur ||
    !utilisateur.actif ||
    utilisateur.role !== "PROFESSEUR" ||
    !utilisateur.professeur ||
    !utilisateur.professeur.actif
  ) {
    return {
      erreur: NextResponse.json(
        { message: "Accès réservé aux professeurs actifs." },
        { status: 403 }
      ),
    };
  }

  return {
    utilisateur,
  };
}

async function obtenirAnneeActive() {
  return prisma.anneeScolaire.findFirst({
    where: {
      active: true,
      cloturee: false,
    },
  });
}

// GET : récupérer les présences du professeur
export async function GET() {
  try {
    const auth = await verifierProfesseur();

    if (auth.erreur) return auth.erreur;

    const utilisateur = auth.utilisateur;
    const anneeScolaire = await obtenirAnneeActive();

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const aujourdHui = dateMadagascar();

    const [presencesDuJour, historique] = await Promise.all([
      prisma.presencePersonnel.findMany({
        where: {
          userId: utilisateur.id,
          anneeScolaireId: anneeScolaire.id,
          datePresence: aujourdHui,
        },
        orderBy: {
          heureArrivee: "asc",
        },
      }),

      prisma.presencePersonnel.findMany({
        where: {
          userId: utilisateur.id,
          anneeScolaireId: anneeScolaire.id,
        },
        orderBy: [
          { datePresence: "desc" },
          { heureArrivee: "desc" },
        ],
        take: 100,
      }),
    ]);

    const presenceEnCours =
      presencesDuJour.find(
        (presence) => presence.heureArrivee && !presence.heureDepart
      ) ?? null;

    return NextResponse.json({
      anneeScolaire,
      aujourdHui,
      presencesDuJour,
      presenceEnCours,
      historique,
    });
  } catch (error) {
    console.error("GET PRESENCES PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des présences." },
      { status: 500 }
    );
  }
}

// POST : commencer ou terminer une période de présence
export async function POST(request: NextRequest) {
  try {
    const auth = await verifierProfesseur();

    if (auth.erreur) return auth.erreur;

    const utilisateur = auth.utilisateur;
    const body = await request.json();

    const anneeScolaire = await obtenirAnneeActive();

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 404 }
      );
    }

    const aujourdHui = dateMadagascar();
    const maintenant = new Date();

    // Commencer une nouvelle période
    if (body.action === "ARRIVEE") {
      const presenceOuverte = await prisma.presencePersonnel.findFirst({
        where: {
          userId: utilisateur.id,
          anneeScolaireId: anneeScolaire.id,
          datePresence: aujourdHui,
          heureArrivee: { not: null },
          heureDepart: null,
        },
      });

      if (presenceOuverte) {
        return NextResponse.json(
          {
            message:
              "Tu as déjà une période de présence en cours. Enregistre d'abord ton départ.",
          },
          { status: 409 }
        );
      }

      const gps = coordonneesValides(body);

      const presence = await prisma.presencePersonnel.create({
        data: {
          userId: utilisateur.id,
          anneeScolaireId: anneeScolaire.id,
          datePresence: aujourdHui,
          statut: "PRESENT",
          heureArrivee: maintenant,
          latitude: gps.latitude,
          longitude: gps.longitude,
          precisionLocalisation: gps.precisionLocalisation,
        },
      });

      return NextResponse.json(
        {
          message: "Nouvelle arrivée enregistrée.",
          presence,
        },
        { status: 201 }
      );
    }

    // Terminer une période précise
    if (body.action === "DEPART") {
      if (!body.presenceId || typeof body.presenceId !== "string") {
        return NextResponse.json(
          { message: "Identifiant de présence manquant." },
          { status: 400 }
        );
      }

      const presence = await prisma.presencePersonnel.findFirst({
        where: {
          id: body.presenceId,
          userId: utilisateur.id,
          anneeScolaireId: anneeScolaire.id,
          datePresence: aujourdHui,
        },
      });

      if (!presence) {
        return NextResponse.json(
          { message: "Cette période de présence est introuvable." },
          { status: 404 }
        );
      }

      if (!presence.heureArrivee || presence.heureDepart) {
        return NextResponse.json(
          { message: "Cette période est déjà terminée ou invalide." },
          { status: 409 }
        );
      }

      const gps = coordonneesValides(body);

      const resultat = await prisma.presencePersonnel.updateMany({
        where: {
          id: presence.id,
          userId: utilisateur.id,
          heureDepart: null,
        },
        data: {
          heureDepart: maintenant,
          latitudeDepart: gps.latitude,
          longitudeDepart: gps.longitude,
          precisionDepart: gps.precisionLocalisation,
        },
      });

      if (resultat.count === 0) {
        return NextResponse.json(
          { message: "Cette période a déjà été terminée." },
          { status: 409 }
        );
      }

      const presenceMiseAJour =
        await prisma.presencePersonnel.findUnique({
          where: { id: presence.id },
        });

      return NextResponse.json({
        message: "Départ enregistré avec succès.",
        presence: presenceMiseAJour,
      });
    }

    return NextResponse.json(
      { message: "Action inconnue." },
      { status: 400 }
    );
  } catch (error) {
    console.error("POST PRESENCES PROFESSEUR :", error);

    return NextResponse.json(
      { message: "Erreur lors de l'enregistrement de la présence." },
      { status: 500 }
    );
  }
}
