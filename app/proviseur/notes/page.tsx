"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  GraduationCap,
  Filter,
  Award,
  Users,
  FileText,
  Gavel,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Classe = {
  id: string;
  nom: string;
  niveau: string;
};

type Examen = {
  id: string;
  nom: string;
  ordre: number;
  coefficient: number | string;
};

type Inscription = {
  id: string;
  eleve: { matricule: string; nom: string; prenom: string };
};

type Enseignement = {
  id: string;
  matiereId: string;
  matiere: { id: string; nom: string };
};

type Note = {
  id: string;
  inscriptionId: string;
  valeur: number | string;
  remarque: string | null;
};

type Absence = {
  id: string;
  inscriptionId: string;
  motif: string;
  decision: string;
  commentaireDecision: string | null;
};

type Evaluation = {
  id: string;
  examenId: string;
  enseignementId: string;
  coefficientMatiere: number | string;
  noteMaximale: number | string;
  notes: Note[];
  absences: Absence[];
};

type Donnees = {
  anneeScolaire: { id: string; libelle: string } | null;
  classe?: Classe;
  classes: Classe[];
  examens: Examen[];
  inscriptions: Inscription[];
  enseignements: Enseignement[];
  evaluations: Evaluation[];
};

type AbsenceListe = {
  id: string;
  motif: string;
  decision: string;
  commentaireDecision: string | null;
  createdAt: string;
  inscription: { eleve: { matricule: string; nom: string; prenom: string } };
  evaluation: {
    examen: { nom: string };
    enseignement: { classe: { nom: string }; matiere: { nom: string } };
  };
};

type MatiereResultat = {
  matiereId: string;
  nom: string;
  valeur: number | null;
  statut: string;
};

type ResultatEleve = {
  inscriptionId: string;
  nom: string;
  prenom: string;
  matricule: string;
  matieres: MatiereResultat[];
  moyenne: number | null;
  provisoire: boolean;
  nonClasse: boolean;
  rang: number | null;
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function nombre(value: number | string | null | undefined) {
  const resultat = Number(value);
  return Number.isFinite(resultat) ? resultat : 0;
}

function afficherNote(value: number | null) {
  if (value === null) return "—";
  return value.toFixed(2).replace(".", ",");
}

function rangTexte(rang: number | null) {
  if (rang === null) return "—";
  if (rang === 1) return "1er";
  return `${rang}e`;
}

function calculerRangs(resultats: ResultatEleve[]) {
  const classes = [...resultats]
    .filter((eleve) => eleve.moyenne !== null && !eleve.nonClasse)
    .sort((a, b) => (b.moyenne ?? 0) - (a.moyenne ?? 0));

  let rangActuel = 0;
  let moyennePrecedente: number | null = null;

  classes.forEach((eleve, index) => {
    if (moyennePrecedente === null || eleve.moyenne !== moyennePrecedente) {
      rangActuel = index + 1;
    }
    eleve.rang = rangActuel;
    moyennePrecedente = eleve.moyenne;
  });

  resultats.forEach((eleve) => {
    if (eleve.nonClasse || eleve.moyenne === null) eleve.rang = null;
  });

  return [...resultats].sort((a, b) => {
    if (a.rang === null && b.rang !== null) return 1;
    if (a.rang !== null && b.rang === null) return -1;
    if (a.rang !== null && b.rang !== null && a.rang !== b.rang) {
      return a.rang - b.rang;
    }
    const comparaisonNom = a.nom.localeCompare(b.nom, "fr");
    if (comparaisonNom !== 0) return comparaisonNom;
    return a.prenom.localeCompare(b.prenom, "fr");
  });
}

function calculerResultatsExamen(
  inscriptions: Inscription[],
  enseignements: Enseignement[],
  evaluations: Evaluation[],
  examenId: string
): ResultatEleve[] {
  const evaluationsExamen = evaluations.filter((e) => e.examenId === examenId);

  const matieres = enseignements.map((enseignement) => ({
    matiereId: enseignement.matiereId,
    nom: enseignement.matiere.nom,
    enseignementId: enseignement.id,
  }));

  const resultats = inscriptions.map((inscription) => {
    let totalPondere = 0;
    let totalCoefficients = 0;
    let provisoire = false;
    let nonClasse = false;

    const notesMatieres: MatiereResultat[] = matieres.map((matiere) => {
      const evaluation = evaluationsExamen.find(
        (item) => item.enseignementId === matiere.enseignementId
      );

      if (!evaluation) {
        provisoire = true;
        return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: null, statut: "NON_SAISIE" };
      }

      const absence = evaluation.absences.find((item) => item.inscriptionId === inscription.id);

      if (absence) {
        if (absence.decision === "JUSTIFIEE") {
          return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: null, statut: "JUSTIFIEE" };
        }
        if (absence.decision === "NON_CLASSE") {
          nonClasse = true;
          return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: null, statut: "NON_CLASSE" };
        }
        if (absence.decision === "EN_ATTENTE") {
          provisoire = true;
          return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: null, statut: "EN_ATTENTE" };
        }
        if (absence.decision === "NON_JUSTIFIEE") {
          const coefficient = nombre(evaluation.coefficientMatiere);
          totalPondere += 0 * coefficient;
          totalCoefficients += coefficient;
          return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: 0, statut: "NON_JUSTIFIEE" };
        }
      }

      const note = evaluation.notes.find((item) => item.inscriptionId === inscription.id);

      if (!note) {
        provisoire = true;
        return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: null, statut: "NON_SAISIE" };
      }

      const noteMaximale = nombre(evaluation.noteMaximale);
      const coefficient = nombre(evaluation.coefficientMatiere);
      const noteSur20 = noteMaximale > 0 ? (nombre(note.valeur) / noteMaximale) * 20 : 0;

      totalPondere += noteSur20 * coefficient;
      totalCoefficients += coefficient;

      return { matiereId: matiere.matiereId, nom: matiere.nom, valeur: noteSur20, statut: "NOTE" };
    });

    const moyenne = totalCoefficients > 0 ? totalPondere / totalCoefficients : null;

    return {
      inscriptionId: inscription.id,
      nom: inscription.eleve.nom,
      prenom: inscription.eleve.prenom,
      matricule: inscription.eleve.matricule,
      matieres: notesMatieres,
      moyenne,
      provisoire,
      nonClasse,
      rang: null,
    };
  });

  return calculerRangs(resultats);
}

