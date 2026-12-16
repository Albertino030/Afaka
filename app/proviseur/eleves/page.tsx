"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Plus,
  RefreshCw,
  Users,
  X,
  Pencil,
  Trash2,
  Download,
  FileSpreadsheet,
  Filter,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileUp,
  Sparkles,
  Loader2,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Classe = { id: string; nom: string };

type Eleve = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  nomUsuel: string | null;
  sexe: string;
  dateNaissance: string | null;
  ageRevolu: number | null;
  trancheSADD: string | null;
  lieuNaissance: string | null;
  cycleScolaire: string | null;
  professionTuteur: string | null;
  quartier: string | null;
  telephoneParent: string | null;
  telephoneParent2: string | null;
  cantineTable: string | null;
  circuit: string | null;
  adresse: string | null;
  nomParent: string | null;
};

type Inscription = { id: string; eleve: Eleve; classe: Classe };

type FormulaireEleve = {
  matricule: string;
  nom: string;
  prenom: string;
  nomUsuel: string;
  sexe: string;
  dateNaissance: string;
  ageRevolu: string;
  trancheSADD: string;
  lieuNaissance: string;
  cycleScolaire: string;
  nomParent: string;
  professionTuteur: string;
  quartier: string;
  telephoneParent: string;
  telephoneParent2: string;
  cantineTable: string;
  circuit: string;
  adresse: string;
  classeId: string;
};

type EleveImport = FormulaireEleve & {
  ligne: number;
  erreurs: string[];
  classeDansFichier: boolean;
};

type ChampImport = Exclude<keyof FormulaireEleve, "classeId"> | "classe";
type ResultatImport = { ligne: number; message: string };

