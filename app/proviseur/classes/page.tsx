"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  X,
  RefreshCw,
  GraduationCap,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Classe = {
  id: string;
  nom: string;
  niveau: string;
  capacite: number | null;
  anneeScolaireId: string;
  _count?: {
    inscriptions: number;
    enseignements: number;
  };
};

type AnneeScolaire = {
  id: string;
  libelle: string;
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

const formulaireInitial = {
  nom: "",
  niveau: "",
  capacite: "",
};

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau »                                                */
/* -------------------------------------------------------------------------- */

type PropsBouton = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal" | "icone" | "danger";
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
    danger:
      "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800",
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
/*  Modale flottante (portail dans document.body)                             */
/* -------------------------------------------------------------------------- */

function ModalFlottant({
  children,
  onFermer,
  bloque = false,
  largeur = "max-w-md",
}: {
  children: ReactNode;
  onFermer: () => void;
  bloque?: boolean;
  largeur?: string;
}) {
  const [monte, setMonte] = useState(false);

  useEffect(() => {
    setMonte(true);
    const ancien = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = ancien;
    };
  }, []);

  if (!monte) return null;

  return createPortal(
    <div
      role="presentation"
      className="anim-fondu fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-gray-900/60 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !bloque) onFermer();
      }}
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
/*  Petites cartes de statistiques                                            */
/* -------------------------------------------------------------------------- */

