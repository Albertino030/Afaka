
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  verifierSession,
} from "@/lib/auth";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const joursAutorises = [
  "LUNDI",
  "MARDI",
  "MERCREDI",
  "JEUDI",
  "VENDREDI",
  "SAMEDI",
  "DIMANCHE",
] as const;

type Jour = (typeof joursAutorises)[number];

const typesAutorises = [
  "COURS",
  "REUNION",
  "CONFERENCE",
  "REPOS",
  "IMPREVU",
  "AUTRE",
] as const;

type TypeEmploi = (typeof typesAutorises)[number];

function erreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

/* =========================================================
   VÉRIFICATION DE LA SESSION DU PROVISEUR
   ========================================================= */

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "PROVISEUR") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

/* =========================================================
   VÉRIFICATION DU PROFESSEUR CONNECTÉ
   ========================================================= */

async function verifierProfesseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "PROFESSEUR") {
      return null;
    }

    const utilisateur = await prisma.user.findUnique({
      where: {
        id: session.id,
      },
      select: {
        id: true,
        actif: true,
        professeur: {
          select: {
            id: true,
            actif: true,
          },
        },
      },
    });

    if (
      !utilisateur ||
      !utilisateur.actif ||
      !utilisateur.professeur ||
      !utilisateur.professeur.actif
    ) {
      return null;
    }

    return {
      session,
      professeur: utilisateur.professeur,
    };
  } catch {
    return null;
  }
}

/* =========================================================
   OUTILS DE VALIDATION
   ========================================================= */

function heureValide(heure: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(heure);
}

function chevauchement(
  debutA: string,
  finA: string,
  debutB: string,
  finB: string
) {
  return debutA < finB && debutB < finA;
}

function estObjet(
  valeur: unknown
): valeur is Record<string, unknown> {
  return (
    typeof valeur === "object" &&
    valeur !== null &&
    !Array.isArray(valeur)
  );
}

/* =========================================================
   GET : DÉTAIL D'UNE SÉANCE POUR LE PROFESSEUR
   ========================================================= */