const formulaireVide: FormulaireEleve = {
  matricule: "",
  nom: "",
  prenom: "",
  nomUsuel: "",
  sexe: "MASCULIN",
  dateNaissance: "",
  ageRevolu: "",
  trancheSADD: "",
  lieuNaissance: "",
  cycleScolaire: "",
  nomParent: "",
  professionTuteur: "",
  quartier: "",
  telephoneParent: "",
  telephoneParent2: "",
  cantineTable: "",
  circuit: "",
  adresse: "",
  classeId: "",
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function texte(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  return String(valeur).trim();
}

function normaliserEntete(valeur: unknown): string {
  return texte(valeur)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function datePourChamp(date: string | null | undefined): string {
  return date ? String(date).slice(0, 10) : "";
}

function messageErreur(data: unknown, defaut: string): string {
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    if (typeof obj.error === "string") return obj.error;
  }
  return defaut;
}

function convertirSexe(valeur: unknown): string {
  const s = normaliserEntete(valeur);
  if (["m", "masculin", "homme", "garcon", "male"].includes(s)) return "MASCULIN";
  if (["f", "feminin", "femme", "fille", "female"].includes(s)) return "FEMININ";
  if (s === "autre") return "AUTRE";
  return "";
}

function validerDate(annee: string, mois: string, jour: string): string | null {
  const resultat = `${annee}-${mois.padStart(2, "0")}-${jour.padStart(2, "0")}`;
  const date = new Date(`${resultat}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === resultat
    ? resultat
    : null;
}

function convertirDateExcel(valeur: unknown): string | null {
  if (valeur === null || valeur === undefined || valeur === "") return null;
  if (valeur instanceof Date && !Number.isNaN(valeur.getTime())) {
    return validerDate(
      String(valeur.getUTCFullYear()),
      String(valeur.getUTCMonth() + 1),
      String(valeur.getUTCDate())
    );
  }
  if (typeof valeur === "number" && valeur > 0) {
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(valeur) * 86400000);
    if (Number.isNaN(date.getTime())) return null;
    return validerDate(
      String(date.getUTCFullYear()),
      String(date.getUTCMonth() + 1),
      String(date.getUTCDate())
    );
  }
  const brut = texte(valeur);
  if (!brut) return null;
  let match = brut.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T].*)?$/);
  if (match) return validerDate(match[1], match[2], match[3]);
  match = brut.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T].*)?$/);
  if (match) return validerDate(match[3], match[2], match[1]);
  return null;
}

function convertirEntier(valeur: unknown): string {
  const brut = texte(valeur);
  if (!brut) return "";
  const nombre = Number(brut.replace(",", "."));
  return Number.isInteger(nombre) && nombre >= 0 ? String(nombre) : "";
}

function nomClasseNormalise(nom: string): string {
  return normaliserEntete(nom);
}

/* -------------------------------------------------------------------------- */
/*  Reconnaissance des colonnes                                               */
/* -------------------------------------------------------------------------- */

const ALIAS_CHAMPS: Record<ChampImport, string[]> = {
  matricule: ["matricule", "numero matricule", "n matricule", "num matricule", "code eleve", "id eleve"],
  nomUsuel: ["nom usuel", "nom usuel village", "nom usuel / village", "village"],
  prenom: ["prenom", "prenoms", "prenom eleve", "prenoms eleve", "prenoms de l eleve", "prenom de l eleve", "first name"],
  nom: ["nom", "noms", "nom eleve", "nom de l eleve", "nom de famille", "last name", "nom et prenoms", "nom et prenom", "nom prenoms", "nom complet", "eleve"],
  sexe: ["sexe", "genre", "sex", "gender"],
  dateNaissance: ["date naissance", "date de naissance", "naissance", "date naissance eleve", "ne le", "nee le", "dob"],
  ageRevolu: ["age revolu", "age", "age eleve", "age actuel"],
  trancheSADD: ["tranche sadd", "sadd", "tranche"],
  lieuNaissance: ["lieu naissance", "lieu de naissance", "birth place"],
  cycleScolaire: ["cycle scolaire", "cycle", "cycle d etude"],
  nomParent: ["parent tuteur contrat", "parent / tuteur (contrat)", "parent tuteur", "parent", "tuteur", "nom parent", "nom du parent", "nom tuteur", "responsable", "nom responsable", "guardian"],
  professionTuteur: ["profession tuteur", "profession du tuteur", "profession parent", "profession du parent"],
  quartier: ["quartier", "fokontany", "village residence"],
  telephoneParent2: ["contact telephonique 2", "telephone parent 2", "telephone 2", "contact 2", "tel 2", "deuxieme telephone", "deuxieme contact"],
  telephoneParent: ["contact telephonique 1", "contact telephonique", "telephone parent", "telephone parent 1", "telephone", "tel", "contact parent", "contact 1", "numero telephone", "phone", "mobile"],
  cantineTable: ["cantine table de 8", "cantine / table de 8", "cantine", "table de 8", "table"],
  circuit: ["circuit", "circuit scolaire", "transport"],
  adresse: ["adresse", "adresse eleve", "domicile", "address", "residence"],
  classe: ["classe", "classe 2027", "classe 2026 2027", "classe scolaire", "nom classe", "classe eleve", "class", "section", "niveau"],
};

const CHAMPS_IMPORT = Object.keys(ALIAS_CHAMPS) as ChampImport[];

function construireMapping(entetes: string[]): Record<number, ChampImport> {
  const mapping: Record<number, ChampImport> = {};
  const pris = new Set<ChampImport>();
  const normalises = entetes.map(normaliserEntete);

  normalises.forEach((h, i) => {
    if (!h) return;
    for (const champ of CHAMPS_IMPORT) {
      if (pris.has(champ)) continue;
      if (ALIAS_CHAMPS[champ].some((a) => normaliserEntete(a) === h)) {
        mapping[i] = champ;
        pris.add(champ);
        break;
      }
    }
  });

  normalises.forEach((h, i) => {
    if (!h || mapping[i]) return;
    for (const champ of CHAMPS_IMPORT) {
      if (pris.has(champ)) continue;
      const ok = ALIAS_CHAMPS[champ].some((a) => {
        const n = normaliserEntete(a);
        return (
          (n.length >= 5 && h.startsWith(n)) ||
          (n.length >= 9 && h.includes(n))
        );
      });
      if (ok) {
        mapping[i] = champ;
        pris.add(champ);
        break;
      }
    }
  });

  return mapping;
}

function trouverClasse(valeur: string, classes: Classe[]): string {
  const n = nomClasseNormalise(valeur);
  if (!n) return "";
  const exacte = classes.find((c) => nomClasseNormalise(c.nom) === n);
  if (exacte) return exacte.id;
  const proches = classes.filter((c) => {
    const nc = nomClasseNormalise(c.nom);
    return nc.length >= 3 && (nc.includes(n) || n.includes(nc));
  });
  return proches.length === 1 ? proches[0].id : "";
}

function telephoneDepuisCellule(valeur: unknown): string {
  if (typeof valeur === "number" && Number.isInteger(valeur)) {
    const s = String(valeur);
    return s.length === 9 ? `0${s}` : s;
  }
  return texte(valeur);
}

function obtenirErreurLigne(
  nom: string,
  prenom: string,
  sexe: string,
  dateBrute: unknown,
  dateNaissance: string | null,
  classeId: string
): string[] {
  const erreurs: string[] = [];
  if (!nom) erreurs.push("Nom manquant");
  if (!prenom) erreurs.push("Prénom manquant");
  if (!sexe) erreurs.push("Sexe absent");
  if (texte(dateBrute) && !dateNaissance) erreurs.push("Date invalide");
  if (!classeId) erreurs.push("Classe non définie");
  return erreurs;
}

/* -------------------------------------------------------------------------- */
/*  Composants UI                                                             */
/* -------------------------------------------------------------------------- */

function Champ({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block text-xs font-medium text-gray-700">
      <span className="mb-1 block">
        {label} {required && <span className="text-gray-900">*</span>}
      </span>
      {children}
    </label>
  );
}

function StatImport({
  titre,
  nombre,
  variante = "neutre",
}: {
  titre: string;
  nombre: number;
  variante?: "neutre" | "jaune" | "sombre";
}) {
  const styles = {
    neutre: "border-gray-200 bg-white text-gray-900",
    jaune: "border-[#F2C800] bg-[#FFE55C] text-gray-900",
    sombre: "border-gray-900 bg-gray-900 text-white",
  }[variante];
  return (
    <div className={`rounded-lg border p-2.5 ${styles}`}>
      <p className="text-[10px] font-medium opacity-80">{titre}</p>
      <p className="mt-0.5 text-lg font-extrabold">{nombre}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Portail modal (flotte par-dessus tout)                                    */
/* -------------------------------------------------------------------------- */

function ModalFlottant({
  children,
  onFermer,
  bloque = false,
  largeur = "max-w-3xl",
}: {
  children: ReactNode;
  onFermer: () => void;
  bloque?: boolean;
  largeur?: string;
}) {
  const [monte, setMonte] = useState(false);

  useEffect(() => {
    setMonte(true);
    // Bloque le scroll du body tant que la modale est ouverte
    const ancienOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = ancienOverflow;
    };
  }, []);

  if (!monte) return null;

  return createPortal(
    <div
      className="anim-fondu fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-gray-900/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !bloque) onFermer();
      }}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        className={`anim-pop relative my-auto flex max-h-[92vh] w-full ${largeur} flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5`}
      >
        {children}
      </section>
    </div>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/*  Page principale                                                           */
/* -------------------------------------------------------------------------- */

export default function GestionElevesPage() {
  const [eleves, setEleves] = useState<Inscription[]>([]);
  const [classes, setClasses] = useState<Classe[]>([]);
  const [recherche, setRecherche] = useState("");
  const [filtreClasse, setFiltreClasse] = useState("TOUTES");

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [exportEnCours, setExportEnCours] = useState(false);
  const [importEnCours, setImportEnCours] = useState(false);
  const [analyseIA, setAnalyseIA] = useState(false);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [messageIA, setMessageIA] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [modalImportOuvert, setModalImportOuvert] = useState(false);
  const [inscriptionModifiee, setInscriptionModifiee] =
    useState<Inscription | null>(null);
  const [inscriptionASupprimer, setInscriptionASupprimer] =
    useState<Inscription | null>(null);

  const [formulaire, setFormulaire] =
    useState<FormulaireEleve>(formulaireVide);

  const [elevesImportes, setElevesImportes] = useState<EleveImport[]>([]);
  const [nomFichier, setNomFichier] = useState("");
  const [classeImportParDefaut, setClasseImportParDefaut] = useState("");
  const [resultatsImport, setResultatsImport] = useState<ResultatImport[]>([]);

  const fichierRef = useRef<HTMLInputElement>(null);

  const chargerDonnees = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const reponse = await fetch("/api/proviseur/eleves", {
        cache: "no-store",
      });
      const data: unknown = await reponse.json();
      if (!reponse.ok) {
        throw new Error(
          messageErreur(data, "Impossible de charger les élèves.")
        );
      }
      const obj = data as Record<string, unknown>;
      setEleves(Array.isArray(obj.eleves) ? (obj.eleves as Inscription[]) : []);
      setClasses(Array.isArray(obj.classes) ? (obj.classes as Classe[]) : []);
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Erreur pendant le chargement."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const elevesFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return eleves.filter(({ eleve, classe }) => {
      const valeurs = [
        eleve.matricule,
        eleve.nom,
        eleve.prenom,
        eleve.nomUsuel,
        eleve.nomParent,
        eleve.telephoneParent,
        eleve.telephoneParent2,
        eleve.quartier,
        eleve.circuit,
        classe?.nom,
      ];
      const okRecherche =
        !terme ||
        valeurs.some((v) => texte(v).toLowerCase().includes(terme));
      const okClasse =
        filtreClasse === "TOUTES" || classe?.id === filtreClasse;
      return okRecherche && okClasse;
    });
  }, [eleves, recherche, filtreClasse]);

  function ouvrirAjout() {
    setInscriptionModifiee(null);
    setFormulaire({ ...formulaireVide, classeId: classes[0]?.id ?? "" });
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function ouvrirModification(inscription: Inscription) {
    const { eleve, classe } = inscription;
    setInscriptionModifiee(inscription);
    setFormulaire({
      matricule: eleve.matricule ?? "",
      nom: eleve.nom ?? "",
      prenom: eleve.prenom ?? "",
      nomUsuel: eleve.nomUsuel ?? "",
      sexe: convertirSexe(eleve.sexe) || "MASCULIN",
      dateNaissance: datePourChamp(eleve.dateNaissance),
      ageRevolu: eleve.ageRevolu == null ? "" : String(eleve.ageRevolu),
      trancheSADD: eleve.trancheSADD ?? "",
      lieuNaissance: eleve.lieuNaissance ?? "",
      cycleScolaire: eleve.cycleScolaire ?? "",
      nomParent: eleve.nomParent ?? "",
      professionTuteur: eleve.professionTuteur ?? "",
      quartier: eleve.quartier ?? "",
      telephoneParent: eleve.telephoneParent ?? "",
      telephoneParent2: eleve.telephoneParent2 ?? "",
      cantineTable: eleve.cantineTable ?? "",
      circuit: eleve.circuit ?? "",
      adresse: eleve.adresse ?? "",
      classeId: classe?.id ?? "",
    });
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function modifierChamp(champ: keyof FormulaireEleve, valeur: string) {
    setFormulaire((ancien) => ({ ...ancien, [champ]: valeur }));
  }

  function fermerModal() {
    if (enregistrement) return;
    setModalOuvert(false);
    setInscriptionModifiee(null);
    setFormulaire(formulaireVide);
  }

  async function enregistrerEleve(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");
    if (!formulaire.nom.trim() || !formulaire.prenom.trim()) {
      setErreur("Le nom et les prénoms sont obligatoires.");
      return;
    }
    if (!formulaire.classeId) {
      setErreur("Veuillez sélectionner une classe.");
      return;
    }
    if (
      formulaire.ageRevolu &&
      (!Number.isInteger(Number(formulaire.ageRevolu)) ||
        Number(formulaire.ageRevolu) < 0)
    ) {
      setErreur("L'âge doit être un nombre entier positif.");
      return;
    }
    setEnregistrement(true);
    try {
      const corps = {
        ...formulaire,
        matricule: formulaire.matricule.trim() || undefined,
        nom: formulaire.nom.trim(),
        prenom: formulaire.prenom.trim(),
        dateNaissance: formulaire.dateNaissance || null,
        ageRevolu: formulaire.ageRevolu ? Number(formulaire.ageRevolu) : null,
        nomUsuel: formulaire.nomUsuel.trim() || null,
        trancheSADD: formulaire.trancheSADD.trim() || null,
        lieuNaissance: formulaire.lieuNaissance.trim() || null,
        cycleScolaire: formulaire.cycleScolaire.trim() || null,
        nomParent: formulaire.nomParent.trim() || null,
        professionTuteur: formulaire.professionTuteur.trim() || null,
        quartier: formulaire.quartier.trim() || null,
        telephoneParent: formulaire.telephoneParent.trim() || null,
        telephoneParent2: formulaire.telephoneParent2.trim() || null,
        cantineTable: formulaire.cantineTable.trim() || null,
        circuit: formulaire.circuit.trim() || null,
        adresse: formulaire.adresse.trim() || null,
      };
      const modification = inscriptionModifiee !== null;
      const url = modification
        ? `/api/proviseur/eleves/${inscriptionModifiee.id}`
        : "/api/proviseur/eleves";
      const reponse = await fetch(url, {
        method: modification ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      });
      const data: unknown = await reponse.json();
      if (!reponse.ok) {
        throw new Error(
          messageErreur(data, "Impossible d'enregistrer cet élève.")
        );
      }
      setModalOuvert(false);
      setInscriptionModifiee(null);
      setFormulaire(formulaireVide);
      setSucces(
        modification
          ? "Élève modifié avec succès."
          : "Élève ajouté avec succès."
      );
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Erreur pendant l'enregistrement."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function supprimerEleve() {
    if (!inscriptionASupprimer) return;
    setErreur("");
    setSucces("");
    try {
      const reponse = await fetch(
        `/api/proviseur/eleves/${inscriptionASupprimer.id}`,
        { method: "DELETE" }
      );
      const data: unknown = await reponse.json();
      if (!reponse.ok) {
        throw new Error(
          messageErreur(data, "Impossible de supprimer cette inscription.")
        );
      }
      setInscriptionASupprimer(null);
      setSucces("L'inscription a été supprimée.");
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Erreur pendant la suppression."
      );
    }
  }

  async function exporterExcel() {
    if (exportEnCours || elevesFiltres.length === 0) {
      if (elevesFiltres.length === 0) {
        setErreur("Aucun élève à exporter avec les filtres actuels.");
      }
      return;
    }
    setErreur("");
    setSucces("");
    setExportEnCours(true);
    try {
      const XLSX = await import("xlsx");
      const lignes = elevesFiltres.map(({ eleve, classe }) => ({
        Matricule: eleve.matricule ?? "",
        "Nom de l'Élève": eleve.nom ?? "",
        "Prénoms de l'Élève": eleve.prenom ?? "",
        "Nom Usuel / Village": eleve.nomUsuel ?? "",
        Sexe: eleve.sexe ?? "",
        "Date de Naissance": datePourChamp(eleve.dateNaissance),
        "Âge Révolu": eleve.ageRevolu ?? "",
        "Tranche SADD": eleve.trancheSADD ?? "",
        "Lieu de Naissance": eleve.lieuNaissance ?? "",
        Classe: classe?.nom ?? "",
        "Cycle Scolaire": eleve.cycleScolaire ?? "",
        "Parent / Tuteur (Contrat)": eleve.nomParent ?? "",
        "Profession Tuteur": eleve.professionTuteur ?? "",
        Quartier: eleve.quartier ?? "",
        "Contact Téléphonique 1": eleve.telephoneParent ?? "",
        "Contact Téléphonique 2": eleve.telephoneParent2 ?? "",
        "Cantine / Table de 8": eleve.cantineTable ?? "",
        Circuit: eleve.circuit ?? "",
      }));
      const feuille = XLSX.utils.json_to_sheet(lignes);
      const classeur = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(classeur, feuille, "Élèves");
      XLSX.writeFile(
        classeur,
        `afaka-eleves-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      setSucces(`${lignes.length} élève(s) exporté(s) avec succès.`);
    } catch (e) {
      console.error("Erreur export Excel :", e);
      setErreur(
        "Impossible de créer le fichier Excel. Vérifiez le package xlsx."
      );
    } finally {
      setExportEnCours(false);
    }
  }

  async function lireFichierExcel(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    e.target.value = "";
    if (!fichier) return;
    setErreur("");
    setSucces("");
    setMessageIA("");
    setResultatsImport([]);
    setNomFichier(fichier.name);
    const extension = fichier.name.split(".").pop()?.toLowerCase();
    if (!["xlsx", "xls", "csv"].includes(extension ?? "")) {
      setErreur("Sélectionnez un fichier .xlsx, .xls ou .csv.");
      return;
    }
    setAnalyseIA(true);
    try {
      const XLSX = await import("xlsx");
      const classeur = XLSX.read(await fichier.arrayBuffer(), {
        type: "array",
      });
      if (classeur.SheetNames.length === 0) {
        throw new Error("Le fichier ne contient aucune feuille.");
      }

      let meilleur: {
        feuille: string;
        indexEntete: number;
        score: number;
        matrice: unknown[][];
      } | null = null;
      for (const nomFeuille of classeur.SheetNames) {
        const matrice = XLSX.utils.sheet_to_json<unknown[]>(
          classeur.Sheets[nomFeuille],
          { header: 1, defval: "", raw: true, blankrows: true }
        );
        const limite = Math.min(matrice.length, 30);
        for (let i = 0; i < limite; i++) {
          const score = Object.keys(
            construireMapping((matrice[i] ?? []).map((c) => texte(c)))
          ).length;
          if (!meilleur || score > meilleur.score) {
            meilleur = {
              feuille: nomFeuille,
              indexEntete: i,
              score,
              matrice,
            };
          }
        }
      }
      if (!meilleur || meilleur.score < 2) {
        throw new Error(
          "Impossible de trouver la ligne d'en-têtes (Nom, Prénoms, Sexe…)."
        );
      }
      const { matrice, indexEntete, feuille } = meilleur;
      const entetes = (matrice[indexEntete] ?? []).map((c) => texte(c));
      const lignesBrutes = matrice
        .slice(indexEntete + 1)
        .map((cellules, k) => ({ cellules, numero: indexEntete + 2 + k }))
        .filter(({ cellules }) => cellules.some((c) => texte(c) !== ""));
      if (lignesBrutes.length === 0) {
        throw new Error("Aucune donnée trouvée sous les en-têtes.");
      }

      const mapping = construireMapping(entetes);
      const champsTrouves = new Set(Object.values(mapping));
      const champsManquants = CHAMPS_IMPORT.filter(
        (c) => !champsTrouves.has(c)
      );
      const entetesInconnus = entetes
        .map((nom, index) => ({ nom, index }))
        .filter(({ nom, index }) => nom && !mapping[index]);

      let moteur = "règles";

      if (entetesInconnus.length > 0 && champsManquants.length > 0) {
        setMessageIA("Analyse des colonnes non reconnues avec Ollama…");
        try {
          const reponseIA = await fetch(
            "/api/proviseur/eleves/analyser-excel",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(40000),
              body: JSON.stringify({
                entetes: entetesInconnus.map(({ nom, index }) => ({
                  nom,
                  exemples: lignesBrutes
                    .slice(0, 3)
                    .map(({ cellules }) => texte(cellules[index]))
                    .filter(Boolean),
                })),
                champsManquants,
              }),
            }
          );
          const resultatIA: unknown = await reponseIA.json();
          if (reponseIA.ok) {
            const obj = resultatIA as Record<string, unknown>;
            const mapIA = (obj.mapping ?? {}) as Record<string, unknown>;
            const dejaPris = new Set<ChampImport>(Object.values(mapping));
            for (const { nom, index } of entetesInconnus) {
              const champ = mapIA[nom];
              if (
                typeof champ === "string" &&
                (CHAMPS_IMPORT as string[]).includes(champ) &&
                !dejaPris.has(champ as ChampImport)
              ) {
                mapping[index] = champ as ChampImport;
                dejaPris.add(champ as ChampImport);
                moteur = texte(obj.moteur) || "ollama";
              }
            }
          }
        } catch (err) {
          console.warn("Analyse IA indisponible :", err);
        }
      }

      const indexParChamp: Partial<Record<ChampImport, number>> = {};
      Object.entries(mapping).forEach(([i, champ]) => {
        indexParChamp[champ] = Number(i);
      });

      const detectes = CHAMPS_IMPORT.filter(
        (c) => indexParChamp[c] !== undefined
      );
      setMessageIA(
        `Feuille « ${feuille} », en-têtes ligne ${indexEntete + 1} (${moteur}). ` +
          `Colonnes détectées : ${detectes.join(", ")}.`
      );

      const defaut =
        classeImportParDefaut ||
        (classes.length === 1 ? classes[0].id : "");
      if (defaut !== classeImportParDefaut) setClasseImportParDefaut(defaut);

      const apercu: EleveImport[] = lignesBrutes.map(
        ({ cellules, numero }) => {
          const brut = (champ: ChampImport): unknown => {
            const i = indexParChamp[champ];
            return i === undefined ? "" : cellules[i];
          };
          const val = (champ: ChampImport) => texte(brut(champ));
          let nom = val("nom");
          let prenom = val("prenom");
          if (!prenom && indexParChamp.prenom === undefined && nom.includes(" ")) {
            const parties = nom.split(/\s+/);
            nom = parties[0];
            prenom = parties.slice(1).join(" ");
          }
          const sexe = convertirSexe(brut("sexe"));
          const dateBrute = brut("dateNaissance");
          const dateNaissance = convertirDateExcel(dateBrute);
          const classeId = trouverClasse(val("classe"), classes);
          const classeFinale = classeId || defaut;
          return {
            matricule: val("matricule"),
            nom,
            prenom,
            nomUsuel: val("nomUsuel"),
            sexe,
            dateNaissance: dateNaissance ?? "",
            ageRevolu: convertirEntier(brut("ageRevolu")),
            trancheSADD: val("trancheSADD"),
            lieuNaissance: val("lieuNaissance"),
            cycleScolaire: val("cycleScolaire"),
            nomParent: val("nomParent"),
            professionTuteur: val("professionTuteur"),
            quartier: val("quartier"),
            telephoneParent: telephoneDepuisCellule(brut("telephoneParent")),
            telephoneParent2: telephoneDepuisCellule(brut("telephoneParent2")),
            cantineTable: val("cantineTable"),
            circuit: val("circuit"),
            adresse: val("adresse"),
            classeId: classeFinale,
            classeDansFichier: Boolean(classeId),
            ligne: numero,
            erreurs: obtenirErreurLigne(
              nom,
              prenom,
              sexe,
              dateBrute,
              dateNaissance,
              classeFinale
            ),
          };
        }
      );
      setElevesImportes(apercu);
      setModalImportOuvert(true);
    } catch (e) {
      console.error("Erreur lecture Excel :", e);
      setErreur(
        e instanceof Error ? e.message : "Impossible de lire le fichier Excel."
      );
    } finally {
      setAnalyseIA(false);
    }
  }

  function changerClasseImport(classeId: string) {
    setClasseImportParDefaut(classeId);
    setElevesImportes((anciens) =>
      anciens.map((eleve) => {
        if (eleve.classeDansFichier) return eleve;
        const erreurs = eleve.erreurs.filter((m) => !m.startsWith("Classe"));
        if (!classeId) erreurs.push("Classe non définie");
        return { ...eleve, classeId, erreurs };
      })
    );
  }

  const nombreValides = elevesImportes.filter(
    (e) => e.erreurs.length === 0
  ).length;
  const nombreInvalides = elevesImportes.length - nombreValides;

  async function importerEleves() {
    setErreur("");
    setSucces("");
    setResultatsImport([]);
    const valides = elevesImportes.filter((e) => e.erreurs.length === 0);
    if (valides.length === 0) {
      setErreur("Aucun élève valide.");
      return;
    }
    if (valides.length > 500) {
      setErreur("L'importation est limitée à 500 élèves par opération.");
      return;
    }
    setImportEnCours(true);
    try {
      const reponse = await fetch("/api/proviseur/eleves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "importer",
          classeImportParDefaut,
          eleves: valides.map((eleve) => ({
            matricule: eleve.matricule || undefined,
            nom: eleve.nom,
            prenom: eleve.prenom,
            nomUsuel: eleve.nomUsuel || null,
            sexe: eleve.sexe,
            dateNaissance: eleve.dateNaissance || null,
            ageRevolu: eleve.ageRevolu ? Number(eleve.ageRevolu) : null,
            trancheSADD: eleve.trancheSADD || null,
            lieuNaissance: eleve.lieuNaissance || null,
            classeId: eleve.classeId,
            cycleScolaire: eleve.cycleScolaire || null,
            nomParent: eleve.nomParent || null,
            professionTuteur: eleve.professionTuteur || null,
            quartier: eleve.quartier || null,
            telephoneParent: eleve.telephoneParent || null,
            telephoneParent2: eleve.telephoneParent2 || null,
            cantineTable: eleve.cantineTable || null,
            circuit: eleve.circuit || null,
            adresse: eleve.adresse || null,
            ligneExcel: eleve.ligne,
          })),
        }),
      });
      const data: unknown = await reponse.json();
      if (!reponse.ok) {
        throw new Error(messageErreur(data, "L'importation a échoué."));
      }
      const resultat = data as Record<string, unknown>;
      const importes = Number(resultat.importes ?? 0);
      const ignores = Number(resultat.ignores ?? 0);
      setSucces(
        typeof resultat.message === "string"
          ? resultat.message
          : `${importes} élève(s) importé(s), ${ignores} ignoré(s).`
      );
      setResultatsImport(
        Array.isArray(resultat.erreurs)
          ? (resultat.erreurs as ResultatImport[])
          : []
      );
      setModalImportOuvert(false);
      setElevesImportes([]);
      setNomFichier("");
      setMessageIA("");
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Erreur pendant l'importation."
      );
    } finally {
      setImportEnCours(false);
    }
  }

  function fermerImport() {
    if (importEnCours) return;
    setModalImportOuvert(false);
    setElevesImportes([]);
    setNomFichier("");
  }

  /* Échap */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || importEnCours) return;
      if (inscriptionASupprimer) setInscriptionASupprimer(null);
      else if (modalImportOuvert) fermerImport();
      else if (modalOuvert) fermerModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    inscriptionASupprimer,
    modalImportOuvert,
    modalOuvert,
    enregistrement,
    importEnCours,
  ]);

  const nombreClasses = new Set(
    eleves.map((i) => i.classe?.id).filter(Boolean)
  ).size;

  const champsSupplementaires: {
    cle: keyof FormulaireEleve;
    label: string;
    type?: string;
  }[] = [
    { cle: "matricule", label: "Matricule" },
    { cle: "nomUsuel", label: "Nom usuel / Village" },
    { cle: "ageRevolu", label: "Âge révolu", type: "number" },
    { cle: "trancheSADD", label: "Tranche SADD" },
    { cle: "cycleScolaire", label: "Cycle scolaire" },
    { cle: "professionTuteur", label: "Profession du tuteur" },
    { cle: "quartier", label: "Quartier" },
    { cle: "telephoneParent2", label: "Contact téléphonique 2", type: "tel" },
    { cle: "cantineTable", label: "Cantine / Table de 8" },
    { cle: "circuit", label: "Circuit" },
  ];

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-6xl space-y-3">
        {/* EN-TÊTE */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Gestion des élèves</h1>
            <p className="text-xs text-gray-700">
              {eleves.length} élève(s) · {nombreClasses} classe(s)
            </p>
          </div>
          <button
            type="button"
            onClick={ouvrirAjout}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gray-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-gray-800"
          >
            <Plus size={14} /> Ajouter un élève
          </button>
        </section>

        {/* ALERTES */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
          >
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertCircle size={13} />
              </span>
              {erreur}
            </span>
            <button
              type="button"
              onClick={() => setErreur("")}
              aria-label="Fermer"
              className="text-gray-500 hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {succes && (
          <div
            role="status"
            className="anim-glisse flex items-start justify-between gap-3 rounded-lg border border-[#F2C800] bg-[#FFF6BF] px-3 py-2 text-sm text-gray-800"
          >
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <CheckCircle2 size={13} />
              </span>
              {succes}
            </span>
            <button
              type="button"
              onClick={() => setSucces("")}
              aria-label="Fermer"
              className="text-gray-500 hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {messageIA && (
          <div
            role="status"
            className="anim-glisse flex items-start gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-700"
          >
            <Sparkles size={14} className="mt-0.5 shrink-0 text-[#F2C800]" />
            <span>{messageIA}</span>
          </div>
        )}

        {resultatsImport.length > 0 && (
          <section className="rounded-lg border border-gray-300 bg-white p-3">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
              <AlertCircle size={13} /> Lignes ignorées lors de l'importation
            </h2>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs text-gray-600">
              {resultatsImport.map((item, i) => (
                <li key={`${item.ligne}-${i}`}>
                  Ligne {item.ligne} : {item.message}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* KPI */}
        <section className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-gray-900 bg-gray-900 p-2.5 text-white">
            <p className="text-[10px] font-medium opacity-80">Total élèves</p>
            <p className="mt-0.5 text-lg font-extrabold">{eleves.length}</p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-2.5">
            <p className="text-[10px] font-medium text-gray-500">Classes</p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {nombreClasses}
            </p>
          </div>
          <div className="rounded-lg border border-[#F2C800] bg-[#FFE55C] p-2.5">
            <p className="text-[10px] font-medium text-gray-700">Résultats</p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {elevesFiltres.length}
            </p>
          </div>
        </section>

        {/* FILTRES */}
        <section className="rounded-lg border border-gray-200 bg-white p-2.5">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher nom, matricule, parent..."
                className="w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-gray-900"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <div className="relative">
                <Filter
                  size={13}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <select
                  value={filtreClasse}
                  onChange={(e) => setFiltreClasse(e.target.value)}
                  className="appearance-none rounded-lg border border-gray-200 bg-white py-1.5 pl-7 pr-6 text-xs"
                >
                  <option value="TOUTES">Toutes les classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => void chargerDonnees()}
                disabled={chargement}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={12}
                  className={chargement ? "animate-spin" : ""}
                />
                Actualiser
              </button>

              <button
                type="button"
                onClick={() => fichierRef.current?.click()}
                disabled={
                  chargement ||
                  importEnCours ||
                  analyseIA ||
                  classes.length === 0
                }
                title={
                  classes.length === 0
                    ? "Créez d'abord les classes"
                    : "Importer Excel ou CSV"
                }
                className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#FFE55C] disabled:opacity-50"
              >
                {analyseIA ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <Upload size={12} />
                )}
                {analyseIA ? "Analyse..." : "Importer"}
              </button>

              <input
                ref={fichierRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void lireFichierExcel(e)}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => void exporterExcel()}
                disabled={
                  chargement || elevesFiltres.length === 0 || exportEnCours
                }
                className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-gray-900 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-50"
              >
                {exportEnCours ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <Download size={12} />
                )}
                {exportEnCours ? "Export..." : "Exporter"}
              </button>
            </div>
          </div>
        </section>

        {/* TABLEAU */}
        <section className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead className="bg-gray-50">
                <tr className="border-b border-gray-200 text-[10px] uppercase tracking-wide text-gray-500">
                  <th className="px-3 py-2.5 font-semibold">Matricule</th>
                  <th className="px-3 py-2.5 font-semibold">Nom et prénoms</th>
                  <th className="px-3 py-2.5 font-semibold">Sexe</th>
                  <th className="px-3 py-2.5 font-semibold">Naissance</th>
                  <th className="px-3 py-2.5 font-semibold">Parent / Tél.</th>
                  <th className="px-3 py-2.5 font-semibold">Classe</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {chargement ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-10 text-center text-xs text-gray-500"
                    >
                      <Loader2
                        size={20}
                        className="mx-auto mb-2 animate-spin text-[#F2C800]"
                      />
                      Chargement des élèves...
                    </td>
                  </tr>
                ) : elevesFiltres.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-10 text-center text-xs text-gray-500"
                    >
                      <Users size={24} className="mx-auto mb-2 text-gray-300" />
                      Aucun élève trouvé.
                    </td>
                  </tr>
                ) : (
                  elevesFiltres.map(({ id, eleve, classe }) => (
                    <tr
                      key={id}
                      className="anim-apparition text-xs transition hover:bg-[#FFFBE0]"
                    >
                      <td className="whitespace-nowrap px-3 py-2 text-gray-700">
                        {eleve.matricule || "—"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                            {`${eleve.prenom.charAt(0)}${eleve.nom.charAt(0)}`.toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-gray-900">
                              {eleve.nom} {eleve.prenom}
                            </p>
                            <p className="truncate text-[10px] text-gray-500">
                              {eleve.nomUsuel ||
                                eleve.lieuNaissance ||
                                "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-gray-700">
                        {["M", "MASCULIN"].includes(
                          normaliserEntete(eleve.sexe).toUpperCase()
                        )
                          ? "M"
                          : ["F", "FEMININ"].includes(
                              normaliserEntete(eleve.sexe).toUpperCase()
                            )
                          ? "F"
                          : eleve.sexe || "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-gray-700">
                        {datePourChamp(eleve.dateNaissance) || "—"}
                        {eleve.ageRevolu != null && (
                          <p className="text-[10px] text-gray-500">
                            {eleve.ageRevolu} ans
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <p className="text-gray-800">
                          {eleve.nomParent || "—"}
                        </p>
                        <p className="text-[10px] text-gray-500">
                          {eleve.telephoneParent || "—"}
                        </p>
                      </td>
                      <td className="px-3 py-2">
                        <span className="rounded-md bg-[#FFE55C] px-1.5 py-0.5 text-[10px] font-bold text-gray-900">
                          {classe?.nom ?? "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            title="Modifier"
                            onClick={() =>
                              ouvrirModification({ id, eleve, classe })
                            }
                            className="rounded-md border border-gray-200 p-1.5 text-gray-600 hover:border-gray-900 hover:bg-gray-900 hover:text-white"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            title="Supprimer"
                            onClick={() =>
                              setInscriptionASupprimer({ id, eleve, classe })
                            }
                            className="rounded-md border border-gray-200 p-1.5 text-gray-600 hover:border-gray-900 hover:bg-gray-900 hover:text-white"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-1 border-t border-gray-200 bg-gray-50 px-3 py-2 text-[10px] text-gray-500 sm:flex-row sm:justify-between">
            <span>
              {elevesFiltres.length} résultat(s) sur {eleves.length}
            </span>
            <span>L'export concerne les résultats filtrés.</span>
          </div>
        </section>
      </div>

      {/* ============================ MODALE AJOUT / MODIF FLOTTANTE ============================ */}
      {modalOuvert && (
        <ModalFlottant
          onFermer={fermerModal}
          bloque={enregistrement}
          largeur="max-w-3xl"
        >
          {/* En-tête */}
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2
                id="titre-modal-eleve"
                className="text-sm font-extrabold text-gray-900"
              >
                {inscriptionModifiee
                  ? "Modifier un élève"
                  : "Ajouter un élève"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Renseignez les informations disponibles.
              </p>
            </div>
            <button
              type="button"
              onClick={fermerModal}
              disabled={enregistrement}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={enregistrerEleve}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Corps scrollable */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <Champ label="Classe" required>
                  <select
                    required
                    value={formulaire.classeId}
                    onChange={(e) => modifierChamp("classeId", e.target.value)}
                    className="champ"
                  >
                    <option value="">Sélectionner une classe</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </Champ>

                <Champ label="Matricule">
                  <input
                    value={formulaire.matricule}
                    onChange={(e) =>
                      modifierChamp("matricule", e.target.value)
                    }
                    className="champ"
                    placeholder="Auto si vide"
                  />
                </Champ>

                <Champ label="Nom" required>
                  <input
                    required
                    value={formulaire.nom}
                    onChange={(e) => modifierChamp("nom", e.target.value)}
                    className="champ"
                  />
                </Champ>

                <Champ label="Prénoms" required>
                  <input
                    required
                    value={formulaire.prenom}
                    onChange={(e) => modifierChamp("prenom", e.target.value)}
                    className="champ"
                  />
                </Champ>

                <Champ label="Sexe" required>
                  <select
                    required
                    value={formulaire.sexe}
                    onChange={(e) => modifierChamp("sexe", e.target.value)}
                    className="champ"
                  >
                    <option value="MASCULIN">Masculin</option>
                    <option value="FEMININ">Féminin</option>
                    <option value="AUTRE">Autre</option>
                  </select>
                </Champ>

                <Champ label="Date de naissance">
                  <input
                    type="date"
                    value={formulaire.dateNaissance}
                    onChange={(e) =>
                      modifierChamp("dateNaissance", e.target.value)
                    }
                    className="champ"
                  />
                </Champ>

                <Champ label="Lieu de naissance">
                  <input
                    value={formulaire.lieuNaissance}
                    onChange={(e) =>
                      modifierChamp("lieuNaissance", e.target.value)
                    }
                    className="champ"
                  />
                </Champ>

                {champsSupplementaires.slice(1, 7).map((item) => (
                  <Champ key={item.cle} label={item.label}>
                    <input
                      type={item.type ?? "text"}
                      min={item.type === "number" ? 0 : undefined}
                      value={formulaire[item.cle]}
                      onChange={(e) =>
                        modifierChamp(item.cle, e.target.value)
                      }
                      className="champ"
                    />
                  </Champ>
                ))}

                <Champ label="Parent / Tuteur">
                  <input
                    value={formulaire.nomParent}
                    onChange={(e) =>
                      modifierChamp("nomParent", e.target.value)
                    }
                    className="champ"
                  />
                </Champ>

                <Champ label="Contact téléphonique 1">
                  <input
                    type="tel"
                    value={formulaire.telephoneParent}
                    onChange={(e) =>
                      modifierChamp("telephoneParent", e.target.value)
                    }
                    className="champ"
                  />
                </Champ>

                {champsSupplementaires.slice(7).map((item) => (
                  <Champ key={item.cle} label={item.label}>
                    <input
                      type={item.type ?? "text"}
                      value={formulaire[item.cle]}
                      onChange={(e) =>
                        modifierChamp(item.cle, e.target.value)
                      }
                      className="champ"
                    />
                  </Champ>
                ))}

                <div className="sm:col-span-2 lg:col-span-3">
                  <Champ label="Adresse complète (facultatif)">
                    <textarea
                      rows={2}
                      value={formulaire.adresse}
                      onChange={(e) =>
                        modifierChamp("adresse", e.target.value)
                      }
                      className="champ"
                    />
                  </Champ>
                </div>
              </div>

              {erreur && (
                <div className="mt-3 rounded-md bg-gray-100 px-2.5 py-1.5 text-xs text-gray-800">
                  {erreur}
                </div>
              )}
            </div>

            {/* Footer sticky */}
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={fermerModal}
                disabled={enregistrement}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={enregistrement}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#F2C800] disabled:opacity-50"
              >
                {enregistrement && (
                  <RefreshCw size={12} className="animate-spin" />
                )}
                {enregistrement
                  ? "Enregistrement..."
                  : inscriptionModifiee
                  ? "Enregistrer"
                  : "Ajouter"}
              </button>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* ============================ MODALE IMPORT FLOTTANTE ============================ */}
      {modalImportOuvert && (
        <ModalFlottant
          onFermer={fermerImport}
          bloque={importEnCours}
          largeur="max-w-6xl"
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-gray-700">
                <FileSpreadsheet size={13} /> Importation Excel
              </div>
              <h2
                id="titre-import"
                className="mt-0.5 text-sm font-extrabold text-gray-900"
              >
                Vérifier les élèves avant importation
              </h2>
              <p className="text-[10px] text-gray-700">{nomFichier}</p>
            </div>
            <button
              type="button"
              onClick={fermerImport}
              disabled={importEnCours}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid shrink-0 grid-cols-1 gap-2 border-b border-gray-100 bg-gray-50 p-3 sm:grid-cols-3">
            <StatImport
              titre="Lignes détectées"
              nombre={elevesImportes.length}
              variante="neutre"
            />
            <StatImport
              titre="Lignes valides"
              nombre={nombreValides}
              variante="sombre"
            />
            <StatImport
              titre="Lignes à corriger"
              nombre={nombreInvalides}
              variante="jaune"
            />
          </div>

          <div className="shrink-0 border-b border-gray-100 p-3">
            <label
              htmlFor="classe-import"
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              Classe par défaut (lignes sans classe reconnue)
            </label>
            <select
              id="classe-import"
              value={classeImportParDefaut}
              onChange={(e) => changerClasseImport(e.target.value)}
              className="champ max-w-xs"
            >
              <option value="">Sélectionner une classe</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10px] text-gray-500">
              Les classes reconnues dans le fichier sont conservées.
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left">
              <thead className="sticky top-0 bg-gray-100">
                <tr className="text-[10px] uppercase tracking-wide text-gray-500">
                  <th className="px-2.5 py-2 font-semibold">Ligne</th>
                  <th className="px-2.5 py-2 font-semibold">Matricule</th>
                  <th className="px-2.5 py-2 font-semibold">
                    Nom et prénoms
                  </th>
                  <th className="px-2.5 py-2 font-semibold">Sexe</th>
                  <th className="px-2.5 py-2 font-semibold">Naissance</th>
                  <th className="px-2.5 py-2 font-semibold">Classe</th>
                  <th className="px-2.5 py-2 font-semibold">État</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {elevesImportes.map((eleve, index) => {
                  const classe = classes.find((c) => c.id === eleve.classeId);
                  const invalide = eleve.erreurs.length > 0;
                  return (
                    <tr
                      key={`${eleve.ligne}-${index}`}
                      className={
                        invalide ? "bg-gray-50" : "hover:bg-[#FFFBE0]"
                      }
                    >
                      <td className="px-2.5 py-1.5 text-xs text-gray-500">
                        {eleve.ligne}
                      </td>
                      <td className="px-2.5 py-1.5 text-xs text-gray-700">
                        {eleve.matricule || "Auto"}
                      </td>
                      <td className="px-2.5 py-1.5 text-xs font-semibold text-gray-900">
                        {eleve.nom} {eleve.prenom}
                      </td>
                      <td className="px-2.5 py-1.5 text-xs text-gray-700">
                        {eleve.sexe || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-xs text-gray-700">
                        {eleve.dateNaissance || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-xs text-gray-700">
                        {classe?.nom || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-[10px]">
                        {invalide ? (
                          <span className="inline-flex items-start gap-1 font-medium text-gray-700">
                            <AlertCircle
                              size={11}
                              className="mt-0.5 shrink-0 text-[#F2C800]"
                            />
                            {eleve.erreurs.join(", ")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-gray-900">
                            <CheckCircle2
                              size={11}
                              className="text-[#F2C800]"
                            />{" "}
                            Valide
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] text-gray-500">
              Seules les lignes valides seront envoyées.
            </p>
            <div className="flex flex-col-reverse gap-1.5 sm:flex-row">
              <button
                type="button"
                onClick={fermerImport}
                disabled={importEnCours}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void importerEleves()}
                disabled={
                  importEnCours ||
                  elevesImportes.length === 0 ||
                  nombreValides === 0
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#F2C800] disabled:opacity-50"
              >
                {importEnCours ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <FileUp size={12} />
                )}
                {importEnCours
                  ? "Importation..."
                  : `Importer ${nombreValides} élève(s)`}
              </button>
            </div>
          </div>
        </ModalFlottant>
      )}

      {/* ============================ CONFIRMATION SUPPRESSION FLOTTANTE ============================ */}
      {inscriptionASupprimer && (
        <ModalFlottant
          onFermer={() => setInscriptionASupprimer(null)}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2
              id="titre-confirmation"
              className="text-sm font-extrabold text-gray-900"
            >
              Supprimer l'inscription ?
            </h2>
            <button
              type="button"
              onClick={() => setInscriptionASupprimer(null)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4">
            <p className="text-xs leading-5 text-gray-600">
              Voulez-vous supprimer l'inscription de{" "}
              <strong className="text-gray-900">
                {inscriptionASupprimer.eleve.nom}{" "}
                {inscriptionASupprimer.eleve.prenom}
              </strong>{" "}
              pour cette année scolaire ?
            </p>
          </div>

          <div className="flex justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setInscriptionASupprimer(null)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => void supprimerEleve()}
              className="rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800"
            >
              Confirmer
            </button>
          </div>
        </ModalFlottant>
      )}

      <style jsx global>{`
        .champ {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 0.5rem;
          background: white;
          padding: 0.4rem 0.6rem;
          font-size: 0.75rem;
          color: #1f2937;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .champ:focus {
          border-color: #1f2937;
          box-shadow: 0 0 0 3px #ffe55c;
        }
        .anim-apparition {
          animation: apparition 0.35s ease-out both;
        }
        .anim-glisse {
          animation: glisse 0.3s ease-out both;
        }
        .anim-fondu {
          animation: fondu 0.2s ease-out both;
        }
        .anim-pop {
          animation: pop 0.25s ease-out both;
        }
        .scrollbar-hover {
          scrollbar-width: none;
        }
        .scrollbar-hover::-webkit-scrollbar {
          width: 0;
          height: 0;
        }
        .scrollbar-hover:hover {
          scrollbar-width: thin;
          scrollbar-color: #9ca3af transparent;
        }
        .scrollbar-hover:hover::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .scrollbar-hover:hover::-webkit-scrollbar-track {
          background: transparent;
        }
        .scrollbar-hover:hover::-webkit-scrollbar-thumb {
          background: #9ca3af;
          border-radius: 9999px;
        }
        @keyframes apparition {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes glisse {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes fondu {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes pop {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to { opacity: 1; transform: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .anim-apparition,
          .anim-glisse,
          .anim-fondu,
          .anim-pop {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}