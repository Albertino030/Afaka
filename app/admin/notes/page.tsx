"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ElementType,
  type ReactNode,
} from "react";

import {
  BookOpen,
  CalendarDays,
  RefreshCw,
  Search,
  GraduationCap,
  ClipboardList,
  FileText,
  Users,
  Award,
  Eye,
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  UserX,
  BookMarked,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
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
  coefficient: string | number;
  dateDebut: string | null;
  dateFin: string | null;
};

type Note = {
  id: string;
  valeur: string | number;
  remarque: string | null;
  inscription: {
    id: string;
    eleve: {
      matricule: string;
      nom: string;
      prenom: string;
    };
    classe: {
      nom: string;
    };
  };
};

type Absence = {
  id: string;
  motif: string;
  decision: string;
  commentaireDecision: string | null;
  inscription: {
    eleve: {
      matricule: string;
      nom: string;
      prenom: string;
    };
  };
  signalePar?: {
    nom: string;
    prenom: string;
  };
  decidePar?: {
    nom: string;
    prenom: string;
  } | null;
};

type Evaluation = {
  id: string;
  type: string;
  coefficientMatiere: string | number;
  noteMaximale: string | number;
  dateEvaluation: string | null;

  examen: Examen;

  enseignement: {
    id: string;
    classe: Classe;
    matiere: {
      id: string;
      nom: string;
      code: string | null;
    };
    professeur: {
      user: {
        nom: string;
        prenom: string;
      };
    };
  };

  notes: Note[];
  absences: Absence[];
};

type Donnees = {
  anneeScolaire: {
    id: string;
    libelle: string;
  } | null;

  classes: Classe[];
  examens: Examen[];
  evaluations: Evaluation[];

  statistiques: {
    totalExamens: number;
    totalEvaluations: number;
    totalNotes: number;
    totalAbsences: number;
    moyenneGenerale: number | null;
  };
};

/* -------------------------------------------------------------------------- */
/* UTILITAIRES                                                                */
/* -------------------------------------------------------------------------- */