function CarteStat({
  titre,
  valeur,
  variante = "clair",
  children,
}: {
  titre: string;
  valeur: number;
  variante?: "clair" | "sombre" | "jaune";
  children: ReactNode;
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
    <article
      className={`carte-anim anim-apparition flex items-center gap-3 rounded-xl border p-3 ${styles.carte}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}
      >
        {children}
      </span>
      <div className="min-w-0">
        <p className={`truncate text-xs font-medium ${styles.texte}`}>{titre}</p>
        <p className={`text-xl font-extrabold leading-6 ${styles.valeur}`}>
          {valeur}
        </p>
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/*  Champ de formulaire                                                       */
/* -------------------------------------------------------------------------- */

function Champ({
  label,
  valeur,
  changement,
  id,
  type = "text",
  placeholder,
  requis = false,
}: {
  label: string;
  valeur: string;
  changement: (valeur: string) => void;
  id: string;
  type?: string;
  placeholder?: string;
  requis?: boolean;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-semibold text-gray-700"
      >
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={valeur}
        onChange={(e) => changement(e.target.value)}
        placeholder={placeholder}
        required={requis}
        min={type === "number" ? 1 : undefined}
        step={type === "number" ? 1 : undefined}
        className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function GestionClassesPage() {
  const [classes, setClasses] = useState<Classe[]>([]);
  const [anneeScolaire, setAnneeScolaire] =
    useState<AnneeScolaire | null>(null);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [classeModifiee, setClasseModifiee] = useState<Classe | null>(null);
  const [formulaire, setFormulaire] = useState(formulaireInitial);

  const [classeASupprimer, setClasseASupprimer] = useState<Classe | null>(null);
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const chargerClasses = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const response = await fetch("/api/proviseur/classes", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de chargement.");
      }
      setClasses(data.classes ?? []);
      setAnneeScolaire(data.anneeScolaire ?? null);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les classes."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerClasses();
  }, [chargerClasses]);

  /* Échap */
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      if (enregistrement || suppressionEnCours) return;
      if (messageInfo) setMessageInfo(null);
      else if (classeASupprimer) setClasseASupprimer(null);
      else if (modalOuvert) setModalOuvert(false);
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [
    modalOuvert,
    classeASupprimer,
    messageInfo,
    enregistrement,
    suppressionEnCours,
  ]);

  const classesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    if (!terme) return classes;
    return classes.filter(
      (classe) =>
        classe.nom.toLowerCase().includes(terme) ||
        classe.niveau.toLowerCase().includes(terme)
    );
  }, [classes, recherche]);

  function ouvrirAjout() {
    setClasseModifiee(null);
    setFormulaire(formulaireInitial);
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function ouvrirModification(classe: Classe) {
    setClasseModifiee(classe);
    setFormulaire({
      nom: classe.nom,
      niveau: classe.niveau,
      capacite: classe.capacite?.toString() ?? "",
    });
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!formulaire.nom.trim() || !formulaire.niveau.trim()) {
      setErreur("Le nom et le niveau sont obligatoires.");
      return;
    }

    if (
      formulaire.capacite &&
      (!Number.isInteger(Number(formulaire.capacite)) ||
        Number(formulaire.capacite) < 1)
    ) {
      setErreur("La capacité doit être un entier positif.");
      return;
    }

    setEnregistrement(true);

    try {
      const url = classeModifiee
        ? `/api/proviseur/classes/${classeModifiee.id}`
        : "/api/proviseur/classes";

      const response = await fetch(url, {
        method: classeModifiee ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nom: formulaire.nom.trim(),
          niveau: formulaire.niveau.trim(),
          capacite: formulaire.capacite
            ? Number(formulaire.capacite)
            : null,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Enregistrement impossible.");
      }

      setModalOuvert(false);
      setFormulaire(formulaireInitial);
      setClasseModifiee(null);
      setSucces(data.message || "Opération réussie.");
      setMessageInfo({
        type: "succes",
        texte:
          data.message ||
          (classeModifiee
            ? "Classe modifiée avec succès."
            : "Classe créée avec succès."),
      });

      await chargerClasses();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function confirmerSuppression() {
    if (!classeASupprimer || suppressionEnCours) return;

    setSuppressionEnCours(true);
    setErreur("");
    setSucces("");

    try {
      const response = await fetch(
        `/api/proviseur/classes/${classeASupprimer.id}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Suppression impossible.");
      }

      setClasseASupprimer(null);
      setSucces(data.message || "Classe supprimée.");
      setMessageInfo({
        type: "succes",
        texte: data.message || "Classe supprimée avec succès.",
      });

      await chargerClasses();
    } catch (error) {
      setClasseASupprimer(null);
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error
            ? error.message
            : "Impossible de supprimer la classe.",
      });
    } finally {
      setSuppressionEnCours(false);
    }
  }

  const nombreEleves = classes.reduce(
    (total, classe) => total + (classe._count?.inscriptions ?? 0),
    0
  );

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* En-tête */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Gestion des classes</h1>
            <p className="text-xs text-gray-700">
              Créez et gérez les classes de l’établissement.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <BoutonEau
              onClick={() => void chargerClasses()}
              disabled={chargement}
            >
              <RefreshCw
                size={15}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>

            <BoutonEau
              variante="principal"
              onClick={ouvrirAjout}
              disabled={!anneeScolaire}
              delai={300}
            >
              <Plus size={15} />
              Ajouter une classe
            </BoutonEau>
          </div>
        </header>

        {/* Chiffres */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <CarteStat
            titre="Total classes"
            valeur={classes.length}
            variante="sombre"
          >
            <GraduationCap size={15} />
          </CarteStat>

          <CarteStat titre="Inscriptions" valeur={nombreEleves} variante="jaune">
            <Users size={15} />
          </CarteStat>

          <CarteStat
            titre="Capacité totale"
            valeur={classes.reduce((t, c) => t + (c.capacite ?? 0), 0)}
          >
            <BookOpen size={15} />
          </CarteStat>
        </section>

        {/* Messages inline (pour les erreurs non modales) */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800"
          >
            <span className="flex items-start gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertTriangle size={14} />
              </span>
              {erreur}
            </span>
            <button
              type="button"
              onClick={() => setErreur("")}
              aria-label="Fermer le message"
              className="text-gray-400 transition-colors hover:text-gray-900"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {succes && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={18} className="shrink-0" />
              {succes}
            </span>
            <button
              type="button"
              onClick={() => setSucces("")}
              aria-label="Fermer le message"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {!chargement && !anneeScolaire && (
          <section className="rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-4">
            <h2 className="text-sm font-semibold text-gray-900">
              Aucune année scolaire active
            </h2>
            <p className="mt-1 text-xs text-gray-700">
              Activez une année scolaire dans le menu Année scolaire avant de
              créer des classes.
            </p>
          </section>
        )}

        {/* Tableau */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-col gap-2 border-b border-gray-100 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Liste des classes
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Année scolaire : {anneeScolaire?.libelle ?? "Non définie"}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher une classe..."
                aria-label="Rechercher une classe"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Classe</th>
                  <th className="px-4 py-2.5 font-semibold">Niveau</th>
                  <th className="px-4 py-2.5 font-semibold">Capacité</th>
                  <th className="px-4 py-2.5 font-semibold">Inscriptions</th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {chargement ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      Chargement des classes...
                    </td>
                  </tr>
                ) : classesFiltrees.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      {recherche
                        ? "Aucun résultat pour cette recherche."
                        : "Aucune classe disponible. Créez votre première classe."}
                    </td>
                  </tr>
                ) : (
                  classesFiltrees.map((classe, index) => (
                    <tr
                      key={classe.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                            <BookOpen size={14} />
                          </span>
                          <span className="font-semibold text-gray-900">
                            {classe.nom}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">
                        {classe.niveau}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">
                        {classe.capacite ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">
                        {classe._count?.inscriptions ?? 0}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1.5">
                          <BoutonEau
                            variante="icone"
                            title="Modifier"
                            aria-label={`Modifier ${classe.nom}`}
                            onClick={() => ouvrirModification(classe)}
                            delai={250}
                          >
                            <Pencil size={15} />
                          </BoutonEau>
                          <BoutonEau
                            variante="icone"
                            title="Supprimer"
                            aria-label={`Supprimer ${classe.nom}`}
                            onClick={() => setClasseASupprimer(classe)}
                            delai={250}
                          >
                            <Trash2 size={15} />
                          </BoutonEau>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-gray-100 px-4 py-2.5 text-xs text-gray-500">
            {classesFiltrees.length} classe(s) affichée(s)
          </div>
        </section>
      </div>

      {/* ---------------------- MODALE AJOUT / MODIFICATION (FLOTTANTE) ---------------------- */}
      {modalOuvert && (
        <ModalFlottant
          onFermer={() => setModalOuvert(false)}
          bloque={enregistrement}
          largeur="max-w-md"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2
                id="titre-modal-classe"
                className="text-sm font-extrabold text-gray-900"
              >
                {classeModifiee ? "Modifier la classe" : "Nouvelle classe"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Année scolaire : {anneeScolaire?.libelle ?? "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModalOuvert(false)}
              disabled={enregistrement}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={enregistrer}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <Champ
                label="Nom de la classe *"
                id="nom-classe"
                valeur={formulaire.nom}
                changement={(nom) =>
                  setFormulaire((ancien) => ({ ...ancien, nom }))
                }
                placeholder="Ex. : 6ème A"
                requis
              />

              <div>
                <label
                  htmlFor="niveau-classe"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Niveau scolaire *
                </label>
                <select
                  id="niveau-classe"
                  required
                  value={formulaire.niveau}
                  onChange={(e) =>
                    setFormulaire((ancien) => ({
                      ...ancien,
                      niveau: e.target.value,
                    }))
                  }
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Sélectionner un niveau</option>
                  <option value="6ème">6ème</option>
                  <option value="5ème">5ème</option>
                  <option value="4ème">4ème</option>
                  <option value="3ème">3ème</option>
                  <option value="Seconde">Seconde</option>
                  <option value="Première">Première</option>
                  <option value="Terminale">Terminale</option>
                </select>
              </div>

              <Champ
                label="Capacité maximale (facultatif)"
                id="capacite-classe"
                type="number"
                valeur={formulaire.capacite}
                changement={(capacite) =>
                  setFormulaire((ancien) => ({ ...ancien, capacite }))
                }
                placeholder="Ex. : 45"
              />

              {erreur && (
                <p
                  role="alert"
                  className="rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-xs text-gray-800"
                >
                  {erreur}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
              <BoutonEau
                onClick={() => setModalOuvert(false)}
                disabled={enregistrement}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau
                type="submit"
                variante="principal"
                disabled={enregistrement}
              >
                {enregistrement
                  ? "Enregistrement..."
                  : classeModifiee
                  ? "Enregistrer"
                  : "Créer la classe"}
              </BoutonEau>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* ---------------------- MODALE CONFIRMATION SUPPRESSION ---------------------- */}
      {classeASupprimer && (
        <ModalFlottant
          onFermer={() => setClasseASupprimer(null)}
          bloque={suppressionEnCours}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2
              id="titre-confirmation"
              className="text-sm font-extrabold text-gray-900"
            >
              Supprimer la classe ?
            </h2>
            <button
              type="button"
              onClick={() => setClasseASupprimer(null)}
              disabled={suppressionEnCours}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex items-start gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
              <AlertTriangle size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-900">
                {classeASupprimer.nom} — {classeASupprimer.niveau}
              </p>
              <p className="mt-1 text-xs leading-5 text-gray-600">
                Cette action est irréversible. Toutes les inscriptions et
                enseignements liés à cette classe seront également affectés.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              onClick={() => setClasseASupprimer(null)}
              disabled={suppressionEnCours}
              delai={250}
            >
              Annuler
            </BoutonEau>
            <BoutonEau
              variante="principal"
              onClick={() => void confirmerSuppression()}
              disabled={suppressionEnCours}
            >
              {suppressionEnCours ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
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
        </ModalFlottant>
      )}

      {/* ---------------------- MODALE MESSAGE INFO ---------------------- */}
      {messageInfo && (
        <ModalFlottant
          onFermer={() => setMessageInfo(null)}
          largeur="max-w-sm"
        >
          <div className="flex items-center gap-3 p-5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                messageInfo.type === "succes"
                  ? "bg-[#FFE55C] text-gray-900"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              {messageInfo.type === "succes" ? (
                <CheckCircle2 size={20} />
              ) : (
                <AlertTriangle size={20} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-gray-900">
                {messageInfo.type === "succes"
                  ? "Opération réussie"
                  : "Une erreur est survenue"}
              </h2>
              <p className="mt-1 text-xs leading-5 text-gray-600">
                {messageInfo.texte}
              </p>
            </div>
          </div>

          <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              variante="principal"
              onClick={() => setMessageInfo(null)}
              delai={250}
            >
              Fermer
            </BoutonEau>
          </div>
        </ModalFlottant>
      )}

      {/* ------------------------- Styles et animations ------------------------- */}
      <style jsx global>{`
        /* Bouton bouteille d'eau */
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
      `}</style>
    </main>
  );
}