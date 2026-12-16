import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type LigneEleve = Record<string, unknown>;

type ClasseDisponible = {
  id: string;
  nom: string;
};

type SexeEleve = "MASCULIN" | "FEMININ" | "AUTRE";

type ChampsEleve = {
  matricule: string | null;
  nom: string;
  prenom: string;
  sexe: SexeEleve | null;
  dateNaissance: Date | null | undefined;
  ageRevolu: number | null | undefined;
  nomUsuel: string | null;
  trancheSADD: string | null;
  lieuNaissance: string | null;
  cycleScolaire: string | null;
  nomParent: string | null;
  professionTuteur: string | null;
  quartier: string | null;
  telephoneParent: string | null;
  telephoneParent2: string | null;
  cantineTable: string | null;
  circuit: string | null;
  adresse: string | null;
};

function erreur(message: string, status = 400) {
  return NextResponse.json({ message, error: message }, { status });
}

function texte(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  return String(valeur).trim();
}

function valeurOuNull(valeur: unknown): string | null {
  return texte(valeur) || null;
}

/**
 * Normalise les en-têtes :
 * "Nom de l'Élève" devient "nomdeleleve".
 */
function normaliserEntete(valeur: unknown): string {
  return texte(valeur)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/* ------------------------------------------------------------------ */
/*  MATRICULES SÉQUENTIELS                                             */
/* ------------------------------------------------------------------ */

// Anciens matricules aléatoires (AFK-2026-1A2B3C4D) : ignorés pour la suite.
const MATRICULE_ALEATOIRE = /^AFK-\d{4}-[0-9A-F]{8}$/;
const PREFIXE_DEFAUT = "AFK-";
const LARGEUR_DEFAUT = 4;

type SuiteMatricule = {
  prefixe: string;
  largeur: number;
  suivant: number;
};

/**
 * Cherche le plus grand matricule numérique existant et continue après lui.
 * Exemples : ...AFK-0010 => prochain AFK-0011 ; ...10 => prochain 11.
 * S'il n'y a aucun matricule : AFK-0001.
 */
function creerSuite(matricules: Iterable<string>): SuiteMatricule {
  let meilleur: { prefixe: string; largeur: number; numero: number } | null =
    null;

  for (const m of matricules) {
    if (MATRICULE_ALEATOIRE.test(m)) continue;

    const resultat = m.match(/^(.*?)(\d+)$/);
    if (!resultat) continue;

    const numero = Number(resultat[2]);
    if (!Number.isSafeInteger(numero)) continue;

    if (!meilleur || numero > meilleur.numero) {
      meilleur = {
        prefixe: resultat[1],
        largeur: resultat[2].length,
        numero,
      };
    }
  }

  return meilleur
    ? {
        prefixe: meilleur.prefixe,
        largeur: meilleur.largeur,
        suivant: meilleur.numero + 1,
      }
    : { prefixe: PREFIXE_DEFAUT, largeur: LARGEUR_DEFAUT, suivant: 1 };
}

function prochainMatricule(
  suite: SuiteMatricule,
  existants: Set<string>
): string {
  let matricule: string;

  do {
    matricule = `${suite.prefixe}${String(suite.suivant).padStart(
      suite.largeur,
      "0"
    )}`;
    suite.suivant++;
  } while (existants.has(matricule));

  existants.add(matricule);
  return matricule;
}

async function chargerMatricules(): Promise<Set<string>> {
  const lignes = await prisma.eleve.findMany({
    select: { matricule: true },
  });

  return new Set(lignes.map((l) => l.matricule));
}

/**
 * Reconnaissance automatisée des différentes appellations
 * possibles des colonnes Excel.
 */
const ALIAS_COLONNES: Record<string, string[]> = {
  matricule: [
    "matricule",
    "numero matricule",
    "num matricule",
    "n matricule",
    "code eleve",
    "numero eleve",
    "id eleve",
  ],
  nom: [
    "nom",
    "nom eleve",
    "nom de l'eleve",
    "nom de famille",
    "nom famille",
    "nom de l'enfant",
  ],
  prenom: [
    "prenom",
    "prenoms",
    "prenom eleve",
    "prenoms eleve",
    "prenoms de l'eleve",
    "prenom de l'eleve",
    "prenom de l'enfant",
  ],
  sexe: ["sexe", "genre"],
  dateNaissance: [
    "date naissance",
    "date de naissance",
    "date naissance eleve",
    "naissance",
    "ne le",
    "nee le",
  ],
  ageRevolu: ["age", "age revolu", "age actuel"],
  nomUsuel: [
    "nom usuel",
    "nom usuel village",
    "village",
    "nom usuel / village",
  ],
  trancheSADD: ["tranche sadd", "trancheSADD", "sadd"],
  lieuNaissance: ["lieu naissance", "lieu de naissance"],
  cycleScolaire: ["cycle scolaire", "cycle"],
  nomParent: [
    "parent",
    "tuteur",
    "nom parent",
    "nom du parent",
    "nom tuteur",
    "nom du tuteur",
    "parent tuteur",
    "parent tuteur contrat",
    "parent / tuteur (contrat)",
    "pere ou mere",
  ],
  professionTuteur: [
    "profession tuteur",
    "profession du tuteur",
    "profession parent",
    "profession du parent",
  ],
  quartier: ["quartier", "fokontany"],
  telephoneParent: [
    "telephone",
    "telephone parent",
    "telephone parent 1",
    "contact 1",
    "contact telephonique 1",
    "contact telephone 1",
    "contact parent",
    "tel",
  ],
  telephoneParent2: [
    "telephone parent 2",
    "contact 2",
    "contact telephonique 2",
    "contact telephone 2",
    "deuxieme contact",
    "telephone secondaire",
  ],
  cantineTable: [
    "cantine",
    "table de 8",
    "cantine table",
    "cantine table de 8",
    "cantine / table de 8",
  ],
  circuit: ["circuit", "circuit scolaire", "transport"],
  adresse: ["adresse", "adresse domicile", "domicile"],
  classe: [
    "classe",
    "classe 2027",
    "classe scolaire",
    "classe scolaire 2027",
    "classe actuelle",
    "classe nom",
    "classe id",
    "niveau",
  ],
};

/**
 * Recherche une valeur dans une ligne Excel.
 * 1. Recherche exacte après normalisation.
 * 2. Recherche approximative limitée aux noms de colonnes suffisamment longs.
 */
function lire(
  ligne: LigneEleve,
  nomsPossibles: string[],
  cleLogique?: string
): unknown {
  const alias = [
    ...nomsPossibles,
    ...(cleLogique ? ALIAS_COLONNES[cleLogique] ?? [] : []),
  ];

  const cibles = [...new Set(alias.map(normaliserEntete))];

  const entrees = Object.entries(ligne);

  for (const cible of cibles) {
    const correspondance = entrees.find(
      ([cle]) => normaliserEntete(cle) === cible
    );

    if (correspondance) return correspondance[1];
  }

  for (const cible of cibles) {
    if (cible.length < 8) continue;

    const correspondance = entrees.find(([cle]) => {
      const entete = normaliserEntete(cle);

      return (
        entete.length >= 8 &&
        (entete.includes(cible) || cible.includes(entete))
      );
    });

    if (correspondance) return correspondance[1];
  }

  return undefined;
}

function normaliserSexe(valeur: unknown): SexeEleve | null {
  const sexe = normaliserEntete(valeur);

  if (["m", "masculin", "homme", "garcon", "garconnet"].includes(sexe)) {
    return "MASCULIN";
  }

  if (["f", "feminin", "feminine", "femme", "fille"].includes(sexe)) {
    return "FEMININ";
  }

  if (["autre", "autres"].includes(sexe)) {
    return "AUTRE";
  }

  return null;
}

/**
 * Accepte :
 * - les dates Excel numériques ;
 * - les objets Date ;
 * - AAAA-MM-JJ et AAAA/MM/JJ ;
 * - JJ/MM/AAAA, JJ-MM-AAAA et JJ.MM.AAAA.
 */
function dateValide(valeur: unknown): Date | null | undefined {
  if (valeur === null || valeur === undefined || texte(valeur) === "") {
    return null;
  }

  if (typeof valeur === "number" && Number.isFinite(valeur)) {
    if (valeur < 1 || valeur > 2958465) return undefined;

    const jours = Math.floor(valeur);
    const date = new Date(Date.UTC(1899, 11, 30) + jours * 86400000);

    if (Number.isNaN(date.getTime())) return undefined;

    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    );
  }

  if (valeur instanceof Date) {
    if (Number.isNaN(valeur.getTime())) return undefined;

    return new Date(
      Date.UTC(
        valeur.getUTCFullYear(),
        valeur.getUTCMonth(),
        valeur.getUTCDate()
      )
    );
  }

  if (typeof valeur !== "string") return undefined;

  const brut = valeur.trim();

  let annee: number;
  let mois: number;
  let jour: number;

  const iso = brut.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);

  if (iso) {
    annee = Number(iso[1]);
    mois = Number(iso[2]);
    jour = Number(iso[3]);
  } else {
    const francais = brut.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/);

    if (!francais) return undefined;

    jour = Number(francais[1]);
    mois = Number(francais[2]);
    annee = Number(francais[3]);
  }

  const date = new Date(Date.UTC(annee, mois - 1, jour));

  if (
    annee < 1900 ||
    annee > 2100 ||
    date.getUTCFullYear() !== annee ||
    date.getUTCMonth() !== mois - 1 ||
    date.getUTCDate() !== jour
  ) {
    return undefined;
  }

  return date;
}

