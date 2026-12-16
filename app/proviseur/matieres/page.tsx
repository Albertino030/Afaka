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
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Power,
  X,
  Check,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Filter,
  AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Matiere = {
  id: string;
  code: string | null;
  nom: string;
  description: string | null;
  actif: boolean;
  createdAt: string;
  updatedAt: string;
};

type FormulaireMatiere = {
  code: string;
  nom: string;
  description: string;
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

const formulaireInitial: FormulaireMatiere = {
  code: "",
  nom: "",
  description: "",
};

/* -------------------------------------------------------------------------- */
/*  Modale flottante                                                          */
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
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function MatieresPage() {
  const [matieres, setMatieres] = useState<Matiere[]>([]);
  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState("tous");

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [matiereModifiee, setMatiereModifiee] = useState<Matiere | null>(null);
  const [formulaire, setFormulaire] =
    useState<FormulaireMatiere>(formulaireInitial);

  const [matiereAction, setMatiereAction] = useState<Matiere | null>(null);
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const chargerMatieres = useCallback(async () => {
    try {
      setChargement(true);
      setErreur("");

      const params = new URLSearchParams();
      if (recherche.trim()) params.set("recherche", recherche.trim());
      params.set("statut", statut);

      const response = await fetch(
        `/api/proviseur/matieres?${params.toString()}`,
        { method: "GET", cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible de charger les matières.");
      }
      setMatieres(data);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, [recherche, statut]);

  useEffect(() => {
    void chargerMatieres();
  }, [chargerMatieres]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || actionEnCours) return;
      if (messageInfo) setMessageInfo(null);
      else if (matiereAction) setMatiereAction(null);
      else if (modalOuvert) fermerModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    modalOuvert,
    matiereAction,
    messageInfo,
    enregistrement,
    actionEnCours,
  ]);

  const statistiques = useMemo(() => {
    return {
      total: matieres.length,
      actives: matieres.filter((m) => m.actif).length,
      inactives: matieres.filter((m) => !m.actif).length,
    };
  }, [matieres]);

  function ouvrirAjout() {
    setMatiereModifiee(null);
    setFormulaire(formulaireInitial);
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function ouvrirModification(matiere: Matiere) {
    setMatiereModifiee(matiere);
    setFormulaire({
      code: matiere.code ?? "",
      nom: matiere.nom,
      description: matiere.description ?? "",
    });
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function fermerModal() {
    if (enregistrement) return;
    setModalOuvert(false);
    setMatiereModifiee(null);
    setFormulaire(formulaireInitial);
    setErreur("");
  }

  async function enregistrerMatiere(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      setEnregistrement(true);
      setErreur("");
      setSucces("");

      const url = matiereModifiee
        ? `/api/proviseur/matieres/${matiereModifiee.id}`
        : "/api/proviseur/matieres";

      const response = await fetch(url, {
        method: matiereModifiee ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formulaire),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur lors de l'enregistrement.");
      }

      const texte = data.message || "Enregistrement effectué.";
      setSucces(texte);
      setModalOuvert(false);
      setMatiereModifiee(null);
      setFormulaire(formulaireInitial);
      setMessageInfo({ type: "succes", texte });
      await chargerMatieres();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function confirmerDesactivation() {
    if (!matiereAction || actionEnCours) return;
    const matiere = matiereAction;

    try {
      setActionEnCours(matiere.id);
      setErreur("");
      setSucces("");

      const response = await fetch(`/api/proviseur/matieres/${matiere.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible de désactiver la matière.");
      }

      const texte = data.message || "Matière désactivée avec succès.";
      setSucces(texte);
      setMatiereAction(null);
      setMessageInfo({ type: "succes", texte });
      await chargerMatieres();
    } catch (error) {
      setMatiereAction(null);
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error
            ? error.message
            : "Impossible de désactiver la matière.",
      });
    } finally {
      setActionEnCours(null);
    }
  }

  async function reactiverMatiere(matiere: Matiere) {
    try {
      setActionEnCours(matiere.id);
      setErreur("");
      setSucces("");

      const response = await fetch(`/api/proviseur/matieres/${matiere.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: matiere.code ?? "",
          nom: matiere.nom,
          description: matiere.description ?? "",
          actif: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible de réactiver la matière.");
      }

      const texte = data.message || "Matière réactivée avec succès.";
      setSucces(texte);
      setMessageInfo({ type: "succes", texte });
      await chargerMatieres();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error
            ? error.message
            : "Impossible de réactiver la matière.",
      });
    } finally {
      setActionEnCours(null);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-6xl space-y-3">
        {/* EN-TÊTE */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Gestion des matières</h1>
            <p className="text-xs text-gray-700">
              {statistiques.total} matière(s) · {statistiques.actives} active(s)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => void chargerMatieres()}
              disabled={chargement}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-100 disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </button>
            <button
              type="button"
              onClick={ouvrirAjout}
              className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-gray-800"
            >
              <Plus size={14} /> Nouvelle matière
            </button>
          </div>
        </section>

        {/* ALERTES */}
        {erreur && !modalOuvert && (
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

        {/* KPI */}
        <section className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-gray-900 bg-gray-900 p-2.5 text-white">
            <p className="text-[10px] font-medium opacity-80">Total matières</p>
            <p className="mt-0.5 text-lg font-extrabold">
              {statistiques.total}
            </p>
          </div>
          <div className="rounded-lg border border-[#F2C800] bg-[#FFE55C] p-2.5">
            <p className="text-[10px] font-medium text-gray-700">Actives</p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {statistiques.actives}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-2.5">
            <p className="text-[10px] font-medium text-gray-500">Désactivées</p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {statistiques.inactives}
            </p>
          </div>
        </section>

        {/* FILTRES */}
        <section className="rounded-lg border border-gray-200 bg-white p-2.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher une matière..."
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
            <div className="relative">
              <Filter
                size={13}
                className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <select
                value={statut}
                onChange={(e) => setStatut(e.target.value)}
                className="champ appearance-none rounded-lg border border-gray-200 bg-white py-1.5 pl-7 pr-6 text-xs"
              >
                <option value="tous">Toutes</option>
                <option value="actif">Actives</option>
                <option value="inactif">Désactivées</option>
              </select>
            </div>
          </div>
        </section>

        {/* TABLEAU */}
        <section className="anim-apparition overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-3 py-2">
            <h2 className="text-xs font-bold text-gray-900">
              Liste des matières
            </h2>
            <span className="text-[10px] text-gray-500">
              {matieres.length} affichée(s)
            </span>
          </div>

          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead className="bg-white">
                <tr className="border-b border-gray-200 text-[10px] uppercase tracking-wide text-gray-500">
                  <th className="px-3 py-2.5 font-semibold">Code</th>
                  <th className="px-3 py-2.5 font-semibold">Matière</th>
                  <th className="px-3 py-2.5 font-semibold">Description</th>
                  <th className="px-3 py-2.5 font-semibold">Statut</th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {chargement ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-10 text-center text-xs text-gray-500"
                    >
                      <Loader2
                        size={20}
                        className="mx-auto mb-2 animate-spin text-[#F2C800]"
                      />
                      Chargement des matières...
                    </td>
                  </tr>
                ) : matieres.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-10 text-center text-xs text-gray-500"
                    >
                      <BookOpen
                        size={24}
                        className="mx-auto mb-2 text-gray-300"
                      />
                      Aucune matière trouvée.
                    </td>
                  </tr>
                ) : (
                  matieres.map((matiere) => (
                    <tr
                      key={matiere.id}
                      className="anim-apparition text-xs transition hover:bg-[#FFFBE0]"
                    >
                      <td className="px-3 py-2">
                        <span className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] text-gray-600">
                          {matiere.code || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-gray-900">
                          {matiere.nom}
                        </p>
                      </td>
                      <td className="max-w-xs px-3 py-2 text-gray-500">
                        <span className="line-clamp-1">
                          {matiere.description || "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            matiere.actif
                              ? "bg-[#FFE55C] text-gray-900"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {matiere.actif ? "Active" : "Désactivée"}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => ouvrirModification(matiere)}
                            title="Modifier"
                            disabled={actionEnCours === matiere.id}
                            className="rounded-md border border-gray-200 p-1.5 text-gray-600 hover:border-gray-900 hover:bg-gray-900 hover:text-white disabled:opacity-50"
                          >
                            <Pencil size={12} />
                          </button>
                          {matiere.actif ? (
                            <button
                              type="button"
                              onClick={() => setMatiereAction(matiere)}
                              title="Désactiver"
                              disabled={actionEnCours === matiere.id}
                              className="rounded-md border border-gray-200 p-1.5 text-gray-600 hover:border-gray-900 hover:bg-gray-900 hover:text-white disabled:opacity-50"
                            >
                              {actionEnCours === matiere.id ? (
                                <Loader2
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : (
                                <Power size={12} />
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void reactiverMatiere(matiere)}
                              title="Réactiver"
                              disabled={actionEnCours === matiere.id}
                              className="rounded-md border border-gray-200 p-1.5 text-gray-600 hover:border-gray-900 hover:bg-gray-900 hover:text-white disabled:opacity-50"
                            >
                              {actionEnCours === matiere.id ? (
                                <Loader2
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : (
                                <Check size={12} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
                id="titre-modal-matiere"
                className="text-sm font-extrabold text-gray-900"
              >
                {matiereModifiee ? "Modifier la matière" : "Nouvelle matière"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Complétez les informations.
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
            onSubmit={enregistrerMatiere}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              {erreur && (
                <div className="rounded-md bg-gray-100 px-2.5 py-1.5 text-xs text-gray-800">
                  {erreur}
                </div>
              )}

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">
                  Nom de la matière <span className="text-gray-900">*</span>
                </span>
                <input
                  required
                  maxLength={100}
                  value={formulaire.nom}
                  onChange={(e) =>
                    setFormulaire((a) => ({ ...a, nom: e.target.value }))
                  }
                  placeholder="Ex. : Mathématiques"
                  className="champ"
                />
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Code de la matière</span>
                <input
                  maxLength={30}
                  value={formulaire.code}
                  onChange={(e) =>
                    setFormulaire((a) => ({
                      ...a,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="Ex. : MATH"
                  className="champ uppercase"
                />
                <span className="mt-1 block text-[10px] text-gray-400">
                  Facultatif. Le code doit être unique.
                </span>
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Description</span>
                <textarea
                  rows={3}
                  value={formulaire.description}
                  onChange={(e) =>
                    setFormulaire((a) => ({
                      ...a,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Description de la matière..."
                  className="champ resize-none"
                />
              </label>
            </div>

            <div className="flex shrink-0 justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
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
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#F2C800] disabled:opacity-60"
              >
                {enregistrement ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Check size={12} />
                )}
                {matiereModifiee ? "Enregistrer" : "Créer"}
              </button>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* MODALE CONFIRMATION DÉSACTIVATION */}
      {matiereAction && (
        <ModalFlottant
          onFermer={() => setMatiereAction(null)}
          bloque={Boolean(actionEnCours)}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2
              id="titre-confirmation"
              className="text-sm font-extrabold text-gray-900"
            >
              Désactiver cette matière ?
            </h2>
            <button
              type="button"
              onClick={() => setMatiereAction(null)}
              disabled={Boolean(actionEnCours)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4">
            <p className="text-xs leading-5 text-gray-600">
              La matière{" "}
              <strong className="text-gray-900">{matiereAction.nom}</strong>{" "}
              sera désactivée. Les anciens enseignements associés seront
              conservés.
            </p>
          </div>

          <div className="flex justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setMatiereAction(null)}
              disabled={Boolean(actionEnCours)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => void confirmerDesactivation()}
              disabled={Boolean(actionEnCours)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {actionEnCours && (
                <Loader2 size={12} className="animate-spin" />
              )}
              Désactiver
            </button>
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
          <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setMessageInfo(null)}
              className="rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#F2C800]"
            >
              Fermer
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