function calculerResultatsAnnuels(
  inscriptions: Inscription[],
  resultatsParExamen: { examen: Examen; resultats: ResultatEleve[] }[]
): ResultatEleve[] {
  const resultats = inscriptions.map((inscription) => {
    let totalPondere = 0;
    let totalCoefficients = 0;
    let provisoire = false;
    let nonClasse = false;

    resultatsParExamen.forEach(({ examen, resultats }) => {
      const resultat = resultats.find((item) => item.inscriptionId === inscription.id);
      if (!resultat) return;
      if (resultat.nonClasse) nonClasse = true;
      if (resultat.provisoire) provisoire = true;
      if (resultat.moyenne !== null) {
        const coefficient = nombre(examen.coefficient);
        totalPondere += resultat.moyenne * coefficient;
        totalCoefficients += coefficient;
      }
    });

    return {
      inscriptionId: inscription.id,
      nom: inscription.eleve.nom,
      prenom: inscription.eleve.prenom,
      matricule: inscription.eleve.matricule,
      matieres: [],
      moyenne: totalCoefficients > 0 ? totalPondere / totalCoefficients : null,
      provisoire,
      nonClasse,
      rang: null,
    };
  });

  return calculerRangs(resultats);
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d'eau »                                                */
/* -------------------------------------------------------------------------- */

type PropsBoutonEau = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "sombre" | "jaune";
};