function dateFormat(date: string | null) {
  if (!date) return "Non définie";

  const valeur = new Date(date);

  if (Number.isNaN(valeur.getTime())) {
    return "Non définie";
  }

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function valeurFormat(valeur: string | number) {
  return Number(valeur).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function decisionLabel(decision: string) {
  const labels: Record<string, string> = {
    EN_ATTENTE: "En attente",
    JUSTIFIEE: "Justifiée",
    NON_JUSTIFIEE: "Non justifiée",
    ACCEPTEE: "Acceptée",
    REFUSEE: "Refusée",
  };

  return labels[decision] ?? decision;
}

function typeEvaluationLabel(type: string) {
  const labels: Record<string, string> = {
    DEVOIR: "Devoir",
    INTERROGATION: "Interrogation",
    COMPOSITION: "Composition",
    EXAMEN: "Examen",
    ORAL: "Oral",
    PRATIQUE: "Pratique",
  };

  return labels[type] ?? type;
}

/* -------------------------------------------------------------------------- */
/* BOUTON                                                                     */
/* -------------------------------------------------------------------------- */

function BoutonEau({
  children,
  variante = "clair",
  className = "",
  ...props
}: {
  children: ReactNode;
  variante?: "clair" | "principal";
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    clair:
      "border border-gray-200 bg-white text-gray-800 hover:border-[#E2BD00] hover:bg-[#FFFBE5]",
    principal:
      "border border-[#17243A] bg-[#17243A] text-white hover:bg-[#263A59]",
  };

  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${styles[variante]} ${className}`}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* MODALE                                                                     */
/* -------------------------------------------------------------------------- */

function Modal({
  titre,
  sousTitre,
  onFermer,
  largeur = "max-w-4xl",
  pied,
  children,
}: {
  titre: string;
  sousTitre?: string;
  onFermer: () => void;
  largeur?: string;
  pied?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    function surTouche(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onFermer();
      }
    }

    window.addEventListener("keydown", surTouche);

    return () => {
      window.removeEventListener("keydown", surTouche);
    };
  }, [onFermer]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#101827]/60 p-3 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onFermer();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        className={`my-auto w-full ${largeur} overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4B8] text-[#17243A]">
              <BookOpen size={19} />
            </span>

            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[#17243A]">
                {titre}
              </h2>

              {sousTitre && (
                <p className="mt-1 text-xs text-gray-500">
                  {sousTitre}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-[#17243A]"
          >
            <X size={18} />
          </button>
        </header>

        <div className="max-h-[75vh] overflow-y-auto p-4 md:p-5">
          {children}
        </div>

        {pied && (
          <footer className="flex justify-end gap-2 border-t border-gray-100 px-5 py-3">
            {pied}
          </footer>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* PAGE PRINCIPALE                                                            */
/* -------------------------------------------------------------------------- */

export default function AdminNotesPage() {
  const [donnees, setDonnees] = useState<Donnees | null>(null);

  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [rechargement, setRechargement] = useState(0);

  const [classeId, setClasseId] = useState("");
  const [examenId, setExamenId] = useState("");
  const [recherche, setRecherche] = useState("");

  const [evaluationSelectionnee, setEvaluationSelectionnee] =
    useState<Evaluation | null>(null);

  const [chargementDetail, setChargementDetail] = useState(false);

  /* ---------------------------------------------------------------------- */
  /* CHARGEMENT DES DONNÉES                                                 */
  /* ---------------------------------------------------------------------- */

  const chargerDonnees = useCallback(async (signal?: AbortSignal) => {
    try {
      setChargement(true);
      setErreur("");

      const params = new URLSearchParams();

      if (classeId) {
        params.set("classeId", classeId);
      }

      if (examenId) {
        params.set("examenId", examenId);
      }

      const response = await fetch(
        `/api/admin/notes?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          signal,
        }
      );

      const resultat = await response.json();

      if (!response.ok) {
        throw new Error(
          resultat.message || "Impossible de charger les résultats."
        );
      }

      setDonnees(resultat);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les résultats."
      );
    } finally {
      if (!signal?.aborted) {
        setChargement(false);
      }
    }
  }, [classeId, examenId]);

  useEffect(() => {
    const controleur = new AbortController();

    chargerDonnees(controleur.signal);

    return () => {
      controleur.abort();
    };
  }, [chargerDonnees, rechargement]);

  /* ---------------------------------------------------------------------- */
  /* RECHERCHE LOCALE                                                       */
  /* ---------------------------------------------------------------------- */

  const evaluationsFiltrees = useMemo(() => {
    if (!donnees) return [];

    const terme = recherche.trim().toLowerCase();

    if (!terme) {
      return donnees.evaluations;
    }

    return donnees.evaluations.filter((evaluation) => {
      const texte = [
        evaluation.examen.nom,
        evaluation.enseignement.classe.nom,
        evaluation.enseignement.classe.niveau,
        evaluation.enseignement.matiere.nom,
        evaluation.enseignement.professeur.user.nom,
        evaluation.enseignement.professeur.user.prenom,
        evaluation.type,

        ...evaluation.notes.map(
          (note) =>
            `${note.inscription.eleve.nom} ${note.inscription.eleve.prenom} ${note.inscription.eleve.matricule}`
        ),
      ]
        .join(" ")
        .toLowerCase();

      return texte.includes(terme);
    });
  }, [donnees, recherche]);

  /* ---------------------------------------------------------------------- */
  /* CONSULTER UNE ÉVALUATION                                               */
  /* ---------------------------------------------------------------------- */

  async function consulterEvaluation(id: string) {
    try {
      setChargementDetail(true);
      setErreur("");

      const response = await fetch(`/api/admin/notes/${id}`, {
        method: "GET",
        cache: "no-store",
      });

      const resultat = await response.json();

      if (!response.ok) {
        throw new Error(
          resultat.message || "Impossible de consulter cette évaluation."
        );
      }

      setEvaluationSelectionnee(resultat.evaluation);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Erreur lors de la consultation."
      );
    } finally {
      setChargementDetail(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* RÉINITIALISER LES FILTRES                                              */
  /* ---------------------------------------------------------------------- */

  function reinitialiserFiltres() {
    setClasseId("");
    setExamenId("");
    setRecherche("");
  }

  const champ =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 outline-none transition-all placeholder:text-gray-400 focus:border-[#D8B500] focus:ring-2 focus:ring-[#FFE55C]/30";

  /* ---------------------------------------------------------------------- */
  /* AFFICHAGE                                                              */
  /* ---------------------------------------------------------------------- */

  return (
    <main className="mx-auto max-w-7xl space-y-3 text-xs">

      {/* ================================================================ */}
      {/* EN-TÊTE                                                           */}
      {/* ================================================================ */}

      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-[#17243A] shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm">
            <GraduationCap size={21} />
          </span>

          <div>
            <h1 className="text-base font-extrabold">
              Notes et examens
            </h1>

            <p className="mt-0.5 text-xs text-gray-700">
              Suivi des évaluations et des résultats scolaires.
            </p>

            {donnees?.anneeScolaire && (
              <p className="mt-1 text-[11px] font-bold text-[#17243A]">
                Année scolaire : {donnees.anneeScolaire.libelle}
              </p>
            )}
          </div>
        </div>

        <BoutonEau
          onClick={() => setRechargement((n) => n + 1)}
          disabled={chargement}
        >
          <RefreshCw
            size={14}
            className={chargement ? "animate-spin" : ""}
          />
          Actualiser
        </BoutonEau>
      </header>

      {/* ================================================================ */}
      {/* ERREUR                                                            */}
      {/* ================================================================ */}

      {erreur && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs text-gray-800"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C] text-[#17243A]">
            <AlertTriangle size={14} />
          </span>

          <div className="flex-1 pt-1">
            {erreur}
          </div>

          <button
            type="button"
            onClick={() => setErreur("")}
            aria-label="Fermer le message"
            className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ================================================================ */}
      {/* CHARGEMENT INITIAL                                                */}
      {/* ================================================================ */}

      {chargement && !donnees && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white p-12 text-xs text-gray-500">
          <RefreshCw size={17} className="animate-spin text-[#C9A500]" />
          Chargement des données scolaires...
        </div>
      )}

      {/* ================================================================ */}
      {/* AUCUNE ANNÉE SCOLAIRE                                             */}
      {/* ================================================================ */}

      {!chargement && donnees && !donnees.anneeScolaire && (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <CalendarDays
            size={32}
            className="mx-auto mb-3 text-[#B99B00]"
          />

          <h2 className="text-sm font-bold text-[#17243A]">
            Aucune année scolaire active
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Active une année scolaire pour consulter les notes et les examens.
          </p>
        </div>
      )}

      {/* ================================================================ */}
      {/* CONTENU                                                           */}
      {/* ================================================================ */}

      {donnees?.anneeScolaire && (
        <>

          {/* ------------------------------------------------------------ */}
          {/* STATISTIQUES                                                  */}
          {/* ------------------------------------------------------------ */}

          <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            <CarteStatistique
              titre="Examens"
              valeur={donnees.statistiques.totalExamens}
              icone={BookOpen}
              variante="sombre"
            />

            <CarteStatistique
              titre="Évaluations"
              valeur={donnees.statistiques.totalEvaluations}
              icone={ClipboardList}
              variante="jaune"
            />

            <CarteStatistique
              titre="Notes saisies"
              valeur={donnees.statistiques.totalNotes}
              icone={FileText}
            />

            <CarteStatistique
              titre="Absences"
              valeur={donnees.statistiques.totalAbsences}
              icone={UserX}
            />

            <CarteStatistique
              titre="Moyenne générale"
              valeur={
                donnees.statistiques.moyenneGenerale === null
                  ? "—"
                  : `${valeurFormat(
                      donnees.statistiques.moyenneGenerale
                    )}/20`
              }
              icone={Award}
              variante="sombre"
            />
          </section>

          {/* ------------------------------------------------------------ */}
          {/* FILTRES                                                      */}
          {/* ------------------------------------------------------------ */}

          <section className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF4B8] text-[#17243A]">
                  <Search size={14} />
                </span>

                <div>
                  <h2 className="text-sm font-bold text-[#17243A]">
                    Recherche et filtres
                  </h2>

                  <p className="text-[11px] text-gray-500">
                    Affine la liste des évaluations.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={reinitialiserFiltres}
                className="text-xs font-semibold text-[#17243A] underline decoration-[#E0BD00] decoration-2 underline-offset-4 hover:decoration-[#17243A]"
              >
                Réinitialiser
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">

              <Etiquette texte="Classe">
                <select
                  value={classeId}
                  onChange={(event) => setClasseId(event.target.value)}
                  className={champ}
                >
                  <option value="">Toutes les classes</option>

                  {donnees.classes.map((classe) => (
                    <option key={classe.id} value={classe.id}>
                      {classe.nom} — {classe.niveau}
                    </option>
                  ))}
                </select>
              </Etiquette>

              <Etiquette texte="Examen">
                <select
                  value={examenId}
                  onChange={(event) => setExamenId(event.target.value)}
                  className={champ}
                >
                  <option value="">Tous les examens</option>

                  {donnees.examens.map((examen) => (
                    <option key={examen.id} value={examen.id}>
                      {examen.nom}
                    </option>
                  ))}
                </select>
              </Etiquette>

              <Etiquette texte="Recherche">
                <div className="relative">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="search"
                    value={recherche}
                    onChange={(event) => setRecherche(event.target.value)}
                    placeholder="Élève, matricule, matière..."
                    className={`${champ} pl-9`}
                  />
                </div>
              </Etiquette>

            </div>
          </section>

          {/* ------------------------------------------------------------ */}
          {/* TABLEAU DES ÉVALUATIONS                                      */}
          {/* ------------------------------------------------------------ */}

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-3 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4B8] text-[#17243A]">
                  <BookMarked size={16} />
                </span>

                <div>
                  <h2 className="text-sm font-bold text-[#17243A]">
                    Liste des évaluations
                  </h2>

                  <p className="text-[11px] text-gray-500">
                    Examens, matières et résultats des élèves.
                  </p>
                </div>
              </div>

              <span className="rounded-full bg-[#FFF4B8] px-3 py-1 text-[11px] font-bold text-[#17243A]">
                {evaluationsFiltrees.length} résultat(s)
              </span>
            </div>

            {chargement ? (
              <div className="flex items-center justify-center gap-2 p-10 text-xs text-gray-500">
                <RefreshCw
                  size={16}
                  className="animate-spin text-[#C9A500]"
                />
                Chargement des évaluations...
              </div>
            ) : evaluationsFiltrees.length === 0 ? (
              <div className="p-10 text-center">
                <ClipboardList
                  size={32}
                  className="mx-auto mb-2 text-gray-300"
                />

                <p className="text-xs font-semibold text-gray-700">
                  Aucune évaluation trouvée
                </p>

                <p className="mt-1 text-[11px] text-gray-400">
                  Aucune évaluation ne correspond aux critères sélectionnés.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-xs">

                  <thead className="bg-[#F7F8FA] text-[10px] uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-3 py-3 font-bold">Examen</th>
                      <th className="px-3 py-3 font-bold">Classe</th>
                      <th className="px-3 py-3 font-bold">Matière</th>
                      <th className="px-3 py-3 font-bold">Professeur</th>
                      <th className="px-3 py-3 font-bold">Type</th>
                      <th className="px-3 py-3 font-bold">Note max.</th>
                      <th className="px-3 py-3 text-center font-bold">Notes</th>
                      <th className="px-3 py-3 text-center font-bold">Absences</th>
                      <th className="px-3 py-3 text-right font-bold">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {evaluationsFiltrees.map((evaluation) => (
                      <tr
                        key={evaluation.id}
                        className="transition-colors hover:bg-[#FFFBE8]"
                      >
                        <td className="px-3 py-3">
                          <p className="font-bold text-[#17243A]">
                            {evaluation.examen.nom}
                          </p>

                          <p className="mt-0.5 text-[10px] text-gray-400">
                            {dateFormat(evaluation.dateEvaluation)}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-semibold text-gray-800">
                            {evaluation.enseignement.classe.nom}
                          </p>

                          <p className="mt-0.5 text-[10px] text-gray-400">
                            {evaluation.enseignement.classe.niveau}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          <p className="font-semibold text-gray-800">
                            {evaluation.enseignement.matiere.nom}
                          </p>

                          {evaluation.enseignement.matiere.code && (
                            <p className="mt-0.5 text-[10px] text-gray-400">
                              {evaluation.enseignement.matiere.code}
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3 text-gray-700">
                          {evaluation.enseignement.professeur.user.prenom}{" "}
                          {evaluation.enseignement.professeur.user.nom}
                        </td>

                        <td className="px-3 py-3">
                          <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-[10px] font-semibold text-gray-700">
                            {typeEvaluationLabel(evaluation.type)}
                          </span>
                        </td>

                        <td className="px-3 py-3 font-semibold text-[#17243A]">
                          {valeurFormat(evaluation.noteMaximale)}
                        </td>

                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex min-w-7 items-center justify-center rounded-md bg-[#FFF4B8] px-2 py-1 font-bold text-[#17243A]">
                            {evaluation.notes.length}
                          </span>
                        </td>

                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-gray-200 bg-white px-2 py-1 font-bold text-gray-700">
                            {evaluation.absences.length}
                          </span>
                        </td>

                        <td className="px-3 py-3 text-right">
                          <BoutonEau
                            onClick={() => consulterEvaluation(evaluation.id)}
                            disabled={chargementDetail}
                          >
                            {chargementDetail ? (
                              <RefreshCw
                                size={13}
                                className="animate-spin"
                              />
                            ) : (
                              <Eye size={13} />
                            )}

                            Consulter
                          </BoutonEau>
                        </td>
                      </tr>
                    ))}
                  </tbody>

                </table>
              </div>
            )}
          </section>

        </>
      )}

      {/* ================================================================ */}
      {/* MODALE DE DÉTAIL                                                  */}
      {/* ================================================================ */}

      {evaluationSelectionnee && (
        <Modal
          titre="Détail de l'évaluation"
          sousTitre={`${evaluationSelectionnee.examen.nom} — ${evaluationSelectionnee.enseignement.classe.nom} — ${evaluationSelectionnee.enseignement.matiere.nom}`}
          onFermer={() => setEvaluationSelectionnee(null)}
          pied={
            <BoutonEau
              variante="principal"
              onClick={() => setEvaluationSelectionnee(null)}
            >
              Fermer
            </BoutonEau>
          }
        >

          <div className="space-y-4">

            {/* INFORMATIONS GÉNÉRALES */}

            <div className="rounded-xl border border-[#F0D75C] bg-[#FFFBE8] p-3">
              <div className="mb-2 flex items-center gap-2">
                <GraduationCap size={16} className="text-[#17243A]" />

                <h3 className="text-xs font-extrabold text-[#17243A]">
                  Informations générales
                </h3>
              </div>

              <p className="text-sm font-bold text-[#17243A]">
                {evaluationSelectionnee.enseignement.matiere.nom}
              </p>

              <p className="mt-1 text-[11px] text-gray-600">
                Professeur :{" "}
                {evaluationSelectionnee.enseignement.professeur.user.prenom}{" "}
                {evaluationSelectionnee.enseignement.professeur.user.nom}
              </p>
            </div>

            {/* STATISTIQUES DE L'ÉVALUATION */}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <InfoDetail
                titre="Type"
                valeur={typeEvaluationLabel(evaluationSelectionnee.type)}
              />

              <InfoDetail
                titre="Note maximale"
                valeur={valeurFormat(evaluationSelectionnee.noteMaximale)}
              />

              <InfoDetail
                titre="Coefficient"
                valeur={valeurFormat(
                  evaluationSelectionnee.coefficientMatiere
                )}
              />

              <InfoDetail
                titre="Date"
                valeur={dateFormat(evaluationSelectionnee.dateEvaluation)}
              />
            </div>

            {/* ---------------------------------------------------------- */}
            {/* NOTES DES ÉLÈVES                                           */}
            {/* ---------------------------------------------------------- */}

            <section className="overflow-hidden rounded-xl border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-white px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4B8] text-[#17243A]">
                    <FileText size={15} />
                  </span>

                  <div>
                    <h3 className="text-xs font-extrabold text-[#17243A]">
                      Notes des élèves
                    </h3>

                    <p className="text-[10px] text-gray-500">
                      Résultats enregistrés pour cette évaluation.
                    </p>
                  </div>
                </div>

                <span className="rounded-full bg-[#FFF4B8] px-2.5 py-1 text-[10px] font-bold text-[#17243A]">
                  {evaluationSelectionnee.notes.length} note(s)
                </span>
              </div>

              {evaluationSelectionnee.notes.length === 0 ? (
                <div className="p-6 text-center">
                  <FileText
                    size={25}
                    className="mx-auto mb-2 text-gray-300"
                  />

                  <p className="text-xs font-semibold text-gray-700">
                    Aucune note saisie
                  </p>

                  <p className="mt-1 text-[11px] text-gray-400">
                    Les notes des élèves apparaîtront ici.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-xs">
                    <thead className="bg-[#F7F8FA] text-[10px] uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-2.5 font-bold">
                          Matricule
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Nom et prénom
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Classe
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Note
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Remarque
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {evaluationSelectionnee.notes.map((note) => (
                        <tr
                          key={note.id}
                          className="transition-colors hover:bg-[#FFFBE8]"
                        >
                          <td className="px-3 py-2.5 text-gray-600">
                            {note.inscription.eleve.matricule}
                          </td>

                          <td className="px-3 py-2.5 font-semibold text-[#17243A]">
                            {note.inscription.eleve.nom}{" "}
                            {note.inscription.eleve.prenom}
                          </td>

                          <td className="px-3 py-2.5 text-gray-600">
                            {note.inscription.classe.nom}
                          </td>

                          <td className="px-3 py-2.5">
                            <span className="rounded-md bg-[#FFF4B8] px-2 py-1 font-bold text-[#17243A]">
                              {valeurFormat(note.valeur)}
                            </span>
                          </td>

                          <td className="px-3 py-2.5 text-gray-500">
                            {note.remarque || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* ---------------------------------------------------------- */}
            {/* ABSENCES AUX EXAMENS                                       */}
            {/* ---------------------------------------------------------- */}

            <section className="overflow-hidden rounded-xl border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-white px-3 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFF4B8] text-[#17243A]">
                    <UserX size={15} />
                  </span>

                  <div>
                    <h3 className="text-xs font-extrabold text-[#17243A]">
                      Absences aux examens
                    </h3>

                    <p className="text-[10px] text-gray-500">
                      Suivi des élèves absents et des décisions.
                    </p>
                  </div>
                </div>

                <span className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-bold text-gray-700">
                  {evaluationSelectionnee.absences.length} absence(s)
                </span>
              </div>

              {evaluationSelectionnee.absences.length === 0 ? (
                <div className="p-6 text-center">
                  <CheckCircle2
                    size={25}
                    className="mx-auto mb-2 text-[#17243A]"
                  />

                  <p className="text-xs font-semibold text-gray-700">
                    Aucune absence signalée
                  </p>

                  <p className="mt-1 text-[11px] text-gray-400">
                    Aucun élève absent n'a été enregistré pour cette évaluation.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[750px] text-left text-xs">
                    <thead className="bg-[#F7F8FA] text-[10px] uppercase text-gray-500">
                      <tr>
                        <th className="px-3 py-2.5 font-bold">
                          Élève
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Motif
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Décision
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Commentaire
                        </th>

                        <th className="px-3 py-2.5 font-bold">
                          Signalé par
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {evaluationSelectionnee.absences.map((absence) => (
                        <tr
                          key={absence.id}
                          className="transition-colors hover:bg-[#FFFBE8]"
                        >
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-[#17243A]">
                              {absence.inscription.eleve.nom}{" "}
                              {absence.inscription.eleve.prenom}
                            </p>

                            <p className="mt-0.5 text-[10px] text-gray-400">
                              {absence.inscription.eleve.matricule}
                            </p>
                          </td>

                          <td className="px-3 py-2.5 text-gray-600">
                            {absence.motif}
                          </td>

                          <td className="px-3 py-2.5">
                            <BadgeDecision decision={absence.decision} />
                          </td>

                          <td className="px-3 py-2.5 text-gray-600">
                            {absence.commentaireDecision || "—"}
                          </td>

                          <td className="px-3 py-2.5 text-gray-600">
                            {absence.signalePar
                              ? `${absence.signalePar.prenom} ${absence.signalePar.nom}`
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

          </div>
        </Modal>
      )}
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/* CARTE STATISTIQUE                                                         */
/* -------------------------------------------------------------------------- */

function CarteStatistique({
  titre,
  valeur,
  icone: Icone,
  variante = "clair",
}: {
  titre: string;
  valeur: string | number;
  icone: ElementType;
  variante?: "clair" | "sombre" | "jaune";
}) {
  const styles = {
    clair: {
      carte: "border-gray-200 bg-white",
      texte: "text-gray-500",
      valeur: "text-[#17243A]",
      icone: "bg-gray-100 text-[#17243A]",
    },

    sombre: {
      carte: "border-[#17243A] bg-[#17243A]",
      texte: "text-gray-300",
      valeur: "text-white",
      icone: "bg-[#FFE55C] text-[#17243A]",
    },

    jaune: {
      carte: "border-[#E6CA42] bg-[#FFE55C]",
      texte: "text-gray-700",
      valeur: "text-[#17243A]",
      icone: "bg-white text-[#17243A]",
    },
  }[variante];

  return (
    <article
      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${styles.carte}`}
    >
      <div className="min-w-0">
        <p className={`truncate text-[11px] font-semibold ${styles.texte}`}>
          {titre}
        </p>

        <p className={`mt-1 text-xl font-extrabold leading-6 ${styles.valeur}`}>
          {valeur}
        </p>
      </div>

      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.icone}`}
      >
        <Icone size={17} />
      </span>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* ÉTIQUETTE DE CHAMP                                                         */
/* -------------------------------------------------------------------------- */

function Etiquette({
  texte,
  children,
}: {
  texte: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[11px] font-semibold text-gray-600">
        {texte}
      </span>

      {children}
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/* INFORMATIONS DE DÉTAIL                                                     */
/* -------------------------------------------------------------------------- */

function InfoDetail({
  titre,
  valeur,
}: {
  titre: string;
  valeur: string;
}) {
  return (
    <div className="rounded-lg border border-gray-100 bg-[#F8F9FB] px-3 py-2.5">
      <p className="text-[10px] font-medium text-gray-500">
        {titre}
      </p>

      <p className="mt-1 text-xs font-bold text-[#17243A]">
        {valeur}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* BADGE DE DÉCISION                                                          */
/* -------------------------------------------------------------------------- */

function BadgeDecision({ decision }: { decision: string }) {
  const estEnAttente = decision === "EN_ATTENTE";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
        estEnAttente
          ? "bg-[#FFF4B8] text-[#17243A]"
          : "border border-gray-200 bg-gray-50 text-gray-700"
      }`}
    >
      {estEnAttente ? (
        <Clock size={11} />
      ) : (
        <CheckCircle2 size={11} />
      )}

      {decisionLabel(decision)}
    </span>
  );
}