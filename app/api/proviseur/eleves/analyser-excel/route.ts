import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

const DESCRIPTION_CHAMPS: Record<string, string> = {
  matricule: "numéro matricule / code de l'élève",
  nom: "nom de famille de l'élève",
  prenom: "prénoms de l'élève",
  nomUsuel: "nom usuel ou village",
  sexe: "sexe / genre (M, F, Masculin, Féminin)",
  dateNaissance: "date de naissance",
  ageRevolu: "âge révolu en années",
  trancheSADD: "tranche SADD",
  lieuNaissance: "lieu de naissance",
  cycleScolaire: "cycle scolaire",
  nomParent: "nom du parent ou tuteur",
  professionTuteur: "profession du parent ou tuteur",
  quartier: "quartier / fokontany",
  telephoneParent: "premier numéro de téléphone du parent",
  telephoneParent2: "second numéro de téléphone du parent",
  cantineTable: "cantine / table de 8",
  circuit: "circuit scolaire / transport",
  adresse: "adresse du domicile",
  classe: "classe de l'élève",
};

type EnteteEntree = { nom: string; exemples: string[] };

async function sessionValide(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return false;

  try {
    return Boolean(await verifierSession(token));
  } catch {
    return false;
  }
}

function nettoyerEntetes(valeur: unknown): EnteteEntree[] {
  if (!Array.isArray(valeur)) return [];

  return valeur
    .filter(
      (e): e is Record<string, unknown> =>
        e !== null && typeof e === "object" && !Array.isArray(e),
    )
    .map((e) => ({
      nom: String(e.nom ?? "").trim().slice(0, 100),
      exemples: Array.isArray(e.exemples)
        ? e.exemples
            .slice(0, 3)
            .map((x: unknown) => String(x ?? "").trim().slice(0, 40))
        : [],
    }))
    .filter((e) => e.nom)
    .slice(0, 80);
}

async function mapperAvecOllama(
  entetes: EnteteEntree[],
  champs: string[],
): Promise<Record<string, string>> {
  const url = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434/api/chat";
  const modele = process.env.OLLAMA_MODEL ?? "qwen2.5:7b";

  const listeChamps = champs
    .map((c) => `- ${c} : ${DESCRIPTION_CHAMPS[c]}`)
    .join("\n");

  const prompt = `
Voici des colonnes d'un fichier Excel d'élèves, avec quelques exemples de valeurs.
Associe chaque colonne au champ le plus adapté parmi la liste ci-dessous.
Si aucune correspondance n'est sûre, mets une chaîne vide.
Un champ ne peut être utilisé que pour une seule colonne.

Champs possibles :
${listeChamps}

Colonnes :
${JSON.stringify(entetes)}

Réponds uniquement avec ce JSON :
{ "mapping": { "<nom exact de la colonne>": "<champ ou chaîne vide>" } }
`;

  const reponse = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model: modele,
      stream: false,
      format: "json",
      messages: [
        {
          role: "system",
          content:
            "Tu associes des en-têtes de colonnes à des champs. Réponds uniquement en JSON valide.",
        },
        { role: "user", content: prompt },
      ],
      options: { temperature: 0 },
    }),
  });

  if (!reponse.ok) {
    throw new Error(`Ollama a répondu avec le statut ${reponse.status}.`);
  }

  const resultat = await reponse.json();
  const contenu = resultat?.message?.content;

  if (typeof contenu !== "string") {
    throw new Error("Réponse Ollama vide.");
  }

  const json = JSON.parse(contenu);
  const brut = json?.mapping;

  if (!brut || typeof brut !== "object" || Array.isArray(brut)) {
    throw new Error("Format JSON invalide.");
  }

  // Validation stricte : colonne existante, champ autorisé, pas de doublon
  const nomsValides = new Set(entetes.map((e) => e.nom));
  const utilises = new Set<string>();
  const mapping: Record<string, string> = {};

  for (const [colonne, champ] of Object.entries(brut)) {
    if (
      nomsValides.has(colonne) &&
      typeof champ === "string" &&
      champs.includes(champ) &&
      !utilises.has(champ)
    ) {
      mapping[colonne] = champ;
      utilises.add(champ);
    }
  }

  return mapping;
}

export async function POST(request: Request) {
  try {
    if (!(await sessionValide())) {
      return NextResponse.json(
        { message: "Session expirée. Veuillez vous reconnecter." },
        { status: 401 },
      );
    }

    let body: { entetes?: unknown; champsManquants?: unknown };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Le contenu envoyé n'est pas un JSON valide." },
        { status: 400 },
      );
    }

    const entetes = nettoyerEntetes(body.entetes);

    const champs = Array.isArray(body.champsManquants)
      ? body.champsManquants.filter(
          (c: unknown): c is string =>
            typeof c === "string" && c in DESCRIPTION_CHAMPS,
        )
      : [];

    if (entetes.length === 0 || champs.length === 0) {
      return NextResponse.json({
        message: "Rien à analyser.",
        mapping: {},
        moteur: "regles",
      });
    }

    try {
      const mapping = await mapperAvecOllama(entetes, champs);

      return NextResponse.json({
        message: "Analyse des colonnes terminée.",
        moteur: `ollama-${process.env.OLLAMA_MODEL ?? "qwen2.5:7b"}`,
        mapping,
      });
    } catch (erreurIA) {
      console.warn("Ollama indisponible :", erreurIA);

      return NextResponse.json({
        message: "IA indisponible, règles classiques utilisées.",
        moteur: "regles",
        mapping: {},
      });
    }
  } catch (error) {
    console.error("ANALYSE EXCEL :", error);

    return NextResponse.json(
      { message: "Erreur pendant l'analyse du fichier Excel." },
      { status: 500 },
    );
  }
}