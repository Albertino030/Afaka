"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Plus,
  Search,
  RefreshCw,
  CalendarDays,
  GraduationCap,
  BookMarked,
  Pencil,
  Trash2,
  X,
  FileText,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Enseignement = {
  id: string;
  classe: { id: string; nom: string; niveau: string };
  matiere: { id: string; nom: string; code: string | null };
};

type Cours = {
  id: string;
  dateCours: string;
  titre: string | null;
  contenu: string | null;
  remarque: string | null;
  enseignement: Enseignement;
};

type DonneesPage = {
  anneeScolaire: { id: string; libelle: string };
  enseignements: Enseignement[];
  cours: Cours[];
  statistiques: {
    totalEnseignements: number;
    totalCours: number;
  };
};

type FormulaireCours = {
  enseignementId: string;
  dateCours: string;
  titre: string;
  contenu: string;
  remarque: string;
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

const formulaireVide: FormulaireCours = {
  enseignementId: "",
  dateCours: new Date().toLocaleDateString("en-CA"),
  titre: "",
  contenu: "",
  remarque: "",
};

function datePourAffichage(date: string) {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function datePourInput(date: string) {
  const d = new Date(date);
  const annee = d.getFullYear();
  const mois = String(d.getMonth() + 1).padStart(2, "0");
  const jour = String(d.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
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
/*  Modale flottante (portail)                                                */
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
/*  CarteStat & Champ                                                         */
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

function Champ({
  label,
  valeur,
  changement,
  id,
  type = "text",
  placeholder,
  requis = false,
  disabled = false,
}: {
  label: string;
  valeur: string;
  changement: (v: string) => void;
  id: string;
  type?: string;
  placeholder?: string;
  requis?: boolean;
  disabled?: boolean;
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
        disabled={disabled}
        className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs disabled:bg-gray-100"
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function MesCoursPage() {
  const [donnees, setDonnees] = useState<DonneesPage | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [coursEnModification, setCoursEnModification] =
    useState<Cours | null>(null);
  const [formulaire, setFormulaire] =
    useState<FormulaireCours>(formulaireVide);

  const [coursASupprimer, setCoursASupprimer] = useState<Cours | null>(null);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const [enregistrement, setEnregistrement] = useState(false);
  const [messageSucces, setMessageSucces] = useState("");

  const chargerCours = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const response = await fetch("/api/professeur/cours", {
        method: "GET",
        cache: "no-store",
      });
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Impossible de charger les cours.");
      }
      setDonnees(resultat);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerCours();
  }, [chargerCours]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || suppressionEnCours) return;
      if (messageInfo) setMessageInfo(null);
      else if (coursASupprimer) setCoursASupprimer(null);
      else if (modalOuvert) fermerModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    modalOuvert,
    coursASupprimer,
    messageInfo,
    enregistrement,
    suppressionEnCours,
  ]);

  const ouvrirAjout = () => {
    setCoursEnModification(null);
    setFormulaire({
      ...formulaireVide,
      enseignementId: donnees?.enseignements[0]?.id || "",
    });
    setErreur("");
    setMessageSucces("");
    setModalOuvert(true);
  };

  const ouvrirModification = (cours: Cours) => {
    setCoursEnModification(cours);
    setFormulaire({
      enseignementId: cours.enseignement.id,
      dateCours: datePourInput(cours.dateCours),
      titre: cours.titre || "",
      contenu: cours.contenu || "",
      remarque: cours.remarque || "",
    });
    setErreur("");
    setMessageSucces("");
    setModalOuvert(true);
  };

  const fermerModal = () => {
    if (enregistrement) return;
    setModalOuvert(false);
    setCoursEnModification(null);
    setFormulaire(formulaireVide);
    setErreur("");
  };

  const modifierChamp = (
    champ: keyof FormulaireCours,
    valeur: string
  ) => {
    setFormulaire((ancien) => ({ ...ancien, [champ]: valeur }));
  };

  const enregistrerCours = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formulaire.enseignementId || !formulaire.dateCours) {
      setErreur("Veuillez sélectionner une matière, une classe et une date.");
      return;
    }
    setEnregistrement(true);
    setErreur("");
    setMessageSucces("");
    try {
      const modification = Boolean(coursEnModification);
      const url = modification
        ? `/api/professeur/cours/${coursEnModification!.id}`
        : "/api/professeur/cours";
      const response = await fetch(url, {
        method: modification ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enseignementId: formulaire.enseignementId,
          dateCours: formulaire.dateCours,
          titre: formulaire.titre,
          contenu: formulaire.contenu,
          remarque: formulaire.remarque,
        }),
      });
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Enregistrement impossible.");
      }
      setModalOuvert(false);
      setCoursEnModification(null);
      setFormulaire(formulaireVide);
      const texte = resultat.message || "Opération effectuée.";
      setMessageSucces(texte);
      setMessageInfo({ type: "succes", texte });
      await chargerCours();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  function demanderSuppression(cours: Cours) {
    setCoursASupprimer(cours);
  }

  const confirmerSuppression = async () => {
    if (!coursASupprimer || suppressionEnCours) return;
    const cours = coursASupprimer;
    setSuppressionEnCours(true);
    setErreur("");
    setMessageSucces("");
    try {
      const response = await fetch(`/api/professeur/cours/${cours.id}`, {
        method: "DELETE",
      });
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Suppression impossible.");
      }
      setCoursASupprimer(null);
      const texte = resultat.message || "Cours supprimé.";
      setMessageSucces(texte);
      setMessageInfo({ type: "succes", texte });
      await chargerCours();
    } catch (error) {
      setCoursASupprimer(null);
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error
            ? error.message
            : "Impossible de supprimer le cours.",
      });
    } finally {
      setSuppressionEnCours(false);
    }
  };

  const coursFiltres = (donnees?.cours || []).filter((cours) => {
    const texte = recherche.toLowerCase();
    return (
      cours.titre?.toLowerCase().includes(texte) ||
      cours.contenu?.toLowerCase().includes(texte) ||
      cours.enseignement.matiere.nom.toLowerCase().includes(texte) ||
      cours.enseignement.classe.nom.toLowerCase().includes(texte) ||
      cours.enseignement.classe.niveau.toLowerCase().includes(texte)
    );
  });

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* EN-TÊTE */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <BookOpen size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">Mes cours</h1>
                {donnees?.anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {donnees.anneeScolaire.libelle}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Gérez les cours de vos classes et de vos matières.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BoutonEau
              onClick={() => void chargerCours()}
              disabled={chargement}
              delai={250}
            >
              <RefreshCw
                size={14}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>

            <BoutonEau
              variante="principal"
              onClick={ouvrirAjout}
              disabled={!donnees?.enseignements.length}
              delai={300}
            >
              <Plus size={14} />
              Nouveau cours
            </BoutonEau>
          </div>
        </header>

        {/* MESSAGES */}
        {erreur && !modalOuvert && !coursASupprimer && (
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

        {messageSucces && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              {messageSucces}
            </span>
            <button
              type="button"
              onClick={() => setMessageSucces("")}
              aria-label="Fermer"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* STATISTIQUES */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CarteStat
            titre="Mes enseignements"
            valeur={String(donnees?.statistiques.totalEnseignements ?? 0)}
            icone={<GraduationCap size={15} />}
            variante="sombre"
          />
          <CarteStat
            titre="Cours enregistrés"
            valeur={String(donnees?.statistiques.totalCours ?? 0)}
            icone={<BookMarked size={15} />}
            variante="jaune"
          />
        </section>

        {/* ENSEIGNEMENTS */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-gray-100 p-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
              <GraduationCap size={14} />
            </span>
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Mes matières et classes affectées
              </h2>
              <p className="text-xs text-gray-500">
                {donnees?.enseignements.length ?? 0} affectation(s)
              </p>
            </div>
          </div>

          <div className="p-3">
            {chargement ? (
              <p className="py-3 text-center text-sm text-gray-500">
                Chargement des enseignements...
              </p>
            ) : donnees?.enseignements.length ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {donnees.enseignements.map((enseignement) => (
                  <div
                    key={enseignement.id}
                    className="rounded-lg border border-gray-200 bg-gray-50 p-3"
                  >
                    <p className="text-sm font-semibold text-gray-900">
                      {enseignement.matiere.nom}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {enseignement.classe.nom} — {enseignement.classe.niveau}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-lg bg-gray-50 p-4 text-center text-xs text-gray-500">
                Aucun enseignement ne vous est affecté pour cette année
                scolaire.
              </p>
            )}
          </div>
        </section>

        {/* LISTE DES COURS */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-gray-100 p-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Historique de mes cours
              </h2>
              <p className="text-xs text-gray-500">
                Consultez et gérez les cours enregistrés.
              </p>
            </div>
          </div>

          <div className="border-b border-gray-100 p-3">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher par matière, classe ou titre..."
                aria-label="Rechercher un cours"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
          </div>

          {chargement ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Chargement des cours...
            </div>
          ) : coursFiltres.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <BookOpen size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-800">
                {recherche
                  ? "Aucun cours correspondant à votre recherche."
                  : "Aucun cours enregistré."}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Enregistrez votre premier cours avec le bouton Nouveau cours.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {coursFiltres.map((cours, index) => (
                <article
                  key={cours.id}
                  className="anim-apparition p-3 transition hover:bg-[#FFFBE0]"
                  style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#FFE55C] px-2.5 py-0.5 text-xs font-bold text-gray-900">
                          {cours.enseignement.matiere.nom}
                        </span>
                        <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                          {cours.enseignement.classe.nom}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-gray-900">
                        {cours.titre || "Cours sans titre"}
                      </h3>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={13} />
                          {datePourAffichage(cours.dateCours)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <GraduationCap size={13} />
                          {cours.enseignement.classe.niveau}
                        </span>
                      </div>

                      {cours.contenu && (
                        <div className="mt-2 rounded-lg bg-gray-50 p-2.5">
                          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                            <FileText size={13} />
                            Contenu du cours
                          </p>
                          <p className="whitespace-pre-wrap text-xs leading-5 text-gray-600">
                            {cours.contenu}
                          </p>
                        </div>
                      )}

                      {cours.remarque && (
                        <p className="mt-2 text-xs text-gray-500">
                          <span className="font-semibold">Remarque :</span>{" "}
                          {cours.remarque}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <BoutonEau
                        variante="icone"
                        title="Modifier"
                        aria-label="Modifier le cours"
                        onClick={() => ouvrirModification(cours)}
                        delai={250}
                      >
                        <Pencil size={14} />
                      </BoutonEau>
                      <BoutonEau
                        variante="icone"
                        title="Supprimer"
                        aria-label="Supprimer le cours"
                        onClick={() => demanderSuppression(cours)}
                        delai={250}
                      >
                        <Trash2 size={14} />
                      </BoutonEau>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!chargement && (
            <div className="border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
              {coursFiltres.length} cours affiché(s)
            </div>
          )}
        </section>
      </div>

      {/* MODALE AJOUT / MODIFICATION */}
      {modalOuvert && (
        <ModalFlottant
          onFermer={fermerModal}
          bloque={enregistrement}
          largeur="max-w-md"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2
                id="titre-modal-cours"
                className="text-sm font-extrabold text-gray-900"
              >
                {coursEnModification ? "Modifier le cours" : "Nouveau cours"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Informations du cours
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
            onSubmit={enregistrerCours}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {erreur && (
                <div className="rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-xs text-gray-700">
                  {erreur}
                </div>
              )}

              <div>
                <label
                  htmlFor="select-enseignement"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Matière et classe *
                </label>
                <select
                  id="select-enseignement"
                  value={formulaire.enseignementId}
                  onChange={(e) =>
                    modifierChamp("enseignementId", e.target.value)
                  }
                  required
                  disabled={Boolean(coursEnModification)}
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs disabled:bg-gray-100"
                >
                  <option value="">Sélectionner un enseignement</option>
                  {donnees?.enseignements.map((enseignement) => (
                    <option key={enseignement.id} value={enseignement.id}>
                      {enseignement.matiere.nom} — {enseignement.classe.nom}
                    </option>
                  ))}
                </select>
                {coursEnModification && (
                  <p className="mt-1 text-[10px] text-gray-500">
                    Matière et classe non modifiables.
                  </p>
                )}
              </div>

              <Champ
                id="date-cours"
                label="Date du cours *"
                type="date"
                valeur={formulaire.dateCours}
                changement={(v) => modifierChamp("dateCours", v)}
                requis
              />

              <Champ
                id="titre-cours"
                label="Titre du cours"
                valeur={formulaire.titre}
                changement={(v) => modifierChamp("titre", v)}
                placeholder="Ex : Introduction à l'informatique"
              />

              <div>
                <label
                  htmlFor="contenu-cours"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Contenu du cours
                </label>
                <textarea
                  id="contenu-cours"
                  value={formulaire.contenu}
                  onChange={(e) => modifierChamp("contenu", e.target.value)}
                  rows={2}
                  placeholder="Notions enseignées, chapitres, activités..."
                  className="champ w-full resize-y rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label
                  htmlFor="remarque-cours"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Remarque
                </label>
                <textarea
                  id="remarque-cours"
                  value={formulaire.remarque}
                  onChange={(e) => modifierChamp("remarque", e.target.value)}
                  rows={2}
                  placeholder="Remarque facultative..."
                  className="champ w-full resize-y rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
              <BoutonEau
                onClick={fermerModal}
                disabled={enregistrement}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau
                type="submit"
                variante="principal"
                disabled={enregistrement || !donnees?.enseignements.length}
              >
                {enregistrement ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  <>
                    <Plus size={14} />
                    {coursEnModification ? "Modifier" : "Enregistrer"}
                  </>
                )}
              </BoutonEau>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* MODALE CONFIRMATION SUPPRESSION */}
      {coursASupprimer && (
        <ModalFlottant
          onFermer={() => setCoursASupprimer(null)}
          bloque={suppressionEnCours}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2 className="text-sm font-extrabold text-gray-900">
              Supprimer ce cours ?
            </h2>
            <button
              type="button"
              onClick={() => setCoursASupprimer(null)}
              disabled={suppressionEnCours}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-900">
                  {coursASupprimer.titre ||
                    coursASupprimer.enseignement.matiere.nom}
                </p>
                <p className="mt-1 text-xs leading-5 text-gray-600">
                  Cette action est irréversible. Le cours sera définitivement
                  supprimé.
                </p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              onClick={() => setCoursASupprimer(null)}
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
                  <RefreshCw size={13} className="animate-spin" />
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

      {/* MODALE MESSAGE INFO */}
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
          <div className="flex shrink-0 justify-end border-t border-gray-100 bg-gray-50 px-4 py-2.5">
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

      {/* STYLES */}
      <style jsx global>{`
        .btn-eau {
          position: relative;
          overflow: hidden;
          isolation: isolate;
          cursor: pointer;
          transition: transform 0.15s ease, box-shadow 0.2s ease,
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
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
        }
        .champ {
          outline: none;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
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
      `}</style>
    </main>
  );
}