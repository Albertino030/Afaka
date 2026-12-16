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

type TypeEmploi =
  (typeof typesAutorises)[number];

async function verifierProviseur() {
  const cookieStore =
    await cookies();

  const token =
    cookieStore.get(
      SESSION_COOKIE
    )?.value;

  if (!token) {
    return null;
  }

  try {
    const session =
      await verifierSession(
        token
      );

    if (
      !session ||
      session.role !==
        "PROVISEUR"
    ) {
      return null;
    }

    return session;
  } catch (error) {
    console.error(
      "Erreur vérification session proviseur :",
      error
    );

    return null;
  }
}

function erreur(
  message: string,
  status: number
) {
  return NextResponse.json(
    {
      message,
    },
    {
      status,
    }
  );
}

function estObjet(
  valeur: unknown
): valeur is Record<
  string,
  unknown
> {
  return (
    typeof valeur ===
      "object" &&
    valeur !== null &&
    !Array.isArray(
      valeur
    )
  );
}

function heureValide(
  heure: string
) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(
    heure
  );
}

function chevauchement(
  debutA: string,
  finA: string,
  debutB: string,
  finB: string
) {
  return (
    debutA < finB &&
    debutB < finA
  );
}

/* =========================================================
   PUT
   ========================================================= */

export async function PUT(
  request: Request,
  context: RouteContext
) {
  const session =
    await verifierProviseur();

  if (!session) {
    return erreur(
      "Accès non autorisé.",
      401
    );
  }

  try {
    const { id } =
      await context.params;

    if (!id) {
      return erreur(
        "Identifiant manquant.",
        400
      );
    }

    const body: unknown =
      await request.json();

    if (!estObjet(body)) {
      return erreur(
        "Les données envoyées sont invalides.",
        400
      );
    }

    const existant =
      await prisma.emploiDuTemps.findUnique(
        {
          where: {
            id,
          },
        }
      );

    if (!existant) {
      return erreur(
        "Élément introuvable.",
        404
      );
    }

    const type =
      typeof body.type ===
      "string"
        ? body.type
            .trim()
            .toUpperCase()
        : existant.type;

    if (
      !typesAutorises.includes(
        type as TypeEmploi
      )
    ) {
      return erreur(
        "Type d'emploi du temps invalide.",
        400
      );
    }

    const jour =
      typeof body.jour ===
      "string"
        ? body.jour
            .trim()
            .toUpperCase()
        : existant.jour;

    if (
      !joursAutorises.includes(
        jour as Jour
      )
    ) {
      return erreur(
        "Jour invalide.",
        400
      );
    }

    let enseignementId:
      | string
      | null =
      null;

    if (
      typeof body.enseignementId ===
      "string"
    ) {
      enseignementId =
        body.enseignementId.trim() ||
        null;
    } else {
      enseignementId =
        existant.enseignementId;
    }

    const titre =
      typeof body.titre ===
      "string"
        ? body.titre.trim() ||
          null
        : existant.titre;

    const description =
      typeof body.description ===
      "string"
        ? body.description.trim() ||
          null
        : existant.description;

    const salle =
      typeof body.salle ===
      "string"
        ? body.salle.trim() ||
          null
        : existant.salle;

    const touteLaJournee =
      typeof body.touteLaJournee ===
      "boolean"
        ? body.touteLaJournee
        : existant.touteLaJournee;

    let heureDebut:
      | string
      | null =
      null;

    let heureFin:
      | string
      | null =
      null;

    if (touteLaJournee) {
      heureDebut = null;
      heureFin = null;
    } else {
      heureDebut =
        typeof body.heureDebut ===
        "string"
          ? body.heureDebut.trim()
          : existant.heureDebut;

      heureFin =
        typeof body.heureFin ===
        "string"
          ? body.heureFin.trim()
          : existant.heureFin;

      if (
        !heureDebut ||
        !heureFin
      ) {
        return erreur(
          "Les horaires sont obligatoires.",
          400
        );
      }

      if (
        !heureValide(
          heureDebut
        ) ||
        !heureValide(
          heureFin
        )
      ) {
        return erreur(
          "Format d'heure invalide.",
          400
        );
      }

      if (
        heureDebut >=
        heureFin
      ) {
        return erreur(
          "L'heure de fin doit être supérieure à l'heure de début.",
          400
        );
      }
    }

    /*
     * Un COURS doit avoir
     * une affectation.
     */
    if (
      type === "COURS" &&
      !enseignementId
    ) {
      return erreur(
        "Un cours doit être associé à un enseignement.",
        400
      );
    }

    /*
     * Un événement général
     * doit avoir un titre.
     */
    if (
      type !== "COURS" &&
      !titre
    ) {
      return erreur(
        "Le titre est obligatoire pour cet événement.",
        400
      );
    }

    /* =====================================================
       ENSEIGNEMENT
       ===================================================== */

    let enseignement =
      null;

    if (
      enseignementId
    ) {
      enseignement =
        await prisma.enseignement.findFirst(
          {
            where: {
              id: enseignementId,

              actif: true,

              anneeScolaireId:
                existant.anneeScolaireId,

              professeur: {
                actif: true,

                user: {
                  actif: true,
                  role:
                    "PROFESSEUR",
                },
              },
            },

            include: {
              professeur: true,
              classe: true,
              matiere: true,
            },
          }
        );

      if (
        !enseignement
      ) {
        return erreur(
          "Enseignement introuvable ou inactif.",
          404
        );
      }
    }

    /* =====================================================
       RECHERCHE DES CONFLITS
       ===================================================== */

    const autres =
      await prisma.emploiDuTemps.findMany(
        {
          where: {
            id: {
              not: id,
            },

            anneeScolaireId:
              existant.anneeScolaireId,

            jour:
              jour as Jour,
          },

          include: {
            enseignement: true,
          },
        }
      );

    const conflit =
      autres.find(
        (autre) => {
          /*
           * Un élément toute la journée
           * entre en conflit avec tout.
           */
          if (
            touteLaJournee ||
            autre.touteLaJournee
          ) {
            return true;
          }

          if (
            !heureDebut ||
            !heureFin ||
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

          const memeProfesseur =
            Boolean(
              enseignement &&
                autre.enseignement &&
                enseignement.professeurId ===
                  autre
                    .enseignement
                    .professeurId
            );

          const memeClasse =
            Boolean(
              enseignement &&
                autre.enseignement &&
                enseignement.classeId ===
                  autre
                    .enseignement
                    .classeId
            );

          const memeSalle =
            Boolean(
              salle &&
                autre.salle &&
                salle.toLowerCase() ===
                  autre.salle.toLowerCase()
            );

          return (
            memeProfesseur ||
            memeClasse ||
            memeSalle
          );
        }
      );

    if (conflit) {
      return erreur(
        "Conflit d'horaire : professeur, classe ou salle déjà occupé(e).",
        409
      );
    }

    /* =====================================================
       MODIFICATION
       ===================================================== */

    const emploiDuTemps =
      await prisma.emploiDuTemps.update(
        {
          where: {
            id,
          },

          data: {
            type:
              type as TypeEmploi,

            enseignementId,

            jour:
              jour as Jour,

            heureDebut,

            heureFin,

            titre,

            description,

            salle,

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
        }
      );

    return NextResponse.json({
      message:
        "Élément modifié avec succès.",

      emploiDuTemps,
    });
  } catch (error) {
    console.error(
      "PUT /api/proviseur/emploi-du-temps/[id] :",
      error
    );

    return erreur(
      "Impossible de modifier l'élément.",
      500
    );
  }
}

/* =========================================================
   DELETE
   ========================================================= */

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  const session =
    await verifierProviseur();

  if (!session) {
    return erreur(
      "Accès non autorisé.",
      401
    );
  }

  try {
    const { id } =
      await context.params;

    if (!id) {
      return erreur(
        "Identifiant manquant.",
        400
      );
    }

    const existant =
      await prisma.emploiDuTemps.findUnique(
        {
          where: {
            id,
          },
        }
      );

    if (!existant) {
      return erreur(
        "Élément introuvable.",
        404
      );
    }

    await prisma.emploiDuTemps.delete(
      {
        where: {
          id,
        },
      }
    );

    return NextResponse.json({
      message:
        "Élément supprimé avec succès.",
    });
  } catch (error) {
    console.error(
      "DELETE /api/proviseur/emploi-du-temps/[id] :",
      error
    );

    return erreur(
      "Impossible de supprimer l'élément.",
      500
    );
  }
}