export async function GET(
  _request: Request,
  context: RouteContext
) {
  const resultat = await verifierProfesseur();

  if (!resultat) {
    return erreur(
      "Accès réservé au professeur connecté.",
      401
    );
  }

  try {
    const { id } = await context.params;

    const anneeScolaire =
      await prisma.anneeScolaire.findFirst({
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
      return erreur(
        "Aucune année scolaire active n'est disponible.",
        404
      );
    }

    const emploiDuTemps =
      await prisma.emploiDuTemps.findFirst({
        where: {
          id,
          anneeScolaireId: anneeScolaire.id,

          enseignement: {
            professeurId: resultat.professeur.id,
            actif: true,
            anneeScolaireId: anneeScolaire.id,
          },
        },

        include: {
          enseignement: {
            include: {
              classe: true,
              matiere: true,
              professeur: {
                include: {
                  user: {
                    select: {
                      id: true,
                      nom: true,
                      prenom: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

    if (!emploiDuTemps) {
      return erreur(
        "Séance introuvable ou vous n'êtes pas autorisé à la consulter.",
        404
      );
    }

    return NextResponse.json({
      emploiDuTemps,
      anneeScolaire,
    });
  } catch (error) {
    console.error(
      "GET détail emploi du temps professeur :",
      error
    );

    return erreur(
      "Impossible de récupérer les détails de cette séance.",
      500
    );
  }
}

/* =========================================================
   PUT : MODIFICATION PAR LE PROVISEUR
   ========================================================= */

export async function PUT(
  request: Request,
  context: RouteContext
) {
  const session = await verifierProviseur();

  if (!session) {
    return erreur("Accès non autorisé.", 401);
  }

  try {
    const { id } = await context.params;

    const existant =
      await prisma.emploiDuTemps.findUnique({
        where: { id },
      });

    if (!existant) {
      return erreur("Élément introuvable.", 404);
    }

    const body: unknown = await request.json();

    if (!estObjet(body)) {
      return erreur(
        "Les données envoyées sont invalides.",
        400
      );
    }

    const type =
      typeof body.type === "string"
        ? body.type.trim().toUpperCase()
        : "COURS";

    if (
      !typesAutorises.includes(type as TypeEmploi)
    ) {
      return erreur(
        "Type d'emploi du temps invalide.",
        400
      );
    }

    const jour =
      typeof body.jour === "string"
        ? body.jour.trim().toUpperCase()
        : "";

    if (!joursAutorises.includes(jour as Jour)) {
      return erreur("Jour invalide.", 400);
    }

    const enseignementId =
      typeof body.enseignementId === "string"
        ? body.enseignementId.trim()
        : "";

    const titre =
      typeof body.titre === "string"
        ? body.titre.trim()
        : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const salle =
      typeof body.salle === "string"
        ? body.salle.trim()
        : "";

    const heureDebut =
      typeof body.heureDebut === "string"
        ? body.heureDebut.trim()
        : "";

    const heureFin =
      typeof body.heureFin === "string"
        ? body.heureFin.trim()
        : "";

    const touteLaJournee =
      body.touteLaJournee === true;

    if (type === "COURS" && !enseignementId) {
      return erreur(
        "Un cours doit avoir une affectation professeur / classe / matière.",
        400
      );
    }

    if (type !== "COURS" && !titre) {
      return erreur(
        "Le titre de l'événement est obligatoire.",
        400
      );
    }

    if (!touteLaJournee) {
      if (!heureDebut || !heureFin) {
        return erreur(
          "Les heures de début et de fin sont obligatoires.",
          400
        );
      }

      if (
        !heureValide(heureDebut) ||
        !heureValide(heureFin)
      ) {
        return erreur("Format d'heure invalide.", 400);
      }

      if (heureDebut >= heureFin) {
        return erreur(
          "L'heure de fin doit être supérieure à l'heure de début.",
          400
        );
      }
    }

    let enseignement: {
      professeurId: string;
      classeId: string;
    } | null = null;

    if (type === "COURS") {
      enseignement =
        await prisma.enseignement.findFirst({
          where: {
            id: enseignementId,
            actif: true,
            anneeScolaireId: existant.anneeScolaireId,

            professeur: {
              actif: true,
              user: {
                actif: true,
                role: "PROFESSEUR",
              },
            },
          },
          select: {
            professeurId: true,
            classeId: true,
          },
        });

      if (!enseignement) {
        return erreur(
          "Affectation introuvable ou inactive.",
          404
        );
      }
    }

    const autres =
      await prisma.emploiDuTemps.findMany({
        where: {
          id: { not: id },
          anneeScolaireId: existant.anneeScolaireId,
          jour: jour as Jour,
        },
        include: {
          enseignement: true,
        },
      });

    if (
      !touteLaJournee &&
      heureDebut &&
      heureFin
    ) {
      const conflit = autres.find((autre) => {
        if (
          autre.touteLaJournee ||
          !autre.heureDebut ||
          !autre.heureFin
        ) {
          return false;
        }

        if (
          !chevauchement(
            heureDebut,
            heureFin,
            autre.heureDebut,
            autre.heureFin
          )
        ) {
          return false;
        }

        if (enseignement && autre.enseignement) {
          if (
            enseignement.professeurId ===
            autre.enseignement.professeurId
          ) {
            return true;
          }

          if (
            enseignement.classeId ===
            autre.enseignement.classeId
          ) {
            return true;
          }
        }

        if (
          salle &&
          autre.salle &&
          salle.toLowerCase() ===
            autre.salle.toLowerCase()
        ) {
          return true;
        }

        return false;
      });

      if (conflit) {
        return erreur(
          "Conflit d'emploi du temps : professeur, classe ou salle déjà occupé(e).",
          409
        );
      }
    }

    const emploiDuTemps =
      await prisma.emploiDuTemps.update({
        where: { id },

        data: {
          type: type as TypeEmploi,

          enseignementId:
            type === "COURS"
              ? enseignementId
              : null,

          jour: jour as Jour,

          heureDebut: touteLaJournee
            ? null
            : heureDebut,

          heureFin: touteLaJournee
            ? null
            : heureFin,

          titre:
            type === "COURS"
              ? null
              : titre || null,

          description: description || null,
          salle: salle || null,
          touteLaJournee,
        },

        include: {
          enseignement: {
            include: {
              professeur: {
                include: {
                  user: {
                    select: {
                      id: true,
                      nom: true,
                      prenom: true,
                    },
                  },
                },
              },
              matiere: true,
              classe: true,
            },
          },
        },
      });

    return NextResponse.json({
      message: "Élément modifié avec succès.",
      emploiDuTemps,
    });
  } catch (error) {
    console.error("PUT emploi du temps :", error);

    return erreur(
      "Impossible de modifier l'élément.",
      500
    );
  }
}

/* =========================================================
   DELETE : SUPPRESSION PAR LE PROVISEUR
   ========================================================= */

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  const session = await verifierProviseur();

  if (!session) {
    return erreur("Accès non autorisé.", 401);
  }

  try {
    const { id } = await context.params;

    const existant =
      await prisma.emploiDuTemps.findUnique({
        where: { id },
      });

    if (!existant) {
      return erreur("Élément introuvable.", 404);
    }

    await prisma.emploiDuTemps.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Élément supprimé avec succès.",
    });
  } catch (error) {
    console.error("DELETE emploi du temps :", error);

    return erreur(
      "Impossible de supprimer l'élément.",
      500
    );
  }
}