function entierOuNull(valeur: unknown): number | null | undefined {
  if (valeur === null || valeur === undefined || texte(valeur) === "") {
    return null;
  }

  const nombre =
    typeof valeur === "number"
      ? valeur
      : Number(texte(valeur).replace(",", "."));

  if (!Number.isInteger(nombre) || nombre < 0 || nombre > 120) {
    return undefined;
  }

  return nombre;
}

function donneesBrutesJSON(ligne: LigneEleve): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(ligne)) as Prisma.InputJsonValue;
}

function extraireChampsEleve(ligne: LigneEleve): ChampsEleve {
  const matricule = texte(
    lire(ligne, ["matricule", "numéro matricule", "code élève"], "matricule")
  );

  const nom = texte(
    lire(
      ligne,
      ["nom", "nom élève", "nom de l'élève", "nom de famille"],
      "nom"
    )
  );

  const prenom = texte(
    lire(
      ligne,
      ["prénom", "prénoms", "prénom élève", "prénoms de l'élève"],
      "prenom"
    )
  );

  const sexe = normaliserSexe(lire(ligne, ["sexe", "genre"], "sexe"));

  const dateNaissance = dateValide(
    lire(ligne, ["date de naissance", "date naissance"], "dateNaissance")
  );

  const ageRevolu = entierOuNull(
    lire(ligne, ["âge révolu", "âge", "age"], "ageRevolu")
  );

  return {
    matricule: matricule || null,
    nom,
    prenom,
    sexe,
    dateNaissance,
    ageRevolu,

    nomUsuel: valeurOuNull(lire(ligne, ["nom usuel / village"], "nomUsuel")),

    trancheSADD: valeurOuNull(lire(ligne, ["tranche SADD"], "trancheSADD")),

    lieuNaissance: valeurOuNull(
      lire(ligne, ["lieu de naissance"], "lieuNaissance")
    ),

    cycleScolaire: valeurOuNull(
      lire(ligne, ["cycle scolaire"], "cycleScolaire")
    ),

    nomParent: valeurOuNull(
      lire(ligne, ["parent / tuteur (contrat)"], "nomParent")
    ),

    professionTuteur: valeurOuNull(
      lire(ligne, ["profession tuteur"], "professionTuteur")
    ),

    quartier: valeurOuNull(lire(ligne, ["quartier"], "quartier")),

    telephoneParent: valeurOuNull(
      lire(ligne, ["contact téléphonique 1"], "telephoneParent")
    ),

    telephoneParent2: valeurOuNull(
      lire(ligne, ["contact téléphonique 2"], "telephoneParent2")
    ),

    cantineTable: valeurOuNull(
      lire(ligne, ["cantine / table de 8"], "cantineTable")
    ),

    circuit: valeurOuNull(lire(ligne, ["circuit"], "circuit")),

    adresse: valeurOuNull(lire(ligne, ["adresse"], "adresse")),
  };
}

