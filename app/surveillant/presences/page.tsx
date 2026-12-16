"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  Search,
  Plus,
  RefreshCw,
  Trash2,
  Pencil,
  X,
  ClipboardCheck,
  Clock,
  UserRound,
  AlertCircle,
  CalendarDays,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Statut = "ABSENT" | "RETARD";

type Classe = { id: string; nom: string; niveau: string };

type Eleve = {
  inscriptionId: string;
  nom: string;
  prenom: string;
  matricule: string;
  classeId: string;
  classe: string;
  niveau: string;
};

type Signalement = {
  id: string;
  inscriptionId: string;
  statut: Statut;
  justification: string | null;
  heureArrivee: string | null;
  eleve: { nom: string; prenom: string; matricule: string };
  classe: { nom: string; niveau: string };
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function dateDuJour() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function heureDepuisDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes()
  ).padStart(2, "0")}`;
}

function dateAffichee(value: string) {
  if (!value) return "";
  const [annee, mois, jour] = value.split("-");
  return `${jour}/${mois}/${annee}`;
}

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

export default function GestionPresencesPage() {
  const [classes, setClasses] = useState<Classe[]>([]);
  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [signalements, setSignalements] = useState<Signalement[]>([]);

  const [date, setDate] = useState("");
  const [classeId, setClasseId] = useState("");
  const [recherche, setRecherche] = useState("");

  const [inscriptionId, setInscriptionId] = useState("");
  const [statut, setStatut] = useState<Statut>("RETARD");
  const [justification, setJustification] = useState("");
  const [heureArrivee, setHeureArrivee] = useState("");

  const [signalementId, setSignalementId] = useState<string | null>(null);

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [suppressionId, setSuppressionId] = useState<string | null>(null);

  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [confirmationSuppression, setConfirmationSuppression] =
    useState<Signalement | null>(null);

  useEffect(() => {
    setDate(dateDuJour());
  }, []);

  /* Fermer modales avec Échap */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || suppressionId) return;
      if (confirmationSuppression) setConfirmationSuppression(null);
      else if (formulaireOuvert) fermerFormulaire();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formulaireOuvert, confirmationSuppression, enregistrement, suppressionId]);

  const chargerDonnees = useCallback(async () => {
    if (!date) return;
    setChargement(true);
    setErreur("");

    try {
      const params = new URLSearchParams({ date });
      const response = await fetch(
        `/api/surveillant/presences?${params.toString()}`,
        { cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible de charger les données.");
      }
      setClasses(data.classes ?? []);
      setEleves(data.eleves ?? []);
      setSignalements(data.signalements ?? []);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, [date]);

  useEffect(() => {
    if (!date) return;
    void chargerDonnees();
  }, [chargerDonnees, date]);

  const signalementsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return signalements.filter((signalement) => {
      const correspondClasse =
        !classeId ||
        eleves.some(
          (eleve) =>
            eleve.inscriptionId === signalement.inscriptionId &&
            eleve.classeId === classeId
        );
      const correspondRecherche =
        !terme ||
        `${signalement.eleve.nom} ${signalement.eleve.prenom} ${signalement.eleve.matricule} ${signalement.classe.nom}`
          .toLowerCase()
          .includes(terme);
      return correspondClasse && correspondRecherche;
    });
  }, [signalements, classeId, recherche, eleves]);

  const elevesFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return eleves.filter((eleve) => {
      const correspondRecherche =
        !terme ||
        `${eleve.nom} ${eleve.prenom} ${eleve.matricule} ${eleve.classe}`
          .toLowerCase()
          .includes(terme);
      const correspondClasse = !classeId || eleve.classeId === classeId;
      return correspondRecherche && correspondClasse;
    });
  }, [eleves, recherche, classeId]);

  const statistiques = useMemo(
    () => ({
      total: signalementsFiltres.length,
      absents: signalementsFiltres.filter((s) => s.statut === "ABSENT").length,
      retards: signalementsFiltres.filter((s) => s.statut === "RETARD").length,
    }),
    [signalementsFiltres]
  );

  function reinitialiserFormulaire() {
    setSignalementId(null);
    setInscriptionId("");
    setStatut("RETARD");
    setJustification("");
    setHeureArrivee("");
    setErreur("");
  }

  function ouvrirNouveauSignalement() {
    reinitialiserFormulaire();
    setMessage("");
    setFormulaireOuvert(true);
  }

  function modifierSignalement(signalement: Signalement) {
    setSignalementId(signalement.id);
    setInscriptionId(signalement.inscriptionId);
    setStatut(signalement.statut);
    setJustification(signalement.justification ?? "");
    setHeureArrivee(heureDepuisDate(signalement.heureArrivee));
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  function fermerFormulaire() {
    if (enregistrement) return;
    setFormulaireOuvert(false);
    reinitialiserFormulaire();
  }

  async function enregistrerSignalement() {
    if (!inscriptionId) {
      setErreur("Sélectionne un élève.");
      return;
    }
    if (!date) {
      setErreur("Sélectionne une date.");
      return;
    }
    if (!justification.trim()) {
      setErreur("Saisis le motif du retard ou de l'absence.");
      return;
    }
    if (statut === "RETARD" && !heureArrivee) {
      setErreur("Indique l'heure d'arrivée de l'élève.");
      return;
    }

    setEnregistrement(true);
    setErreur("");
    setMessage("");

    try {
      const url = signalementId
        ? `/api/surveillant/presences/${signalementId}`
        : "/api/surveillant/presences";
      const response = await fetch(url, {
        method: signalementId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inscriptionId,
          date,
          statut,
          justification: justification.trim(),
          heureArrivee: statut === "RETARD" ? heureArrivee : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Enregistrement impossible.");
      }
      setFormulaireOuvert(false);
      reinitialiserFormulaire();
      await chargerDonnees();
      setMessage(data.message || "Signalement enregistré avec succès.");
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function confirmerSuppression() {
    const signalement = confirmationSuppression;
    if (!signalement) return;

    setErreur("");
    setMessage("");
    setSuppressionId(signalement.id);

    try {
      const response = await fetch(
        `/api/surveillant/presences/${signalement.id}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Suppression impossible.");
      }
      setConfirmationSuppression(null);
      await chargerDonnees();
      setMessage(data.message || "Signalement supprimé avec succès.");
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setSuppressionId(null);
    }
  }

  const eleveSelectionne = eleves.find(
    (eleve) => eleve.inscriptionId === inscriptionId
  );

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* ------------------------------ En-tête ------------------------------ */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <ClipboardCheck size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">
                  Gestion des retards et absences
                </h1>
                <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                  Espace surveillant
                </span>
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Enregistre les élèves qui se présentent au bureau du surveillant.
              </p>
            </div>
          </div>

          <BoutonEau
            variante="principal"
            onClick={ouvrirNouveauSignalement}
            delai={300}
          >
            <Plus size={14} />
            Nouveau signalement
          </BoutonEau>
        </header>

        {/* ------------------------------ Messages ------------------------------ */}
        {erreur && !formulaireOuvert && !confirmationSuppression && (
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

        {message && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              {message}
            </span>
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Fermer"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ------------------------------ Filtres ------------------------------ */}
        <section className="grid gap-3 md:grid-cols-2">
          <div className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <label
              htmlFor="date-signalements"
              className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-700"
            >
              <CalendarDays size={13} />
              Date des signalements
            </label>
            <input
              id="date-signalements"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setFormulaireOuvert(false);
                reinitialiserFormulaire();
                setMessage("");
              }}
              className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
            />
          </div>

          <div className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <label
              htmlFor="classe-filtre"
              className="mb-1 block text-xs font-semibold text-gray-700"
            >
              Filtrer par classe
            </label>
            <select
              id="classe-filtre"
              value={classeId}
              onChange={(e) => setClasseId(e.target.value)}
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Toutes les classes</option>
              {classes.map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom} — {classe.niveau}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* ------------------------------ Statistiques ------------------------------ */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CarteStat
            titre="Total signalements"
            valeur={String(statistiques.total)}
            icone={<ClipboardCheck size={15} />}
            variante="sombre"
          />
          <CarteStat
            titre="Absences"
            valeur={String(statistiques.absents)}
            icone={<UserRound size={15} />}
          />
          <CarteStat
            titre="Retards"
            valeur={String(statistiques.retards)}
            icone={<Clock size={15} />}
            variante="jaune"
          />
        </section>

        {/* ------------------------------ Tableau ------------------------------ */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-gray-100 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Liste des signalements
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {dateAffichee(date)} — {signalementsFiltres.length}{" "}
                signalement(s)
              </p>
            </div>
            <BoutonEau
              onClick={() => void chargerDonnees()}
              disabled={chargement || !date}
              delai={250}
            >
              <RefreshCw
                size={14}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>
          </div>

          <div className="border-b border-gray-100 p-3">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un élève dans la liste..."
                aria-label="Rechercher un signalement"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
          </div>

          {chargement ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Chargement des signalements...
            </div>
          ) : signalementsFiltres.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <ClipboardCheck size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-800">
                Aucun signalement trouvé
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Aucun élève n'a été signalé pour cette date et cette classe.
              </p>
            </div>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">N°</th>
                    <th className="px-4 py-2.5 font-semibold">Nom et prénom</th>
                    <th className="px-4 py-2.5 font-semibold">Matricule</th>
                    <th className="px-4 py-2.5 font-semibold">Classe</th>
                    <th className="px-4 py-2.5 font-semibold">Type</th>
                    <th className="px-4 py-2.5 font-semibold">Motif</th>
                    <th className="px-4 py-2.5 font-semibold">Heure</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {signalementsFiltres.map((signalement, index) => (
                    <tr
                      key={signalement.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {index + 1}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                            {`${signalement.eleve.prenom.charAt(0)}${signalement.eleve.nom.charAt(0)}`.toUpperCase()}
                          </span>
                          <span className="text-sm font-semibold text-gray-900">
                            {signalement.eleve.nom} {signalement.eleve.prenom}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {signalement.eleve.matricule}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {signalement.classe.nom}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            signalement.statut === "ABSENT"
                              ? "bg-gray-200 text-gray-700 ring-gray-300"
                              : "bg-[#FFE55C] text-gray-900 ring-[#F2C800]"
                          }`}
                        >
                          {signalement.statut === "ABSENT"
                            ? "Absent"
                            : "Retard"}
                        </span>
                      </td>
                      <td className="max-w-xs px-4 py-2.5 text-xs text-gray-600">
                        {signalement.justification || "Non renseigné"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {signalement.statut === "RETARD"
                          ? heureDepuisDate(signalement.heureArrivee)
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <BoutonEau
                            variante="icone"
                            title="Modifier"
                            aria-label="Modifier le signalement"
                            onClick={() => modifierSignalement(signalement)}
                            delai={250}
                          >
                            <Pencil size={14} />
                          </BoutonEau>
                          <BoutonEau
                            variante="icone"
                            title="Supprimer"
                            aria-label="Supprimer le signalement"
                            onClick={() =>
                              setConfirmationSuppression(signalement)
                            }
                            delai={250}
                          >
                            <Trash2 size={14} />
                          </BoutonEau>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* ---------------------- MODALE AJOUT / MODIFICATION ---------------------- */}
      {formulaireOuvert && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fermerFormulaire();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-modale-presence"
            className="anim-pop my-auto w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-3">
              <div>
                <h2
                  id="titre-modale-presence"
                  className="text-base font-bold text-gray-900"
                >
                  {signalementId
                    ? "Modifier le signalement"
                    : "Nouveau signalement"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-700">
                  Date : {dateAffichee(date)}
                </p>
              </div>
              <button
                type="button"
                onClick={fermerFormulaire}
                disabled={enregistrement}
                aria-label="Fermer la fenêtre"
                className="rounded-lg p-1.5 text-gray-700 transition hover:bg-white/70 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-4">
              {erreur && (
                <div className="flex items-start gap-2 rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-xs text-gray-700">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  {erreur}
                </div>
              )}

              <div>
                <label
                  htmlFor="select-eleve"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Élève *
                </label>
                <select
                  id="select-eleve"
                  value={inscriptionId}
                  onChange={(e) => setInscriptionId(e.target.value)}
                  disabled={Boolean(signalementId)}
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs disabled:bg-gray-100"
                >
                  <option value="">Sélectionner un élève</option>
                  {elevesFiltres.map((eleve) => (
                    <option
                      key={eleve.inscriptionId}
                      value={eleve.inscriptionId}
                    >
                      {eleve.nom} {eleve.prenom} — {eleve.matricule} —{" "}
                      {eleve.classe}
                    </option>
                  ))}
                </select>
                {eleveSelectionne && (
                  <p className="mt-1 text-xs text-gray-500">
                    Classe : {eleveSelectionne.classe} —{" "}
                    {eleveSelectionne.niveau}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="select-statut"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Type de signalement
                  </label>
                  <select
                    id="select-statut"
                    value={statut}
                    onChange={(e) => {
                      const nouveauStatut = e.target.value as Statut;
                      setStatut(nouveauStatut);
                      if (nouveauStatut !== "RETARD") setHeureArrivee("");
                    }}
                    className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="RETARD">Retard</option>
                    <option value="ABSENT">Absence</option>
                  </select>
                </div>
                {statut === "RETARD" && (
                  <div>
                    <label
                      htmlFor="input-heure"
                      className="mb-1 block text-xs font-semibold text-gray-700"
                    >
                      Heure d'arrivée
                    </label>
                    <input
                      id="input-heure"
                      type="time"
                      value={heureArrivee}
                      onChange={(e) => setHeureArrivee(e.target.value)}
                      className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="textarea-motif"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Motif *
                </label>
                <textarea
                  id="textarea-motif"
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="Saisir le motif du retard ou de l'absence..."
                  className="champ w-full resize-y rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
                <p className="mt-1 text-right text-[10px] text-gray-400">
                  {justification.length}/5000
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-100 bg-gray-50 px-4 py-3">
              <BoutonEau
                onClick={fermerFormulaire}
                disabled={enregistrement}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau
                variante="principal"
                onClick={() => void enregistrerSignalement()}
                disabled={enregistrement || !date}
              >
                {enregistrement ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  <>
                    <ClipboardCheck size={14} />
                    {signalementId ? "Modifier" : "Enregistrer"}
                  </>
                )}
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ---------------------- MODALE CONFIRMATION SUPPRESSION ---------------------- */}
      {confirmationSuppression && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !suppressionId) {
              setConfirmationSuppression(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-confirmation-suppression"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="titre-confirmation-suppression"
                  className="text-base font-bold text-gray-900"
                >
                  Supprimer le signalement ?
                </h2>
                <p className="mt-0.5 truncate text-xs text-gray-500">
                  {confirmationSuppression.eleve.prenom}{" "}
                  {confirmationSuppression.eleve.nom} ·{" "}
                  {confirmationSuppression.classe.nom}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmationSuppression(null)}
                disabled={Boolean(suppressionId)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-5 text-gray-600">
              Cette action est irréversible. Le signalement de{" "}
              <strong>
                {confirmationSuppression.statut === "ABSENT"
                  ? "absence"
                  : "retard"}
              </strong>{" "}
              sera définitivement supprimé.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <BoutonEau
                onClick={() => setConfirmationSuppression(null)}
                disabled={Boolean(suppressionId)}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau
                variante="principal"
                onClick={() => void confirmerSuppression()}
                disabled={Boolean(suppressionId)}
              >
                {suppressionId ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Suppression...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    Supprimer
                  </>
                )}
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ------------------------- Styles et animations ------------------------- */}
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
          .anim-apparition, .anim-glisse, .anim-fondu, .anim-pop { animation: none; }
          .btn-eau, .carte-anim { transition: none; }
          .btn-eau .eau-anime { animation-duration: 0.01s; }
          .btn-eau .eau-anime::before { animation: none; }
        }
      `}</style>
    </main>
  );
}