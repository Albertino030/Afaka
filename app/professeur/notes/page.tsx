"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  FileChartColumn,
  GraduationCap,
  RefreshCw,
  Users,
  X,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Enseignement = {
  id: string;
  classe: { id: string; nom: string; niveau: string };
  matiere: { id: string; nom: string };
};

type Examen = {
  id: string;
  nom: string;
  ordre: number;
  coefficient: string;
};

type Eleve = {
  inscriptionId: string;
  eleve: {
    id: string;
    matricule: string;
    nom: string;
    prenom: string;
  };
  note: {
    inscriptionId: string;
    valeur: string;
    remarque: string | null;
  } | null;
  absence: {
    inscriptionId: string;
    motif: string;
    decision: string;
    commentaireDecision: string | null;
  } | null;
};

type EleveFormulaire = {
  inscriptionId: string;
  nom: string;
  prenom: string;
  matricule: string;
  valeur: string;
  absent: boolean;
  motif: string;
  decision: string | null;
};

const DECISIONS: Record<string, string> = {
  EN_ATTENTE: "En attente de vérification",
  JUSTIFIEE: "Absence justifiée",
  NON_JUSTIFIEE: "Absence non justifiée",
  NON_CLASSE: "Élève non classé",
};

/* -------------------------------------------------------------------------- */
/*  Bouton bouteille d'eau                                                    */
/* -------------------------------------------------------------------------- */

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal" | "icone";
  delai?: number;
};