async function sessionValide() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    return await verifierSession(token);
  } catch {
    return null;
  }
}

async function obtenirAnneeActive() {
  return prisma.anneeScolaire.findFirst({
    where: { active: true },
  });
}

async function choisirClasse(
  classeFournie: unknown,
  classesDisponibles: ClasseDisponible[]
): Promise<string | null> {
  const valeur = texte(classeFournie);

  if (!valeur) return null;

  const parId = classesDisponibles.find((classe) => classe.id === valeur);

  if (parId) return parId.id;

  const nomNormalise = normaliserEntete(valeur);

  const parNom = classesDisponibles.find(
    (classe) => normaliserEntete(classe.nom) === nomNormalise
  );

  if (parNom) return parNom.id;

  const candidats = classesDisponibles.filter((classe) => {
    const nom = normaliserEntete(classe.nom);

    return (
      nom.length >= 4 &&
      (nom.includes(nomNormalise) || nomNormalise.includes(nom))
    );
  });

  // Ne pas choisir arbitrairement si plusieurs classes correspondent.
  return candidats.length === 1 ? candidats[0].id : null;
}

function donneesElevePourCreation(champs: ChampsEleve, matricule: string) {
  if (!champs.sexe) {
    throw new Error("SEXE_NON_RECONNU");
  }

  return {
    matricule,
    nom: champs.nom,
    prenom: champs.prenom,
    sexe: champs.sexe,
    dateNaissance: champs.dateNaissance,
    ageRevolu: champs.ageRevolu,
    nomUsuel: champs.nomUsuel,
    trancheSADD: champs.trancheSADD,
    lieuNaissance: champs.lieuNaissance,
    cycleScolaire: champs.cycleScolaire,
    nomParent: champs.nomParent,
    professionTuteur: champs.professionTuteur,
    quartier: champs.quartier,
    telephoneParent: champs.telephoneParent,
    telephoneParent2: champs.telephoneParent2,
    cantineTable: champs.cantineTable,
    circuit: champs.circuit,
    adresse: champs.adresse,
  };
}