function BoutonEau({
  variante = "clair",
  className = "",
  children,
  onClick,
  ...reste
}: PropsBoutonEau) {
  const [clics, setClics] = useState(0);

  const styles = {
    clair: "rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800",
    sombre: "rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900",
    jaune: "rounded-lg border border-[#F2C800] bg-[#FFE55C] px-3 py-1.5 text-xs font-bold text-gray-900",
  }[variante];

  return (
    <button
      type="button"
      {...reste}
      onClick={(evenement) => {
        setClics((n) => n + 1);
        onClick?.(evenement);
      }}
      className={`btn-eau ${styles} ${className}`}
    >
      <span key={clics} aria-hidden className={`eau ${clics > 0 ? "eau-anime" : ""}`} />
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function GestionNotesPage() {
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [absences, setAbsences] = useState<AbsenceListe[]>([]);
  const [classeId, setClasseId] = useState("");
  const [examenFiltreId, setExamenFiltreId] = useState("TOUS");

  const [onglet, setOnglet] = useState<"resultats" | "absences">("resultats");
  const [filtreAbsence, setFiltreAbsence] = useState("EN_ATTENTE");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [absenceSelectionnee, setAbsenceSelectionnee] = useState<AbsenceListe | null>(null);
  const [decision, setDecision] = useState("JUSTIFIEE");
  const [commentaire, setCommentaire] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);

  const chargerDonnees = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const params = new URLSearchParams();
      if (classeId) params.set("classeId", classeId);

      const [notesResponse, absencesResponse] = await Promise.all([
        fetch(`/api/proviseur/notes?${params.toString()}`),
        fetch(`/api/proviseur/absences-examens?${params.toString()}`),
      ]);

      const notesJson = await notesResponse.json();
      const absencesJson = await absencesResponse.json();

      if (!notesResponse.ok) {
        throw new Error(notesJson.message || "Erreur de chargement des résultats.");
      }
      if (!absencesResponse.ok) {
        throw new Error(absencesJson.message || "Erreur de chargement des absences.");
      }

      setDonnees(notesJson);
      setAbsences(absencesJson.absences || []);

      if (!classeId && notesJson.classes?.length) {
        setClasseId(notesJson.classes[0].id);
      }
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Une erreur est survenue.");
    } finally {
      setChargement(false);
    }
  }, [classeId]);

  useEffect(() => {
    chargerDonnees();
  }, [chargerDonnees]);

  const resultatsParExamen = useMemo(() => {
    if (!donnees) return [];
    return donnees.examens.map((examen) => ({
      examen,
      resultats: calculerResultatsExamen(
        donnees.inscriptions,
        donnees.enseignements,
        donnees.evaluations,
        examen.id
      ),
    }));
  }, [donnees]);

  const resultatsAffiches = useMemo(() => {
    if (examenFiltreId === "TOUS") return resultatsParExamen;
    return resultatsParExamen.filter((item) => item.examen.id === examenFiltreId);
  }, [resultatsParExamen, examenFiltreId]);

  const resultatsAnnuels = useMemo(() => {
    if (!donnees) return [];
    return calculerResultatsAnnuels(donnees.inscriptions, resultatsParExamen);
  }, [donnees, resultatsParExamen]);

  async function enregistrerDecision() {
    if (!absenceSelectionnee) return;
    setEnregistrement(true);
    setErreur("");
    setMessage("");
    try {
      const response = await fetch("/api/proviseur/absences-examens", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: absenceSelectionnee.id,
          decision,
          commentaireDecision: commentaire,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.message || "Impossible d'enregistrer la décision.");
      }
      setMessage(result.message);
      setAbsenceSelectionnee(null);
      setCommentaire("");
      await chargerDonnees();
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Erreur lors de l'enregistrement.");
    } finally {
      setEnregistrement(false);
    }
  }

  const absencesFiltrees = absences.filter(
    (absence) => filtreAbsence === "TOUTES" || absence.decision === filtreAbsence
  );

  const nombreEnAttente = absences.filter((a) => a.decision === "EN_ATTENTE").length;

  const classeSelectionnee = donnees?.classes.find((c) => c.id === classeId);
  const examenSelectionne = donnees?.examens.find((e) => e.id === examenFiltreId);

  function styleDecision(decision: string) {
    switch (decision) {
      case "JUSTIFIEE":
        return "bg-[#FFE55C] text-gray-900";
      case "NON_JUSTIFIEE":
        return "bg-gray-900 text-white";
      case "NON_CLASSE":
        return "bg-gray-200 text-gray-700";
      case "EN_ATTENTE":
      default:
        return "bg-gray-100 text-gray-600";
    }
  }

  function libelleDecision(decision: string) {
    switch (decision) {
      case "JUSTIFIEE": return "Justifiée";
      case "NON_JUSTIFIEE": return "Non justifiée";
      case "NON_CLASSE": return "Non classé";
      case "EN_ATTENTE": return "En attente";
      default: return decision;
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-6xl space-y-3">

        {/* ============================ EN-TÊTE ============================ */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-extrabold">
              <ClipboardList size={18} /> Résultats et examens
            </h1>
            <p className="text-xs text-gray-700">
              {donnees?.anneeScolaire?.libelle
                ? `Année ${donnees.anneeScolaire.libelle}`
                : "Moyennes, classements et absences"}
              {classeSelectionnee && ` · ${classeSelectionnee.nom}`}
              {` · ${donnees?.inscriptions.length ?? 0} élève(s)`}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <BoutonEau variante="sombre" onClick={chargerDonnees} disabled={chargement}>
              <RefreshCw size={12} className={chargement ? "animate-spin" : ""} />
              Actualiser
            </BoutonEau>
          </div>
        </section>

        {/* ============================ ALERTES ============================ */}
        {erreur && (
          <div role="alert" className="anim-apparition flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertCircle size={13} />
              </span>
              {erreur}
            </span>
            <button type="button" onClick={() => setErreur("")} aria-label="Fermer" className="text-gray-500 hover:text-gray-900">
              <X size={16} />
            </button>
          </div>
        )}

        {message && (
          <div role="status" className="anim-apparition flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <CheckCircle2 size={13} />
              </span>
              {message}
            </span>
            <button type="button" onClick={() => setMessage("")} aria-label="Fermer" className="text-gray-500 hover:text-gray-900">
              <X size={16} />
            </button>
          </div>
        )}

        {/* ============================ FILTRES ============================ */}
        <section className="anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <div className="relative">
              <GraduationCap size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
              <select
                value={classeId}
                onChange={(e) => {
                  setClasseId(e.target.value);
                  setExamenFiltreId("TOUS");
                }}
                className="champ appearance-none pl-7 pr-6"
              >
                <option value="">Choisir une classe</option>
                {donnees?.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom} — {c.niveau}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Filter size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
              <select
                value={examenFiltreId}
                onChange={(e) => setExamenFiltreId(e.target.value)}
                className="champ appearance-none pl-7 pr-6"
              >
                <option value="TOUS">Tous les examens</option>
                {donnees?.examens.map((examen) => (
                  <option key={examen.id} value={examen.id}>
                    {examen.nom}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* ============================ ONGLETS ============================ */}
        <section className="anim-apparition flex gap-1 rounded-lg border border-gray-200 bg-white p-1">
          <button
            onClick={() => setOnglet("resultats")}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition ${
              onglet === "resultats"
                ? "bg-[#FFE55C] text-gray-900"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            <Award size={12} className="mr-1 inline" /> Résultats et classements
          </button>
          <button
            onClick={() => setOnglet("absences")}
            className={`flex-1 rounded-md px-3 py-1.5 text-xs font-bold transition ${
              onglet === "absences"
                ? "bg-[#FFE55C] text-gray-900"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            <Gavel size={12} className="mr-1 inline" /> Absences ({nombreEnAttente})
          </button>
        </section>

        {/* ============================ CONTENU ============================ */}
        {chargement ? (
          <div className="flex min-h-64 items-center justify-center rounded-lg border border-gray-200 bg-white">
            <div className="text-center">
              <Loader2 size={26} className="mx-auto mb-2 animate-spin text-[#F2C800]" />
              <p className="text-xs text-gray-500">Chargement des résultats...</p>
            </div>
          </div>
        ) : !classeId ? (
          <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
            <Users size={28} className="mx-auto mb-2 text-gray-300" />
            <p className="text-xs text-gray-500">Sélectionnez une classe pour consulter ses résultats.</p>
          </div>
        ) : onglet === "resultats" ? (
          <div className="space-y-3">
            {resultatsAffiches.map(({ examen, resultats }) => {
              const premier = resultats.find((r) => r.rang === 1);
              const moyenneMaximale = resultats.reduce<number | null>((max, r) => {
                if (r.moyenne === null || r.nonClasse) return max;
                return max === null ? r.moyenne : Math.max(max, r.moyenne);
              }, null);

              return (
                <section key={examen.id} className="anim-apparition overflow-hidden rounded-lg border border-gray-200 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2">
                    <div>
                      <h2 className="text-sm font-bold text-gray-900">{examen.nom}</h2>
                      <p className="text-[10px] text-gray-500">Coefficient : {examen.coefficient}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <div className="rounded-md border border-[#F2C800] bg-[#FFE55C] px-2 py-1">
                        <p className="text-[9px] font-medium text-gray-700">Premier</p>
                        <p className="text-[11px] font-bold text-gray-900">
                          {premier ? `${premier.prenom} ${premier.nom}` : "—"}
                        </p>
                      </div>
                      <div className="rounded-md border border-gray-900 bg-gray-900 px-2 py-1 text-white">
                        <p className="text-[9px] font-medium opacity-80">Moy. max</p>
                        <p className="text-[11px] font-bold">{afficherNote(moyenneMaximale)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-max border-collapse text-left">
                      <thead>
                        <tr className="border-b border-gray-200 bg-white text-[10px] uppercase tracking-wide text-gray-500">
                          <th className="sticky left-0 z-10 bg-white px-2 py-2 font-semibold">N°</th>
                          <th className="sticky left-8 z-10 min-w-48 bg-white px-2 py-2 font-semibold">Élève</th>
                          {donnees?.enseignements.map((enseignement) => (
                            <th key={enseignement.id} className="min-w-20 px-2 py-2 text-center font-semibold">
                              {enseignement.matiere.nom}
                            </th>
                          ))}
                          <th className="min-w-20 bg-[#FFE55C] px-2 py-2 text-center font-semibold text-gray-900">Moy.</th>
                          <th className="min-w-16 bg-[#FFE55C] px-2 py-2 text-center font-semibold text-gray-900">Rang</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {resultats.map((resultat, index) => (
                          <tr
                            key={resultat.inscriptionId}
                            className={`text-xs transition hover:bg-gray-50 ${
                              resultat.rang === 1 ? "bg-[#FFF6BF]" : ""
                            }`}
                          >
                            <td className="sticky left-0 bg-inherit px-2 py-1.5 text-gray-500">{index + 1}</td>
                            <td className="sticky left-8 bg-inherit px-2 py-1.5">
                              <p className="font-semibold text-gray-900">{resultat.nom} {resultat.prenom}</p>
                              <p className="text-[9px] text-gray-500">{resultat.matricule}</p>
                            </td>
                            {resultat.matieres.map((matiere) => (
                              <td key={matiere.matiereId} className="px-2 py-1.5 text-center text-gray-700">
                                {matiere.statut === "JUSTIFIEE" ? (
                                  <span title="Absence justifiée" className="font-bold text-gray-900">J</span>
                                ) : matiere.statut === "NON_JUSTIFIEE" ? (
                                  <span className="font-bold text-gray-900">0</span>
                                ) : matiere.statut === "NON_CLASSE" ? (
                                  <span title="Non classé" className="font-bold text-gray-900">NC</span>
                                ) : matiere.statut === "EN_ATTENTE" ? (
                                  <span title="Décision en attente" className="text-gray-500">Att.</span>
                                ) : (
                                  afficherNote(matiere.valeur)
                                )}
                              </td>
                            ))}
                            <td className="bg-[#FFF6BF] px-2 py-1.5 text-center font-bold text-gray-900">
                              {afficherNote(resultat.moyenne)}
                              {resultat.provisoire && <span className="ml-0.5 text-[10px]">*</span>}
                            </td>
                            <td className="bg-[#FFF6BF] px-2 py-1.5 text-center font-bold text-gray-900">
                              {resultat.nonClasse ? "NC" : rangTexte(resultat.rang)}
                            </td>
                          </tr>
                        ))}
                        {resultats.length === 0 && (
                          <tr>
                            <td colSpan={(donnees?.enseignements.length ?? 0) + 4} className="p-8 text-center text-xs text-gray-500">
                              Aucun élève actif dans cette classe.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="border-t border-gray-200 bg-gray-50 px-3 py-1.5 text-[10px] text-gray-500">
                    J : justifiée · 0 : non justifiée · NC : non classé · Att. : en attente · * provisoire
                  </div>
                </section>
              );
            })}

            {resultatsAffiches.length === 0 && (
              <div className="rounded-lg border border-gray-200 bg-white p-8 text-center text-xs text-gray-500">
                Aucun examen disponible pour cette sélection.
              </div>
            )}

            {/* CLASSEMENT ANNUEL */}
            <section className="anim-apparition overflow-hidden rounded-lg border border-gray-900 bg-white">
              <div className="border-b border-gray-200 bg-gray-900 px-3 py-2 text-white">
                <h2 className="flex items-center gap-1.5 text-sm font-bold">
                  <Award size={14} /> Classement annuel — {classeSelectionnee?.nom}
                </h2>
                <p className="text-[10px] opacity-80">
                  Moyenne pondérée de tous les examens. Indépendant du filtre d'examen.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-max border-collapse text-left">
                  <thead>
                    <tr className="border-b border-gray-200 bg-white text-[10px] uppercase tracking-wide text-gray-500">
                      <th className="px-2 py-2 font-semibold">N°</th>
                      <th className="min-w-48 px-2 py-2 font-semibold">Élève</th>
                      {donnees?.examens.map((examen) => (
                        <th key={examen.id} className="min-w-20 px-2 py-2 text-center font-semibold">
                          {examen.nom}
                        </th>
                      ))}
                      <th className="bg-[#FFE55C] px-2 py-2 text-center font-semibold text-gray-900">Moy. annuelle</th>
                      <th className="bg-[#FFE55C] px-2 py-2 text-center font-semibold text-gray-900">Rang</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {resultatsAnnuels.map((resultat, index) => (
                      <tr
                        key={resultat.inscriptionId}
                        className={`text-xs transition hover:bg-gray-50 ${
                          resultat.rang === 1 ? "bg-[#FFF6BF]" : ""
                        }`}
                      >
                        <td className="px-2 py-1.5 text-gray-500">{index + 1}</td>
                        <td className="px-2 py-1.5">
                          <p className="font-semibold text-gray-900">{resultat.nom} {resultat.prenom}</p>
                          <p className="text-[9px] text-gray-500">{resultat.matricule}</p>
                        </td>
                        {resultatsParExamen.map(({ examen, resultats }) => {
                          const r = resultats.find((i) => i.inscriptionId === resultat.inscriptionId);
                          return (
                            <td key={`${resultat.inscriptionId}-${examen.id}`} className="px-2 py-1.5 text-center text-gray-700">
                              {afficherNote(r?.moyenne ?? null)}
                            </td>
                          );
                        })}
                        <td className="bg-[#FFF6BF] px-2 py-1.5 text-center font-bold text-gray-900">
                          {afficherNote(resultat.moyenne)}
                          {resultat.provisoire && <span className="ml-0.5 text-[10px]">*</span>}
                        </td>
                        <td className="bg-[#FFF6BF] px-2 py-1.5 text-center font-bold text-gray-900">
                          {resultat.nonClasse ? "NC" : rangTexte(resultat.rang)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-gray-200 bg-gray-50 px-3 py-1.5 text-[10px] text-gray-500">
                * Moyenne annuelle provisoire : au moins une absence ou un résultat en attente.
              </div>
            </section>
          </div>
        ) : (
          /* ============================ ABSENCES ============================ */
          <section className="anim-apparition space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2">
              <h2 className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                <Gavel size={13} /> Absences signalées ({absencesFiltrees.length})
              </h2>
              <div className="relative">
                <Filter size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                <select
                  value={filtreAbsence}
                  onChange={(e) => setFiltreAbsence(e.target.value)}
                  className="champ appearance-none pl-7 pr-6"
                >
                  <option value="TOUTES">Toutes les décisions</option>
                  <option value="EN_ATTENTE">En attente</option>
                  <option value="JUSTIFIEE">Justifiées</option>
                  <option value="NON_JUSTIFIEE">Non justifiées</option>
                  <option value="NON_CLASSE">Non classées</option>
                </select>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-gray-200 bg-white text-[10px] uppercase tracking-wide text-gray-500">
                      <th className="px-3 py-2 font-semibold">Élève</th>
                      <th className="px-3 py-2 font-semibold">Examen</th>
                      <th className="px-3 py-2 font-semibold">Matière</th>
                      <th className="px-3 py-2 font-semibold">Motif</th>
                      <th className="px-3 py-2 font-semibold">Décision</th>
                      <th className="px-3 py-2 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {absencesFiltrees.map((absence) => (
                      <tr key={absence.id} className="text-xs transition hover:bg-gray-50">
                        <td className="px-3 py-2">
                          <p className="font-semibold text-gray-900">
                            {absence.inscription.eleve.nom} {absence.inscription.eleve.prenom}
                          </p>
                          <p className="text-[9px] text-gray-500">{absence.inscription.eleve.matricule}</p>
                        </td>
                        <td className="px-3 py-2 text-gray-700">{absence.evaluation.examen.nom}</td>
                        <td className="px-3 py-2 text-gray-700">{absence.evaluation.enseignement.matiere.nom}</td>
                        <td className="max-w-xs whitespace-pre-wrap px-3 py-2 text-gray-600">{absence.motif}</td>
                        <td className="px-3 py-2">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${styleDecision(absence.decision)}`}>
                            {libelleDecision(absence.decision)}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {absence.decision === "EN_ATTENTE" ? (
                            <BoutonEau
                              variante="jaune"
                              onClick={() => {
                                setAbsenceSelectionnee(absence);
                                setDecision("JUSTIFIEE");
                                setCommentaire("");
                              }}
                            >
                              Traiter
                            </BoutonEau>
                          ) : (
                            <span className="text-[10px] text-gray-400">Déjà traitée</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {absencesFiltrees.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-xs text-gray-500">
                          Aucune absence pour ce filtre.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        <p className="pb-2 text-center text-[10px] text-gray-400">
          AFAKA · Résultats et examens
        </p>
      </div>

      {/* ============================ MODALE DÉCISION ============================ */}
      {absenceSelectionnee && (
        <div
          className="modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-3"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setAbsenceSelectionnee(null); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-modal-decision"
            className="modal-contenu max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gray-200 bg-[#FFE55C] px-4 py-2.5">
              <h2 id="titre-modal-decision" className="flex items-center gap-1.5 text-sm font-extrabold text-gray-900">
                <Gavel size={14} /> Décision sur l'absence
              </h2>
              <button
                type="button"
                onClick={() => setAbsenceSelectionnee(null)}
                disabled={enregistrement}
                aria-label="Fermer"
                className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="space-y-1 rounded-lg bg-gray-50 p-2.5 text-xs text-gray-700">
                <p>
                  <span className="font-semibold text-gray-900">Élève :</span>{" "}
                  {absenceSelectionnee.inscription.eleve.nom} {absenceSelectionnee.inscription.eleve.prenom}
                </p>
                <p>
                  <span className="font-semibold text-gray-900">Examen :</span>{" "}
                  {absenceSelectionnee.evaluation.examen.nom}
                </p>
                <p>
                  <span className="font-semibold text-gray-900">Matière :</span>{" "}
                  {absenceSelectionnee.evaluation.enseignement.matiere.nom}
                </p>
                <p>
                  <span className="font-semibold text-gray-900">Motif :</span>{" "}
                  {absenceSelectionnee.motif}
                </p>
              </div>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Décision du Proviseur</span>
                <select
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                  className="champ"
                >
                  <option value="JUSTIFIEE">Absence justifiée</option>
                  <option value="NON_JUSTIFIEE">Absence non justifiée</option>
                  <option value="NON_CLASSE">Non classée</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Commentaire de décision</span>
                <textarea
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  rows={4}
                  placeholder="Ajouter un commentaire..."
                  className="champ resize-y"
                />
              </label>

              <div className="flex justify-end gap-1.5 border-t border-gray-200 pt-3">
                <BoutonEau
                  variante="clair"
                  onClick={() => setAbsenceSelectionnee(null)}
                  disabled={enregistrement}
                >
                  Annuler
                </BoutonEau>
                <BoutonEau
                  variante="jaune"
                  onClick={enregistrerDecision}
                  disabled={enregistrement}
                >
                  {enregistrement ? (
                    <>
                      <Loader2 size={12} className="animate-spin" /> Enregistrement...
                    </>
                  ) : (
                    "Enregistrer la décision"
                  )}
                </BoutonEau>
              </div>
            </div>
          </section>
        </div>
      )}

      <style jsx>{`
        .champ {
          width: 100%;
          border: 1px solid #e5e7eb;
          border-radius: 0.5rem;
          background: white;
          padding: 0.4rem 0.6rem;
          font-size: 0.75rem;
          color: #1f2937;
          outline: none;
          transition: border-color 0.15s;
        }
        .champ:focus {
          border-color: #1f2937;
        }
      `}</style>
    </main>
  );
}