function BoutonEau({
  variante = "clair",
  delai = 0,
  className = "",
  children,
  onClick,
  ...reste
}: PropsBouton) {
  const [clics, setClics] = useState(0);
  const styles = {
    clair:
      "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800",
    principal:
      "rounded-lg border border-gray-900 bg-white px-3 py-1.5 text-xs font-bold text-gray-900",
    icone:
      "rounded-lg border border-transparent bg-gray-100 p-1.5 text-gray-700",
  }[variante];

  return (
    <button
      type="button"
      {...reste}
      onClick={(evenement) => {
        setClics((n) => n + 1);
        if (!onClick) return;
        if (delai > 0) setTimeout(() => onClick(evenement), delai);
        else onClick(evenement);
      }}
      className={`btn-eau ${styles} ${className}`}
    >
      <span
        key={clics}
        aria-hidden
        className={`eau ${clics > 0 ? "eau-anime" : ""}`}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  CarteStat                                                                 */
/* -------------------------------------------------------------------------- */

function CarteStat({
  titre,
  valeur,
  icone,
  variante = "clair",
}: {
  titre: string;
  valeur: string;
  icone: ReactNode;
  variante?: "clair" | "sombre" | "jaune";
}) {
  const styles = {
    clair: {
      carte: "border-gray-200 bg-white",
      texte: "text-gray-500",
      valeur: "text-gray-900",
      icone: "bg-gray-100 text-gray-800",
    },
    sombre: {
      carte: "border-gray-900 bg-gray-900",
      texte: "text-gray-400",
      valeur: "text-white",
      icone: "bg-[#FFE55C] text-gray-900",
    },
    jaune: {
      carte: "border-[#F2C800] bg-[#FFE55C]",
      texte: "text-gray-700",
      valeur: "text-gray-900",
      icone: "bg-white text-gray-900",
    },
  }[variante];

  return (
    <div
      className={`carte-anim anim-apparition rounded-xl border p-3 ${styles.carte}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs font-medium ${styles.texte}`}>{titre}</p>
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}
        >
          {icone}
        </div>
      </div>
      <p className={`mt-2 text-xl font-extrabold ${styles.valeur}`}>{valeur}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function NotesProfesseurPage() {
  const [enseignements, setEnseignements] = useState<Enseignement[]>([]);
  const [examens, setExamens] = useState<Examen[]>([]);
  const [anneeScolaire, setAnneeScolaire] = useState("");

  const [enseignementId, setEnseignementId] = useState("");
  const [examenId, setExamenId] = useState("");

  const [coefficientMatiere, setCoefficientMatiere] = useState("1");

  const [eleves, setEleves] = useState<EleveFormulaire[]>([]);

  const [chargementInitial, setChargementInitial] = useState(true);
  const [chargementEleves, setChargementEleves] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  /* Chargement initial */
  useEffect(() => {
    async function chargerDonnees() {
      try {
        setChargementInitial(true);
        setErreur("");

        const response = await fetch("/api/professeur/notes", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Impossible de charger les données.");
        }

        setEnseignements(data.enseignements || []);
        setExamens(data.examens || []);
        setAnneeScolaire(data.anneeScolaire?.libelle || "");

        if (data.enseignements?.length > 0) {
          setEnseignementId(data.enseignements[0].id);
        }
        if (data.examens?.length > 0) {
          setExamenId(data.examens[0].id);
        }
      } catch (error) {
        setErreur(
          error instanceof Error ? error.message : "Une erreur est survenue."
        );
      } finally {
        setChargementInitial(false);
      }
    }

    void chargerDonnees();
  }, []);

  /* Chargement des élèves selon enseignement + examen */
  useEffect(() => {
    if (!enseignementId || !examenId) {
      setEleves([]);
      return;
    }

    let annule = false;

    async function chargerEleves() {
      try {
        setChargementEleves(true);
        setErreur("");
        setSucces("");

        const params = new URLSearchParams({ enseignementId, examenId });

        const response = await fetch(
          `/api/professeur/notes?${params.toString()}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Impossible de charger les élèves.");
        }

        if (annule) return;

        setCoefficientMatiere(data.evaluation?.coefficientMatiere || "1");

        const liste: EleveFormulaire[] = (data.eleves || []).map(
          (item: Eleve) => ({
            inscriptionId: item.inscriptionId,
            nom: item.eleve.nom,
            prenom: item.eleve.prenom,
            matricule: item.eleve.matricule,
            valeur: item.note?.valeur || "",
            absent: !!item.absence,
            motif: item.absence?.motif || "",
            decision: item.absence?.decision || null,
          })
        );

        setEleves(liste);
      } catch (error) {
        if (!annule) {
          setErreur(
            error instanceof Error
              ? error.message
              : "Erreur lors du chargement."
          );
          setEleves([]);
        }
      } finally {
        if (!annule) {
          setChargementEleves(false);
        }
      }
    }

    void chargerEleves();

    return () => {
      annule = true;
    };
  }, [enseignementId, examenId]);

  /* Modifications locales */
  function modifierNote(inscriptionId: string, valeur: string) {
    setEleves((anciens) =>
      anciens.map((eleve) =>
        eleve.inscriptionId === inscriptionId ? { ...eleve, valeur } : eleve
      )
    );
  }

  function modifierAbsence(inscriptionId: string, absent: boolean) {
    setEleves((anciens) =>
      anciens.map((eleve) =>
        eleve.inscriptionId === inscriptionId
          ? {
              ...eleve,
              absent,
              motif: absent ? eleve.motif : "",
              valeur: absent ? "" : eleve.valeur,
            }
          : eleve
      )
    );
  }

  function modifierMotif(inscriptionId: string, motif: string) {
    setEleves((anciens) =>
      anciens.map((eleve) =>
        eleve.inscriptionId === inscriptionId ? { ...eleve, motif } : eleve
      )
    );
  }

  /* Enregistrement */
  async function enregistrer() {
    try {
      setErreur("");
      setSucces("");

      if (!enseignementId || !examenId) {
        setErreur("Sélectionne une classe, une matière et un examen.");
        return;
      }

      const coefficient = Number(coefficientMatiere.replace(",", "."));

      if (
        !Number.isFinite(coefficient) ||
        coefficient <= 0 ||
        coefficient > 999.99
      ) {
        setErreur("Le coefficient de la matière doit être supérieur à zéro.");
        return;
      }

      for (const eleve of eleves) {
        if (eleve.absent && !eleve.motif.trim()) {
          setErreur(
            `Veuillez indiquer le motif de l'absence de ${eleve.prenom} ${eleve.nom}.`
          );
          return;
        }

        if (!eleve.absent && eleve.valeur.trim() !== "") {
          const texte = eleve.valeur.trim();

          if (!/^\d+([,.]\d{1,2})?$/.test(texte)) {
            setErreur(
              `La note de ${eleve.prenom} ${eleve.nom} est invalide.`
            );
            return;
          }

          const valeur = Number(texte.replace(",", "."));

          if (valeur < 0 || valeur > 20) {
            setErreur(
              `La note de ${eleve.prenom} ${eleve.nom} doit être comprise entre 0 et 20.`
            );
            return;
          }
        }
      }

      const notes = eleves
        .filter((eleve) => !eleve.absent && eleve.valeur.trim() !== "")
        .map((eleve) => ({
          inscriptionId: eleve.inscriptionId,
          valeur: eleve.valeur.trim(),
        }));

      const absences = eleves
        .filter((eleve) => eleve.absent)
        .map((eleve) => ({
          inscriptionId: eleve.inscriptionId,
          motif: eleve.motif.trim(),
        }));

      setEnregistrement(true);

      const response = await fetch("/api/professeur/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enseignementId,
          examenId,
          coefficientMatiere: coefficient,
          notes,
          absences,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Erreur d'enregistrement.");
      }

      setSucces(data.message || "Enregistrement effectué avec succès.");

      const params = new URLSearchParams({ enseignementId, examenId });
      const refresh = await fetch(
        `/api/professeur/notes?${params.toString()}`,
        { cache: "no-store" }
      );
      const refreshData = await refresh.json();

      if (refresh.ok) {
        setCoefficientMatiere(
          refreshData.evaluation?.coefficientMatiere || "1"
        );
        setEleves(
          (refreshData.eleves || []).map((item: Eleve) => ({
            inscriptionId: item.inscriptionId,
            nom: item.eleve.nom,
            prenom: item.eleve.prenom,
            matricule: item.eleve.matricule,
            valeur: item.note?.valeur || "",
            absent: !!item.absence,
            motif: item.absence?.motif || "",
            decision: item.absence?.decision || null,
          }))
        );
      }
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  const nombreNotes = eleves.filter(
    (eleve) => !eleve.absent && eleve.valeur.trim() !== ""
  ).length;
  const nombreAbsences = eleves.filter((eleve) => eleve.absent).length;

  if (chargementInitial) {
    return (
      <main className="flex min-h-[300px] items-center justify-center bg-gray-50 p-3 sm:p-5">
        <p className="text-sm text-gray-500">
          Chargement de votre espace...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* EN-TÊTE */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <FileChartColumn size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">Gestion des notes</h1>
                {anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {anneeScolaire}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Saisie des notes et signalement des absences aux examens.
              </p>
            </div>
          </div>

          <BoutonEau
            variante="principal"
            onClick={() => {
              setErreur("");
              setSucces("");
              if (enseignementId && examenId) {
                // Recharger élèves par un effet indirect : on peut réutiliser le même fetch
                const params = new URLSearchParams({
                  enseignementId,
                  examenId,
                });
                fetch(`/api/professeur/notes?${params.toString()}`, {
                  cache: "no-store",
                })
                  .then((r) => r.json())
                  .then((data) => {
                    setCoefficientMatiere(
                      data.evaluation?.coefficientMatiere || "1"
                    );
                    setEleves(
                      (data.eleves || []).map((item: Eleve) => ({
                        inscriptionId: item.inscriptionId,
                        nom: item.eleve.nom,
                        prenom: item.eleve.prenom,
                        matricule: item.eleve.matricule,
                        valeur: item.note?.valeur || "",
                        absent: !!item.absence,
                        motif: item.absence?.motif || "",
                        decision: item.absence?.decision || null,
                      }))
                    );
                  })
                  .catch(() => {});
              }
            }}
            delai={250}
          >
            <RefreshCw size={14} />
            Actualiser
          </BoutonEau>
        </header>

        {/* MESSAGES */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800"
          >
            <span className="flex items-start gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertCircle size={14} />
              </span>
              {erreur}
            </span>
            <button
              type="button"
              onClick={() => setErreur("")}
              aria-label="Fermer"
              className="text-gray-400 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {succes && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              {succes}
            </span>
            <button
              type="button"
              onClick={() => setSucces("")}
              aria-label="Fermer"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {enseignements.length === 0 || examens.length === 0 ? (
          <div className="anim-apparition rounded-xl border border-gray-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
              <BookOpen size={22} />
            </div>
            <h2 className="mt-3 text-sm font-bold text-gray-900">
              Aucun enseignement ou examen disponible
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Vérifie que tu as des enseignements actifs et que les six examens
              sont enregistrés pour l'année scolaire active.
            </p>
          </div>
        ) : (
          <>
            {/* FILTRES */}
            <section className="anim-apparition rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="grid gap-3 p-3 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="select-enseignement"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Classe et matière
                  </label>
                  <select
                    id="select-enseignement"
                    value={enseignementId}
                    onChange={(e) => setEnseignementId(e.target.value)}
                    className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                  >
                    {enseignements.map((enseignement) => (
                      <option key={enseignement.id} value={enseignement.id}>
                        {enseignement.classe.nom} — {enseignement.matiere.nom}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="select-examen"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Examen
                  </label>
                  <select
                    id="select-examen"
                    value={examenId}
                    onChange={(e) => setExamenId(e.target.value)}
                    className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                  >
                    {examens.map((examen) => (
                      <option key={examen.id} value={examen.id}>
                        {examen.nom} — coefficient {examen.coefficient}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="input-coefficient"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Coefficient de la matière
                  </label>
                  <input
                    id="input-coefficient"
                    type="text"
                    inputMode="decimal"
                    value={coefficientMatiere}
                    onChange={(e) => setCoefficientMatiere(e.target.value)}
                    placeholder="Exemple : 2"
                    className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </section>

            {/* STATISTIQUES */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <CarteStat
                titre="Élèves inscrits"
                valeur={String(eleves.length)}
                icone={<Users size={15} />}
                variante="sombre"
              />
              <CarteStat
                titre="Notes saisies"
                valeur={String(nombreNotes)}
                icone={<FileChartColumn size={15} />}
                variante="jaune"
              />
              <CarteStat
                titre="Absences signalées"
                valeur={String(nombreAbsences)}
                icone={<CalendarDays size={15} />}
              />
            </section>

            {/* TABLEAU DES ÉLÈVES */}
            <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="flex flex-col gap-2 border-b border-gray-100 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Liste des élèves
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Note sur 20 ou signalement d'absence.
                  </p>
                </div>
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-bold text-gray-700">
                  {eleves.length} élève(s)
                </span>
              </div>

              {chargementEleves ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  Chargement des élèves...
                </div>
              ) : eleves.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-500">
                  Aucun élève actif dans cette classe.
                </div>
              ) : (
                <>
                  <div className="scrollbar-hover overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left text-sm">
                      <thead className="bg-gray-50 text-xs text-gray-500">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">N°</th>
                          <th className="px-4 py-2.5 font-semibold">
                            Matricule
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Nom et prénom
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Note / 20
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Absence
                          </th>
                          <th className="px-4 py-2.5 font-semibold">
                            Motif / décision
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {eleves.map((eleve, index) => {
                          const absenceDecidee =
                            eleve.absent &&
                            eleve.decision !== null &&
                            eleve.decision !== "EN_ATTENTE";

                          return (
                            <tr
                              key={eleve.inscriptionId}
                              className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                              style={{
                                animationDelay: `${Math.min(index, 10) * 30}ms`,
                              }}
                            >
                              <td className="px-4 py-2.5 text-xs text-gray-500">
                                {index + 1}
                              </td>
                              <td className="px-4 py-2.5 text-xs font-medium text-gray-700">
                                {eleve.matricule}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                                    {`${eleve.prenom.charAt(0)}${eleve.nom.charAt(0)}`.toUpperCase()}
                                  </span>
                                  <span className="text-sm font-semibold text-gray-900">
                                    {eleve.nom} {eleve.prenom}
                                  </span>
                                </div>
                              </td>

                              <td className="px-4 py-2.5">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  value={eleve.valeur}
                                  disabled={eleve.absent || absenceDecidee}
                                  onChange={(e) =>
                                    modifierNote(
                                      eleve.inscriptionId,
                                      e.target.value
                                    )
                                  }
                                  placeholder="0 à 20"
                                  className="champ w-20 rounded-lg border border-gray-200 px-2 py-1 text-xs disabled:bg-gray-100 disabled:text-gray-400"
                                />
                              </td>

                              <td className="px-4 py-2.5">
                                <label className="flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    checked={eleve.absent}
                                    disabled={absenceDecidee}
                                    onChange={(e) =>
                                      modifierAbsence(
                                        eleve.inscriptionId,
                                        e.target.checked
                                      )
                                    }
                                    className="h-3.5 w-3.5 rounded accent-[#FFE55C]"
                                  />
                                  <span className="text-xs text-gray-700">
                                    Absent
                                  </span>
                                </label>
                              </td>

                              <td className="px-4 py-2.5">
                                {eleve.absent ? (
                                  <div className="min-w-[200px]">
                                    {absenceDecidee ? (
                                      <div className="space-y-1">
                                        <span
                                          className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                                            eleve.decision === "JUSTIFIEE"
                                              ? "bg-[#FFE55C] text-gray-900"
                                              : eleve.decision ===
                                                "NON_JUSTIFIEE"
                                              ? "bg-gray-200 text-gray-700"
                                              : "bg-gray-100 text-gray-700"
                                          }`}
                                        >
                                          {DECISIONS[eleve.decision || ""] ||
                                            eleve.decision}
                                        </span>
                                        <p className="text-[10px] text-gray-500">
                                          Motif : {eleve.motif}
                                        </p>
                                      </div>
                                    ) : (
                                      <div className="space-y-1">
                                        <input
                                          type="text"
                                          value={eleve.motif}
                                          onChange={(e) =>
                                            modifierMotif(
                                              eleve.inscriptionId,
                                              e.target.value
                                            )
                                          }
                                          placeholder="Motif de l'absence"
                                          className="champ w-full rounded-lg border border-gray-200 px-2 py-1 text-xs"
                                        />
                                        <p className="text-[10px] text-[#8a6d00]">
                                          En attente de vérification du Proviseur
                                        </p>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400">
                                    —
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* BOUTON D'ENREGISTREMENT */}
                  <div className="flex flex-col gap-2 border-t border-gray-100 bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-gray-500">
                      Les absences signalées devront être vérifiées par le
                      Proviseur.
                    </p>
                    <BoutonEau
                      variante="principal"
                      onClick={() => void enregistrer()}
                      disabled={enregistrement || chargementEleves}
                    >
                      <GraduationCap size={14} />
                      {enregistrement
                        ? "Enregistrement..."
                        : "Enregistrer les notes"}
                    </BoutonEau>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>

      {/* STYLES */}
      <style jsx global>{`
        .btn-eau {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          cursor: pointer;
          transition:
            transform 0.15s ease,
            box-shadow 0.2s ease,
            border-color 0.2s ease;
        }
        .btn-eau:hover:not(:disabled) {
          transform: translateY(-1px);
          border-color: #f2c800;
          box-shadow: 0 4px 10px rgba(31, 41, 55, 0.1);
        }
        .btn-eau:active:not(:disabled) {
          transform: translateY(0) scale(0.96);
        }
        .btn-eau:disabled {
          cursor: not-allowed;
          opacity: 0.55;
        }
        .btn-eau:focus-visible {
          outline: 2px solid #1f2937;
          outline-offset: 2px;
        }
        .btn-eau .eau {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 100%;
          background: #ffe55c;
          transform: translateY(140%);
          pointer-events: none;
          z-index: 0;
        }
        .btn-eau .eau::before {
          content: "";
          position: absolute;
          left: 0;
          top: -9px;
          width: 200%;
          height: 10px;
          background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 10'%3E%3Cpath d='M0 5 Q10 0 20 5 T40 5 V10 H0 Z' fill='%23FFE55C'/%3E%3C/svg%3E")
            repeat-x;
          background-size: 40px 10px;
        }
        .btn-eau .eau-anime {
          animation: eau-monte 0.9s ease-in-out forwards;
        }
        .btn-eau .eau-anime::before {
          animation: vague 0.7s linear infinite;
        }
        @keyframes eau-monte {
          0% { transform: translateY(140%); opacity: 1; }
          55% { transform: translateY(0); opacity: 1; }
          75% { transform: translateY(0); opacity: 1; }
          100% { transform: translateY(0); opacity: 0; }
        }
        @keyframes vague {
          from { transform: translateX(0); }
          to { transform: translateX(-40px); }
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
        .carte-anim {
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        }
        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
        }
        .champ {
          outline: none;
          transition:
            border-color 0.2s ease,
            box-shadow 0.2s ease;
        }
        .champ:focus {
          border-color: #1f2937;
          box-shadow: 0 0 0 3px #ffe55c;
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
          .btn-eau,
          .carte-anim {
            transition: none;
          }
          .btn-eau .eau-anime {
            animation-duration: 0.01s;
          }
          .btn-eau .eau-anime::before {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}