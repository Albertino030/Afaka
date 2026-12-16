"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Plus,
  Search,
  Pencil,
  Power,
  RefreshCw,
  X,
  Users,
  GraduationCap,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Element = { id: string; nom?: string; prenom?: string };

type Enseignement = {
  id: string;
  professeurId: string;
  matiereId: string;
  classeId: string;
  actif: boolean;
  professeur: Element;
  matiere: Element;
  classe: Element;
};

type Option = { id: string; nom: string; prenom?: string };

type ConfirmationStatut = {
  enseignement: Enseignement;
  action: "activer" | "desactiver";
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

/* -------------------------------------------------------------------------- */
/*  Bouton bouteille d'eau                                                    */
/* -------------------------------------------------------------------------- */

type PropsBouton = React.ButtonHTMLAttributes<HTMLButtonElement> & {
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
/*  Utilitaires API                                                           */
/* -------------------------------------------------------------------------- */

function extraireListe<T>(data: unknown, cle: string): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === "object" && cle in data) {
    const valeur = (data as Record<string, unknown>)[cle];
    return Array.isArray(valeur) ? (valeur as T[]) : [];
  }
  return [];
}

async function lireReponse<T>(response: Response, cle: string): Promise<T[]> {
  const data: unknown = await response.json();
  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "message" in data &&
      typeof data.message === "string"
        ? data.message
        : "Une erreur est survenue.";
    throw new Error(message);
  }
  return extraireListe<T>(data, cle);
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function EnseignementsPage() {
  const [enseignements, setEnseignements] = useState<Enseignement[]>([]);
  const [professeurs, setProfesseurs] = useState<Option[]>([]);
  const [matieres, setMatieres] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);

  const [recherche, setRecherche] = useState("");
  const [statut, setStatut] = useState("tous");

  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [actionEnCours, setActionEnCours] = useState<string | null>(null);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [modalOuverte, setModalOuverte] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);

  const [professeurId, setProfesseurId] = useState("");
  const [matiereId, setMatiereId] = useState("");
  const [classeId, setClasseId] = useState("");

  const [confirmation, setConfirmation] = useState<ConfirmationStatut | null>(
    null
  );
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const query = new URLSearchParams({ recherche, statut });
      const [resEns, resProf, resMat, resClasses] = await Promise.all([
        fetch(`/api/proviseur/enseignements?${query.toString()}`, {
          cache: "no-store",
        }),
        fetch("/api/proviseur/professeurs", { cache: "no-store" }),
        fetch("/api/proviseur/matieres", { cache: "no-store" }),
        fetch("/api/proviseur/classes", { cache: "no-store" }),
      ]);

      const [
        listeEnseignements,
        listeProfesseurs,
        listeMatieres,
        listeClasses,
      ] = await Promise.all([
        lireReponse<Enseignement>(resEns, "enseignements"),
        lireReponse<Option>(resProf, "professeurs"),
        lireReponse<Option>(resMat, "matieres"),
        lireReponse<Option>(resClasses, "classes"),
      ]);

      setEnseignements(listeEnseignements);
      setProfesseurs(listeProfesseurs);
      setMatieres(listeMatieres);
      setClasses(listeClasses);
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Impossible de charger les données."
      );
    } finally {
      setChargement(false);
    }
  }, [recherche, statut]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void charger();
    }, 250);
    return () => clearTimeout(timer);
  }, [charger]);

  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      if (envoi || actionEnCours) return;
      if (messageInfo) setMessageInfo(null);
      else if (confirmation) setConfirmation(null);
      else if (modalOuverte) setModalOuverte(false);
    }
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [modalOuverte, confirmation, messageInfo, envoi, actionEnCours]);

  function ouvrirAjout() {
    setEditionId(null);
    setProfesseurId("");
    setMatiereId("");
    setClasseId("");
    setErreur("");
    setSucces("");
    setModalOuverte(true);
  }

  function ouvrirEdition(item: Enseignement) {
    setEditionId(item.id);
    setProfesseurId(item.professeurId);
    setMatiereId(item.matiereId);
    setClasseId(item.classeId);
    setErreur("");
    setSucces("");
    setModalOuverte(true);
  }

  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!professeurId || !matiereId || !classeId) {
      setErreur(
        "Veuillez sélectionner un professeur, une matière et une classe."
      );
      return;
    }
    setEnvoi(true);
    setErreur("");
    setSucces("");
    try {
      const url = editionId
        ? `/api/proviseur/enseignements/${editionId}`
        : "/api/proviseur/enseignements";
      const res = await fetch(url, {
        method: editionId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ professeurId, matiereId, classeId }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const message =
          data &&
          typeof data === "object" &&
          "message" in data &&
          typeof data.message === "string"
            ? data.message
            : "Enregistrement impossible.";
        throw new Error(message);
      }
      setModalOuverte(false);
      setSucces(
        editionId
          ? "Affectation modifiée avec succès."
          : "Affectation créée avec succès."
      );
      setMessageInfo({
        type: "succes",
        texte: editionId
          ? "Affectation modifiée avec succès."
          : "Affectation créée avec succès.",
      });
      await charger();
    } catch (e) {
      setErreur(
        e instanceof Error ? e.message : "Une erreur est survenue."
      );
    } finally {
      setEnvoi(false);
    }
  }

  function demanderChangementStatut(item: Enseignement) {
    setConfirmation({
      enseignement: item,
      action: item.actif ? "desactiver" : "activer",
    });
  }

  async function confirmerChangementStatut() {
    if (!confirmation || actionEnCours) return;
    const { enseignement, action } = confirmation;

    setActionEnCours(enseignement.id);
    setErreur("");
    setSucces("");
    try {
      const res = await fetch(
        `/api/proviseur/enseignements/${enseignement.id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ actif: !enseignement.actif }),
        }
      );
      const data: unknown = await res.json();
      if (!res.ok) {
        const message =
          data &&
          typeof data === "object" &&
          "message" in data &&
          typeof data.message === "string"
            ? data.message
            : "Opération impossible.";
        throw new Error(message);
      }

      setConfirmation(null);
      const texte = `Affectation ${
        action === "desactiver" ? "désactivée" : "activée"
      } avec succès.`;
      setSucces(texte);
      setMessageInfo({ type: "succes", texte });
      await charger();
    } catch (e) {
      setConfirmation(null);
      setErreur(
        e instanceof Error ? e.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          e instanceof Error ? e.message : "Une erreur est survenue.",
      });
    } finally {
      setActionEnCours(null);
    }
  }

  const actifs = enseignements.filter((e) => e.actif).length;
  const inactifs = enseignements.filter((e) => !e.actif).length;

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <BookOpen size={18} />
            </span>
            <div>
              <h1 className="text-lg font-extrabold">
                Gestion des enseignements
              </h1>
              <p className="text-xs text-gray-700">
                Affecter les professeurs aux matières et aux classes.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <BoutonEau
              onClick={() => void charger()}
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
              delai={300}
            >
              <Plus size={15} />
              Nouvelle affectation
            </BoutonEau>
          </div>
        </header>

        <section className="grid grid-cols-3 gap-3">
          <CarteStat
            titre="Total affiché"
            valeur={enseignements.length}
            variante="sombre"
          >
            <BookOpen size={15} />
          </CarteStat>
          <CarteStat titre="Actifs" valeur={actifs} variante="jaune">
            <Users size={15} />
          </CarteStat>
          <CarteStat titre="Inactifs" valeur={inactifs}>
            <GraduationCap size={15} />
          </CarteStat>
        </section>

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

        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white">
          <div className="flex flex-col gap-2 border-b border-gray-100 p-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un professeur, une matière..."
                aria-label="Rechercher un enseignement"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={statut}
              onChange={(e) => setStatut(e.target.value)}
              aria-label="Filtrer par statut"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs md:w-44"
            >
              <option value="tous">Tous les statuts</option>
              <option value="actifs">Actifs uniquement</option>
              <option value="inactifs">Inactifs uniquement</option>
            </select>
          </div>

          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-gray-50 text-xs text-gray-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">N°</th>
                  <th className="px-4 py-2.5 font-semibold">Professeur</th>
                  <th className="px-4 py-2.5 font-semibold">Matière</th>
                  <th className="px-4 py-2.5 font-semibold">Classe</th>
                  <th className="px-4 py-2.5 font-semibold">Statut</th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {chargement ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      Chargement des enseignements...
                    </td>
                  </tr>
                ) : enseignements.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-gray-500"
                    >
                      Aucun enseignement trouvé.
                    </td>
                  </tr>
                ) : (
                  enseignements.map((item, index) => (
                    <tr
                      key={item.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5 text-gray-500">
                        {index + 1}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                            {(
                              (item.professeur?.prenom?.charAt(0) ?? "") +
                              (item.professeur?.nom?.charAt(0) ?? "")
                            ).toUpperCase() || "?"}
                          </span>
                          <span className="font-semibold text-gray-900">
                            {[item.professeur?.prenom, item.professeur?.nom]
                              .filter(Boolean)
                              .join(" ") || "Professeur inconnu"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">
                        {item.matiere?.nom ?? "Matière inconnue"}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600">
                        {item.classe?.nom ?? "Classe inconnue"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.actif
                              ? "bg-[#FFE55C] text-gray-900"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {item.actif ? "Actif" : "Inactif"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1.5">
                          <BoutonEau
                            variante="icone"
                            title="Modifier"
                            aria-label="Modifier l'affectation"
                            onClick={() => ouvrirEdition(item)}
                            delai={250}
                          >
                            <Pencil size={15} />
                          </BoutonEau>
                          <BoutonEau
                            variante="icone"
                            title={item.actif ? "Désactiver" : "Activer"}
                            aria-label={
                              item.actif
                                ? "Désactiver l'affectation"
                                : "Activer l'affectation"
                            }
                            onClick={() => demanderChangementStatut(item)}
                            delai={250}
                          >
                            <Power size={15} />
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
            {enseignements.length} affectation(s) affichée(s)
          </div>
        </section>
      </div>

      {/* ---------------------- MODALE AJOUT / MODIFICATION ---------------------- */}
      {modalOuverte && (
        <ModalFlottant
          onFermer={() => setModalOuverte(false)}
          bloque={envoi}
          largeur="max-w-md"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2
                id="titre-modal-enseignement"
                className="text-sm font-extrabold text-gray-900"
              >
                {editionId
                  ? "Modifier l'affectation"
                  : "Nouvelle affectation"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Renseignez les trois champs obligatoires.
              </p>
            </div>
            <button
              type="button"
              disabled={envoi}
              onClick={() => setModalOuverte(false)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <form onSubmit={enregistrer} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <div>
                <label
                  htmlFor="select-professeur"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Professeur *
                </label>
                <select
                  id="select-professeur"
                  required
                  value={professeurId}
                  onChange={(e) => setProfesseurId(e.target.value)}
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Sélectionner un professeur</option>
                  {professeurs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {[p.prenom, p.nom].filter(Boolean).join(" ")}
                    </option>
                  ))}
                </select>
                {professeurs.length === 0 && (
                  <p className="mt-1 text-xs text-orange-600">
                    Aucun professeur chargé.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="select-matiere"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Matière *
                </label>
                <select
                  id="select-matiere"
                  required
                  value={matiereId}
                  onChange={(e) => setMatiereId(e.target.value)}
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Sélectionner une matière</option>
                  {matieres.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="select-classe"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Classe *
                </label>
                <select
                  id="select-classe"
                  required
                  value={classeId}
                  onChange={(e) => setClasseId(e.target.value)}
                  className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                >
                  <option value="">Sélectionner une classe</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </div>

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
                onClick={() => setModalOuverte(false)}
                disabled={envoi}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau type="submit" variante="principal" disabled={envoi}>
                {envoi ? "Enregistrement..." : "Enregistrer"}
              </BoutonEau>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* ---------------------- MODALE CONFIRMATION STATUT ---------------------- */}
      {confirmation && (
        <ModalFlottant
          onFermer={() => setConfirmation(null)}
          bloque={Boolean(actionEnCours)}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2 className="text-sm font-extrabold text-gray-900">
              {confirmation.action === "activer"
                ? "Activer cette affectation ?"
                : "Désactiver cette affectation ?"}
            </h2>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              disabled={Boolean(actionEnCours)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="p-4">
            <p className="text-xs leading-5 text-gray-600">
              {confirmation.action === "activer"
                ? "Cette affectation deviendra active et visible dans les emplois du temps."
                : "Cette affectation sera marquée inactive mais restera enregistrée."}
            </p>
            <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
              <p className="font-semibold text-gray-900">
                {[
                  confirmation.enseignement.professeur?.prenom,
                  confirmation.enseignement.professeur?.nom,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </p>
              <p className="text-gray-500">
                {confirmation.enseignement.matiere?.nom} ·{" "}
                {confirmation.enseignement.classe?.nom}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              onClick={() => setConfirmation(null)}
              disabled={Boolean(actionEnCours)}
              delai={250}
            >
              Annuler
            </BoutonEau>
            <BoutonEau
              variante="principal"
              onClick={() => void confirmerChangementStatut()}
              disabled={Boolean(actionEnCours)}
            >
              {actionEnCours ? "Traitement..." : "Confirmer"}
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
        .anim-apparition { animation: apparition 0.35s ease-out both; }
        .anim-glisse { animation: glisse 0.3s ease-out both; }
        .anim-fondu { animation: fondu 0.2s ease-out both; }
        .anim-pop { animation: pop 0.25s ease-out both; }
        .carte-anim { transition: transform 0.2s ease, box-shadow 0.2s ease; }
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
          .anim-apparition, .anim-glisse, .anim-fondu, .anim-pop { animation: none; }
          .btn-eau, .carte-anim { transition: none; }
          .btn-eau .eau-anime { animation-duration: 0.01s; }
          .btn-eau .eau-anime::before { animation: none; }
        }
        .scrollbar-hover { scrollbar-width: none; }
        .scrollbar-hover::-webkit-scrollbar { width: 0; height: 0; }
        .scrollbar-hover:hover {
          scrollbar-width: thin;
          scrollbar-color: #9ca3af transparent;
        }
        .scrollbar-hover:hover::-webkit-scrollbar { width: 8px; height: 8px; }
        .scrollbar-hover:hover::-webkit-scrollbar-track { background: transparent; }
        .scrollbar-hover:hover::-webkit-scrollbar-thumb {
          background: #9ca3af;
          border-radius: 9999px;
        }
      `}</style>
    </main>
  );
}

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