function validerChamps(champs: ChampsEleve): string | null {
  if (!champs.nom || !champs.prenom) {
    return "Nom ou prénom manquant. Vérifiez les en-têtes du fichier Excel.";
  }

  if (!champs.sexe) {
    return "Sexe absent ou non reconnu. Utilisez M, F, Masculin ou Féminin.";
  }

  if (champs.dateNaissance === undefined) {
    return "Date de naissance invalide ou format non reconnu.";
  }

  if (champs.ageRevolu === undefined) {
    return "L'âge doit être un nombre entier compris entre 0 et 120.";
  }

  return null;
}

function trouverClasseExcel(ligne: LigneEleve): unknown {
  return lire(
    ligne,
    [
      "classeId",
      "Classe 2027",
      "classe",
      "classeNom",
      "classe scolaire",
      "classe scolaire 2027",
      "classe actuelle",
      "niveau",
    ],
    "classe"
  );
}

/**
 * GET : liste les classes et les inscriptions de l'année active.
 */
export async function GET() {
  try {
    const session = await sessionValide();

    if (!session) {
      return erreur(
        "Session absente ou expirée. Veuillez vous reconnecter.",
        401
      );
    }

    const anneeScolaire = await obtenirAnneeActive();

    const classes = anneeScolaire
      ? await prisma.classe.findMany({
          where: { anneeScolaireId: anneeScolaire.id },
          select: { id: true, nom: true },
          orderBy: { nom: "asc" },
        })
      : [];

    const eleves = anneeScolaire
      ? await prisma.inscription.findMany({
          where: {
            anneeScolaireId: anneeScolaire.id,
            statut: "ACTIVE",
          },
          include: {
            eleve: true,
            classe: true,
          },
          orderBy: {
            eleve: { nom: "asc" },
          },
        })
      : [];

    return NextResponse.json({
      anneeScolaire,
      classes,
      eleves,
      message: anneeScolaire ? undefined : "Aucune année scolaire active.",
    });
  } catch (error) {
    console.error("GET /api/proviseur/eleves :", error);

    return erreur("Erreur serveur lors du chargement des élèves.", 500);
  }
}

/**
 * POST :
 * - ajout manuel d'un élève ;
 * - importation automatisée de plusieurs élèves.
 */
