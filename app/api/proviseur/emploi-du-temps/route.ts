import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE,
  verifierSession,
} from "@/lib/auth";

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

type DonneesEmploi = {
  type: TypeEmploi;
  enseignementId: string | null;
  jour: Jour;
  heureDebut: string | null;
  heureFin: string | null;
  titre: string | null;
  description: string | null;
  salle: string | null;
  touteLaJournee: boolean;
};

async function verifierProviseur() {
  const cookieStore = await cookies();

  const token =
    cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  try {
    const session =
      await verifierSession(token);

    if (
      !session ||
      session.role !== "PROVISEUR"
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
): valeur is Record<string, unknown> {
  return (
    typeof valeur === "object" &&
    valeur !== null &&
    !Array.isArray(valeur)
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

function lireType(
  valeur: unknown
): TypeEmploi | null {
  if (
    typeof valeur !== "string"
  ) {
    return null;
  }

  const type =
    valeur.trim().toUpperCase();

  if (
    typesAutorises.includes(
      type as TypeEmploi
    )
  ) {
    return type as TypeEmploi;
  }

  return null;
}

function lireJour(
  valeur: unknown
): Jour | null {
  if (
    typeof valeur !== "string"
  ) {
    return null;
  }

  const jour =
    valeur.trim().toUpperCase();

  if (
    joursAutorises.includes(
      jour as Jour
    )
  ) {
    return jour as Jour;
  }

  return null;
}

function lireTexte(
  valeur: unknown
): string | null {
  if (
    typeof valeur !== "string"
  ) {
    return null;
  }

  const texte = valeur.trim();

  return texte || null;
}

function lireBoolean(
  valeur: unknown
): boolean {
  return valeur === true;
}

function lireDonneesEmploi(
  valeur: unknown
): DonneesEmploi | null {
  if (!estObjet(valeur)) {
    return null;
  }

  const type =
    lireType(valeur.type) ??
    "COURS";

  const jour =
    lireJour(valeur.jour);

  if (!jour) {
    return null;
  }

  let enseignementId: string | null =
    null;

  if (
    typeof valeur.enseignementId ===
    "string"
  ) {
    enseignementId =
      valeur.enseignementId.trim() ||
      null;
  }

  const touteLaJournee =
    lireBoolean(
      valeur.touteLaJournee
    );

  let heureDebut: string | null =
    null;

  let heureFin: string | null =
    null;

  if (
    typeof valeur.heureDebut ===
    "string"
  ) {
    heureDebut =
      valeur.heureDebut.trim() ||
      null;
  }

  if (
    typeof valeur.heureFin ===
    "string"
  ) {
    heureFin =
      valeur.heureFin.trim() ||
      null;
  }

  const titre =
    lireTexte(valeur.titre);

  const description =
    lireTexte(
      valeur.description
    );

  const salle =
    lireTexte(valeur.salle);

  /*
   * Un cours doit obligatoirement
   * avoir une affectation.
   */
  if (
    type === "COURS" &&
    !enseignementId
  ) {
    return null;
  }

  /*
   * Un événement toute la journée
   * n'a pas besoin d'horaires.
   */
  if (!touteLaJournee) {
    if (
      !heureDebut ||
      !heureFin
    ) {
      return null;
    }

    if (
      !heureValide(
        heureDebut
      ) ||
      !heureValide(
        heureFin
      )
    ) {
      return null;
    }

    if (
      heureDebut >= heureFin
    ) {
      return null;
    }
  } else {
    heureDebut = null;
    heureFin = null;
  }

  /*
   * Les événements généraux
   * doivent avoir un titre.
   */
  if (
    type !== "COURS" &&
    !titre
  ) {
    return null;
  }

  return {
    type,
    enseignementId,
    jour,
    heureDebut,
    heureFin,
    titre,
    description,
    salle,
    touteLaJournee,
  };
}

/* =========================================================
   GET
   ========================================================= */

export async function GET() {
  const session =
    await verifierProviseur();

  if (!session) {
    return erreur(
      "Accès non autorisé.",
      401
    );
  }

  try {
    const anneeScolaire =
      await prisma.anneeScolaire.findFirst({
        where: {
          active: true,
          cloturee: false,
        },
      });

    if (!anneeScolaire) {
      return NextResponse.json({
        emploisDuTemps: [],
        anneeScolaire: null,
      });
    }

    const emploisDuTemps =
      await prisma.emploiDuTemps.findMany({
        where: {
          anneeScolaireId:
            anneeScolaire.id,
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

        orderBy: [
          {
            jour: "asc",
          },
          {
            touteLaJournee:
              "desc",
          },
          {
            heureDebut:
              "asc",
          },
        ],
      });

    return NextResponse.json({
      emploisDuTemps,
      anneeScolaire,
    });
  } catch (error) {
    console.error(
      "GET /api/proviseur/emploi-du-temps :",
      error
    );

    return erreur(
      "Impossible de charger l'emploi du temps.",
      500
    );
  }
}

/* =========================================================
   POST
   ========================================================= */

export async function POST(
  request: Request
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
    const body: unknown =
      await request.json();

    if (!estObjet(body)) {
      return erreur(
        "Le contenu envoyé est invalide.",
        400
      );
    }

    let donneesBrutes: unknown[];

    if (
      Array.isArray(
        body.seances
      )
    ) {
      donneesBrutes =
        body.seances;
    } else {
      donneesBrutes = [
        body,
      ];
    }

    if (
      donneesBrutes.length === 0
    ) {
      return erreur(
        "Ajoute au moins un élément.",
        400
      );
    }

    const donnees: DonneesEmploi[] =
      [];

    for (
      let i = 0;
      i < donneesBrutes.length;
      i++
    ) {
      const emploi =
        lireDonneesEmploi(
          donneesBrutes[i]
        );

      if (!emploi) {
        return erreur(
          `L'élément ${i + 1} est invalide. Vérifie le type, le jour, les horaires et les informations obligatoires.`,
          400
        );
      }

      donnees.push(emploi);
    }

    /* =====================================================
       ANNÉE ACTIVE
       ===================================================== */

    const anneeScolaire =
      await prisma.anneeScolaire.findFirst({
        where: {
          active: true,
          cloturee: false,
        },
      });

    if (!anneeScolaire) {
      return erreur(
        "Aucune année scolaire active.",
        400
      );
    }

    /* =====================================================
       RÉCUPÉRER LES ENSEIGNEMENTS
       ===================================================== */

    const enseignementIds =
      donnees
        .map(
          (item) =>
            item.enseignementId
        )
        .filter(
          (
            id
          ): id is string =>
            Boolean(id)
        );

    const enseignements =
      enseignementIds.length
        ? await prisma.enseignement.findMany(
            {
              where: {
                id: {
                  in: [
                    ...new Set(
                      enseignementIds
                    ),
                  ],
                },

                actif: true,

                anneeScolaireId:
                  anneeScolaire.id,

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
          )
        : [];

    const enseignementParId =
      new Map(
        enseignements.map(
          (enseignement) => [
            enseignement.id,
            enseignement,
          ]
        )
      );

    /* =====================================================
       VÉRIFIER LES COURS
       ===================================================== */

    for (
      const item of donnees
    ) {
      if (
        item.type === "COURS"
      ) {
        if (
          !item.enseignementId ||
          !enseignementParId.has(
            item.enseignementId
          )
        ) {
          return erreur(
            "L'enseignement sélectionné est introuvable ou inactif.",
            400
          );
        }
      }
    }

    /* =====================================================
       SÉANCES EXISTANTES
       ===================================================== */

    const joursUtilises = [
      ...new Set(
        donnees.map(
          (item) =>
            item.jour
        )
      ),
    ];

    const existants =
      await prisma.emploiDuTemps.findMany({
        where: {
          anneeScolaireId:
            anneeScolaire.id,

          jour: {
            in: joursUtilises,
          },
        },

        include: {
          enseignement: true,
        },
      });

    /* =====================================================
       CONFLITS
       ===================================================== */

    for (
      let i = 0;
      i < donnees.length;
      i++
    ) {
      const actuel =
        donnees[i];

      for (
        let j = i + 1;
        j < donnees.length;
        j++
      ) {
        const autre =
          donnees[j];

        if (
          actuel.jour !==
          autre.jour
        ) {
          continue;
        }

        /*
         * Toute la journée
         * bloque toute la journée.
         */
        if (
          actuel.touteLaJournee ||
          autre.touteLaJournee
        ) {
          return erreur(
            `Conflit entre les éléments ${i + 1} et ${j + 1} : un élément occupe toute la journée.`,
            409
          );
        }

        if (
          !actuel.heureDebut ||
          !actuel.heureFin ||
          !autre.heureDebut ||
          !autre.heureFin
        ) {
          continue;
        }

        if (
          !chevauchement(
            actuel.heureDebut,
            actuel.heureFin,
            autre.heureDebut,
            autre.heureFin
          )
        ) {
          continue;
        }

        const ensA =
          actuel.enseignementId
            ? enseignementParId.get(
                actuel.enseignementId
              )
            : null;

        const ensB =
          autre.enseignementId
            ? enseignementParId.get(
                autre.enseignementId
              )
            : null;

        const memeProfesseur =
          Boolean(
            ensA &&
              ensB &&
              ensA.professeurId ===
                ensB.professeurId
          );

        const memeClasse =
          Boolean(
            ensA &&
              ensB &&
              ensA.classeId ===
                ensB.classeId
          );

        const memeSalle =
          Boolean(
            actuel.salle &&
              autre.salle &&
              actuel.salle
                .toLowerCase() ===
                autre.salle
                  .toLowerCase()
          );

        if (
          memeProfesseur ||
          memeClasse ||
          memeSalle
        ) {
          return erreur(
            `Conflit entre les éléments ${i + 1} et ${j + 1} : professeur, classe ou salle déjà occupé(e).`,
            409
          );
        }
      }
    }

    /*
     * Vérification avec les données
     * déjà présentes en base.
     */
    for (
      const actuel of donnees
    ) {
      const conflit =
        existants.find(
          (existant) => {
            if (
              existant.jour !==
              actuel.jour
            ) {
              return false;
            }

            if (
              actuel.touteLaJournee ||
              existant.touteLaJournee
            ) {
              return true;
            }

            if (
              !actuel.heureDebut ||
              !actuel.heureFin ||
              !existant.heureDebut ||
              !existant.heureFin
            ) {
              return false;
            }

            if (
              !chevauchement(
                actuel.heureDebut,
                actuel.heureFin,
                existant.heureDebut,
                existant.heureFin
              )
            ) {
              return false;
            }

            const ensActuel =
              actuel.enseignementId
                ? enseignementParId.get(
                    actuel.enseignementId
                  )
                : null;

            const memeProfesseur =
              Boolean(
                ensActuel &&
                  existant.enseignement &&
                  ensActuel.professeurId ===
                    existant
                      .enseignement
                      .professeurId
              );

            const memeClasse =
              Boolean(
                ensActuel &&
                  existant.enseignement &&
                  ensActuel.classeId ===
                    existant
                      .enseignement
                      .classeId
              );

            const memeSalle =
              Boolean(
                actuel.salle &&
                  existant.salle &&
                  actuel.salle
                    .toLowerCase() ===
                    existant.salle
                      .toLowerCase()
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
    }

    /* =====================================================
       CRÉATION
       ===================================================== */

    const emploisCrees =
      await prisma.$transaction(
        donnees.map(
          (item) =>
            prisma.emploiDuTemps.create(
              {
                data: {
                  type: item.type,

                  enseignementId:
                    item.enseignementId,

                  anneeScolaireId:
                    anneeScolaire.id,

                  jour: item.jour,

                  heureDebut:
                    item.heureDebut,

                  heureFin:
                    item.heureFin,

                  titre:
                    item.titre,

                  description:
                    item.description,

                  salle:
                    item.salle,

                  touteLaJournee:
                    item.touteLaJournee,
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
            )
        )
      );

    return NextResponse.json(
      {
        message: `${emploisCrees.length} élément(s) ajouté(s) à l'emploi du temps.`,

        emploisDuTemps:
          emploisCrees,
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "POST /api/proviseur/emploi-du-temps :",
      error
    );

    return erreur(
      "Impossible de créer l'élément. Vérifie les données envoyées.",
      500
    );
  }
}