export async function POST(request: Request) {
  try {
    const session = await sessionValide();

    if (!session) {
      return erreur(
        "Session absente ou expirée. Veuillez vous reconnecter.",
        401
      );
    }

    const body: unknown = await request.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return erreur("Les données envoyées sont invalides.");
    }

    const donnees = body as Record<string, unknown>;

    // ---------------- IMPORT EXCEL / CSV ----------------
    if (donnees.action === "importer") {
      if (!Array.isArray(donnees.eleves)) {
        return erreur("La liste des élèves à importer est invalide.");
      }

      const lignes = donnees.eleves as LigneEleve[];

      if (lignes.length === 0) {
        return erreur("Le fichier ne contient aucun élève à importer.");
      }

      if (lignes.length > 500) {
        return erreur("L'importation est limitée à 500 élèves par opération.");
      }

      const anneeScolaire = await obtenirAnneeActive();

      const anneeDisponible =
        anneeScolaire && !anneeScolaire.cloturee ? anneeScolaire : null;

      const classes: ClasseDisponible[] = anneeDisponible
        ? await prisma.classe.findMany({
            where: { anneeScolaireId: anneeDisponible.id },
            select: { id: true, nom: true },
          })
        : [];

      const classeParDefaut =
        donnees.classeId ??
        donnees.classeImportParDefaut ??
        donnees.classeParDefaut;

      // Matricules déjà en base + suite logique (10 => 11 => 12...)
      const matriculesExistants = await chargerMatricules();
      const suite = creerSuite(matriculesExistants);

      const erreurs: { ligne: number; message: string }[] = [];

      let importes = 0;
      let inscrits = 0;
      let sansInscription = 0;
      let dejaPresents = 0;
      let ignores = 0;

      for (let index = 0; index < lignes.length; index++) {
        const ligne = lignes[index];
        const numeroLigne = index + 2;

        if (!ligne || typeof ligne !== "object" || Array.isArray(ligne)) {
          ignores++;
          erreurs.push({ ligne: numeroLigne, message: "Ligne invalide." });
          continue;
        }

        const champs = extraireChampsEleve(ligne);
        const erreurChamps = validerChamps(champs);

        if (erreurChamps) {
          ignores++;
          erreurs.push({ ligne: numeroLigne, message: erreurChamps });
          continue;
        }

        const classeExcel = trouverClasseExcel(ligne);

        const classeId = anneeDisponible
          ? await choisirClasse(classeExcel || classeParDefaut, classes)
          : null;

        try {
          // ---- Décision sur le matricule (hors transaction) ----
          let matricule: string;
          let eleveExistant: Awaited<
            ReturnType<typeof prisma.eleve.findUnique>
          > = null;

          if (champs.matricule && matriculesExistants.has(champs.matricule)) {
            const trouve = await prisma.eleve.findUnique({
              where: { matricule: champs.matricule },
            });

            const memeEleve =
              trouve &&
              normaliserEntete(`${trouve.nom}${trouve.prenom}`) ===
                normaliserEntete(`${champs.nom}${champs.prenom}`);

            if (trouve && memeEleve) {
              // Même élève déjà enregistré : on le réutilise.
              eleveExistant = trouve;
              matricule = trouve.matricule;
            } else {
              // Matricule pris par un autre élève : numéro suivant.
              matricule = prochainMatricule(suite, matriculesExistants);
            }
          } else if (champs.matricule) {
            matricule = champs.matricule;
            matriculesExistants.add(matricule);
          } else {
            matricule = prochainMatricule(suite, matriculesExistants);
          }

          const resultat = await prisma.$transaction(async (tx) => {
            const eleve =
              eleveExistant ??
              (await tx.eleve.create({
                data: donneesElevePourCreation(champs, matricule),
              }));

            const eleveCree = !eleveExistant;

            if (!anneeDisponible || !classeId) {
              return { eleveCree, etat: "aucune" as const };
            }

            const inscriptionExistante = await tx.inscription.findUnique({
              where: {
                eleveId_anneeScolaireId: {
                  eleveId: eleve.id,
                  anneeScolaireId: anneeDisponible.id,
                },
              },
            });

            if (inscriptionExistante?.statut === "ACTIVE") {
              return { eleveCree, etat: "deja" as const };
            }

            if (inscriptionExistante) {
              await tx.inscription.update({
                where: { id: inscriptionExistante.id },
                data: {
                  classeId,
                  statut: "ACTIVE",
                  donneesImportees: donneesBrutesJSON(ligne),
                },
              });

              return { eleveCree, etat: "inscrit" as const };
            }

            await tx.inscription.create({
              data: {
                eleveId: eleve.id,
                classeId,
                anneeScolaireId: anneeDisponible.id,
                statut: "ACTIVE",
                donneesImportees: donneesBrutesJSON(ligne),
              },
            });

            return { eleveCree, etat: "inscrit" as const };
          });

          if (resultat.etat === "deja") {
            dejaPresents++;
            erreurs.push({
              ligne: numeroLigne,
              message: "Élève déjà inscrit cette année : ligne ignorée.",
            });
            continue;
          }

          importes++;

          if (resultat.etat === "inscrit") {
            inscrits++;
          } else {
            sansInscription++;

            if (anneeDisponible && !classeId) {
              erreurs.push({
                ligne: numeroLigne,
                message:
                  "Élève enregistré, mais classe non reconnue : inscription non créée.",
              });
            }
          }
        } catch (error) {
          ignores++;

          const code =
            typeof error === "object" && error !== null && "code" in error
              ? String(error.code)
              : "";

          const messageErreur =
            error instanceof Error && error.message === "SEXE_NON_RECONNU"
              ? "Sexe non reconnu."
              : code === "P2002"
                ? "Une valeur unique existe déjà (matricule ou inscription)."
                : code === "P2003"
                  ? "Une relation liée à cette ligne n'est pas valide."
                  : "Erreur lors de l'enregistrement de cet élève.";

          erreurs.push({ ligne: numeroLigne, message: messageErreur });

          console.error(`Erreur importation ligne ${numeroLigne} :`, error);
        }
      }

      return NextResponse.json({
        message:
          `Importation terminée : ${importes} élève(s) enregistré(s), ` +
          `${inscrits} inscrit(s) dans une classe, ` +
          `${sansInscription} sans inscription, ` +
          `${dejaPresents} déjà présent(s) et ` +
          `${ignores} ligne(s) ignorée(s).`,
        importes,
        inscrits,
        sansInscription,
        dejaPresents,
        ignores,
        total: lignes.length,
        erreurs,
      });
    }

    // ---------------- AJOUT MANUEL ----------------
    const anneeScolaire = await obtenirAnneeActive();

    if (!anneeScolaire) {
      return erreur("Aucune année scolaire active.");
    }

    if (anneeScolaire.cloturee) {
      return erreur(
        "Cette année scolaire est clôturée : aucune inscription ne peut être ajoutée."
      );
    }

    const classes = await prisma.classe.findMany({
      where: { anneeScolaireId: anneeScolaire.id },
      select: { id: true, nom: true },
    });

    const champs = extraireChampsEleve(donnees);
    const erreurChamps = validerChamps(champs);

    if (erreurChamps) {
      return erreur(erreurChamps);
    }

    const classeId = await choisirClasse(donnees.classeId, classes);

    if (!classeId) {
      return erreur("Sélectionnez une classe valide pour cette année scolaire.");
    }

    const matriculesExistants = await chargerMatricules();

    let matricule: string;

    if (champs.matricule) {
      if (matriculesExistants.has(champs.matricule)) {
        return erreur("Ce matricule existe déjà.", 409);
      }
      matricule = champs.matricule;
    } else {
      matricule = prochainMatricule(creerSuite(matriculesExistants), matriculesExistants);
    }

    const inscription = await prisma.$transaction(async (tx) => {
      const eleve = await tx.eleve.create({
        data: donneesElevePourCreation(champs, matricule),
      });

      return tx.inscription.create({
        data: {
          eleveId: eleve.id,
          classeId,
          anneeScolaireId: anneeScolaire.id,
          statut: "ACTIVE",
        },
        include: {
          eleve: true,
          classe: true,
        },
      });
    });

    return NextResponse.json(
      {
        message: "Élève ajouté avec succès.",
        eleve: inscription.eleve,
        inscription,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/proviseur/eleves :", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return erreur(
        "Le matricule ou une autre donnée unique existe déjà.",
        409
      );
    }

    return erreur("Erreur serveur lors de l'enregistrement des élèves.", 500);
  }
}