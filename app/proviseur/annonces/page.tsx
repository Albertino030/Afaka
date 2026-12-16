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
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  X,
  Eye,
  Pencil,
  Send,
  Archive,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  FileText,
  Filter,
  MessageSquare,
  AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Role = "ADMIN" | "PROVISEUR" | "SURVEILLANT" | "PROFESSEUR";
type Statut = "BROUILLON" | "PUBLIEE" | "ARCHIVEE";

type Annonce = {
  id: string;
  titre: string;
  contenu: string;
  statut: Statut;
  publieeLe: string | null;
  createdAt: string;
  auteur: { id: string; nom: string; prenom: string };
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

type ConfirmationAction = {
  annonce: Annonce;
  action: "publier" | "archiver" | "supprimer";
};

/* -------------------------------------------------------------------------- */
/*  Modale flottante                                                          */
/* -------------------------------------------------------------------------- */

function ModalFlottant({
  children,
  onFermer,
  bloque = false,
  largeur = "max-w-xl",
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
/*  Bouton bouteille d'eau                                                    */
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
    clair:
      "rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800",
    sombre:
      "rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900",
    jaune:
      "rounded-lg border border-[#F2C800] bg-[#FFE55C] px-3 py-1.5 text-xs font-bold text-gray-900",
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
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function AnnoncesPage() {
  const [annonces, setAnnonces] = useState<Annonce[]>([]);
  const [role, setRole] = useState<Role | null>(null);
  const [sessionId, setSessionId] = useState("");

  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("TOUTES");

  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [annonceEnEdition, setAnnonceEnEdition] = useState<string | null>(null);
  const [annonceConsultee, setAnnonceConsultee] = useState<Annonce | null>(null);

  const [confirmationAction, setConfirmationAction] =
    useState<ConfirmationAction | null>(null);
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const [titre, setTitre] = useState("");
  const [contenu, setContenu] = useState("");

  const estProviseur = role === "PROVISEUR";

  const chargerAnnonces = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const response = await fetch("/api/proviseur/annonces", {
        method: "GET",
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Impossible de charger les annonces.");
      }
      setAnnonces(data.annonces || []);
      setRole(data.role);
      setSessionId(data.sessionId || "");
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerAnnonces();
  }, [chargerAnnonces]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (envoi) return;
      if (messageInfo) setMessageInfo(null);
      else if (confirmationAction) setConfirmationAction(null);
      else if (annonceConsultee) setAnnonceConsultee(null);
      else if (formulaireOuvert) fermerFormulaire();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    formulaireOuvert,
    annonceConsultee,
    confirmationAction,
    messageInfo,
    envoi,
  ]);

  function ouvrirCreation() {
    setTitre("");
    setContenu("");
    setAnnonceEnEdition(null);
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  function fermerFormulaire() {
    if (envoi) return;
    setFormulaireOuvert(false);
    setTitre("");
    setContenu("");
    setAnnonceEnEdition(null);
  }

  async function enregistrerAnnonce(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!titre.trim() || !contenu.trim()) {
      setErreur("Le titre et le contenu sont obligatoires.");
      return;
    }
    setEnvoi(true);
    setErreur("");
    setMessage("");
    try {
      const url = annonceEnEdition
        ? `/api/proviseur/annonces/${annonceEnEdition}`
        : "/api/proviseur/annonces";
      const response = await fetch(url, {
        method: annonceEnEdition ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          annonceEnEdition
            ? {
                action: "modifier",
                titre: titre.trim(),
                contenu: contenu.trim(),
              }
            : { titre: titre.trim(), contenu: contenu.trim() }
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Enregistrement impossible.");
      }

      fermerFormulaire();
      const texte = data.message || "Enregistrement effectué.";
      setMessage(texte);
      setMessageInfo({ type: "succes", texte });
      await chargerAnnonces();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnvoi(false);
    }
  }

  function commencerModification(annonce: Annonce) {
    setTitre(annonce.titre);
    setContenu(annonce.contenu);
    setAnnonceEnEdition(annonce.id);
    setErreur("");
    setMessage("");
    setAnnonceConsultee(null);
    setFormulaireOuvert(true);
  }

  function demanderAction(
    annonce: Annonce,
    action: "publier" | "archiver" | "supprimer"
  ) {
    setConfirmationAction({ annonce, action });
  }

  async function executerAction() {
    if (!confirmationAction || envoi) return;
    const { annonce, action } = confirmationAction;

    setEnvoi(true);
    setErreur("");
    setMessage("");

    try {
      if (action === "supprimer") {
        const response = await fetch(
          `/api/proviseur/annonces/${annonce.id}`,
          { method: "DELETE" }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Suppression impossible.");
        }
        setConfirmationAction(null);
        const texte = data.message || "Annonce supprimée.";
        setMessage(texte);
        setMessageInfo({ type: "succes", texte });
      } else {
        const response = await fetch(
          `/api/proviseur/annonces/${annonce.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Opération impossible.");
        }
        setConfirmationAction(null);
        const texte =
          action === "publier"
            ? `${data.message} ${data.utilisateursNotifies ?? 0} utilisateur(s) notifié(s), ${data.emailsEnvoyes ?? 0} e-mail(s) envoyé(s), ${data.emailsEchoues ?? 0} échec(s).`
            : data.message || "Annonce archivée.";
        setMessage(texte);
        setMessageInfo({ type: "succes", texte });
      }

      await chargerAnnonces();
    } catch (error) {
      setConfirmationAction(null);
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error ? error.message : "Une erreur est survenue.",
      });
    } finally {
      setEnvoi(false);
    }
  }

  const annoncesFiltrees = annonces.filter((annonce) => {
    const terme = recherche.toLowerCase();
    const correspondRecherche =
      annonce.titre.toLowerCase().includes(terme) ||
      annonce.contenu.toLowerCase().includes(terme) ||
      `${annonce.auteur.prenom} ${annonce.auteur.nom}`
        .toLowerCase()
        .includes(terme);
    const correspondStatut = filtre === "TOUTES" || annonce.statut === filtre;
    return correspondRecherche && correspondStatut;
  });

  const statistiques = {
    total: annonces.length,
    publiees: annonces.filter((a) => a.statut === "PUBLIEE").length,
    brouillons: annonces.filter((a) => a.statut === "BROUILLON").length,
  };

  function styleStatut(statut: Statut) {
    switch (statut) {
      case "PUBLIEE":
        return "bg-[#FFE55C] text-gray-900";
      case "BROUILLON":
        return "bg-gray-200 text-gray-700";
      case "ARCHIVEE":
        return "bg-gray-100 text-gray-500";
    }
  }

  function libelleStatut(statut: Statut) {
    switch (statut) {
      case "PUBLIEE":
        return "Publiée";
      case "BROUILLON":
        return "Brouillon";
      case "ARCHIVEE":
        return "Archivée";
    }
  }

  if (chargement) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto animate-spin text-[#F2C800]" size={28} />
          <p className="mt-2 text-xs text-gray-500">
            Chargement des annonces...
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-6xl space-y-3">
        {/* EN-TÊTE */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Annonces</h1>
            <p className="text-xs text-gray-700">
              {statistiques.total} annonce(s) · {statistiques.publiees}{" "}
              publiée(s) · {statistiques.brouillons} brouillon(s)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <BoutonEau
              variante="sombre"
              onClick={() => void chargerAnnonces()}
              disabled={chargement}
            >
              <RefreshCw
                size={12}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>

            {estProviseur && (
              <BoutonEau variante="jaune" onClick={ouvrirCreation}>
                <Plus size={14} /> Ajouter une annonce
              </BoutonEau>
            )}
          </div>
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

        {message && (
          <div
            role="status"
            className="anim-glisse flex items-start justify-between gap-3 rounded-lg border border-[#F2C800] bg-[#FFF6BF] px-3 py-2 text-sm text-gray-800"
          >
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <CheckCircle2 size={13} />
              </span>
              {message}
            </span>
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Fermer"
              className="text-gray-500 hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* KPI */}
        {estProviseur && (
          <section className="grid grid-cols-3 gap-2">
            <div className="carte-anim anim-apparition rounded-lg border border-gray-900 bg-gray-900 p-2.5 text-white">
              <p className="text-[10px] font-medium opacity-80">
                Total annonces
              </p>
              <p className="mt-0.5 text-lg font-extrabold">
                {statistiques.total}
              </p>
            </div>
            <div className="carte-anim anim-apparition rounded-lg border border-[#F2C800] bg-[#FFE55C] p-2.5">
              <p className="text-[10px] font-medium text-gray-700">Publiées</p>
              <p className="mt-0.5 text-lg font-extrabold text-gray-900">
                {statistiques.publiees}
              </p>
            </div>
            <div className="carte-anim anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
              <p className="text-[10px] font-medium text-gray-500">
                Brouillons
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-gray-900">
                {statistiques.brouillons}
              </p>
            </div>
          </section>
        )}

        {/* FILTRES */}
        <section className="anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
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
                placeholder="Rechercher une annonce..."
                className="champ pl-8"
              />
            </div>

            {estProviseur && (
              <div className="relative">
                <Filter
                  size={13}
                  className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <select
                  value={filtre}
                  onChange={(e) => setFiltre(e.target.value)}
                  className="champ appearance-none pl-7 pr-6"
                >
                  <option value="TOUTES">Tous les statuts</option>
                  <option value="BROUILLON">Brouillons</option>
                  <option value="PUBLIEE">Publiées</option>
                  <option value="ARCHIVEE">Archivées</option>
                </select>
              </div>
            )}
          </div>
        </section>

        {/* TABLEAU */}
        <section className="anim-apparition overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-3 py-2">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
              <Megaphone size={13} />
              {estProviseur ? "Liste des annonces" : "Annonces publiées"}
            </h2>
            <span className="text-[10px] text-gray-500">
              {annoncesFiltrees.length} résultat(s)
            </span>
          </div>

          {annoncesFiltrees.length === 0 ? (
            <div className="p-8 text-center">
              <FileText size={24} className="mx-auto mb-2 text-gray-300" />
              <p className="text-xs text-gray-500">Aucune annonce trouvée.</p>
              {estProviseur && (
                <p className="mt-1 text-[10px] text-gray-400">
                  Cliquez sur « Ajouter une annonce » pour commencer.
                </p>
              )}
            </div>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="bg-white">
                  <tr className="border-b border-gray-200 text-[10px] uppercase tracking-wide text-gray-500">
                    <th className="px-3 py-2.5 font-semibold">N°</th>
                    <th className="px-3 py-2.5 font-semibold">Titre</th>
                    <th className="px-3 py-2.5 font-semibold">Contenu</th>
                    <th className="px-3 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 font-semibold">Statut</th>
                    <th className="px-3 py-2.5 font-semibold">Auteur</th>
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {annoncesFiltrees.map((annonce, index) => {
                    const estAuteur =
                      estProviseur && annonce.auteur.id === sessionId;
                    return (
                      <tr
                        key={annonce.id}
                        className="anim-apparition text-xs transition hover:bg-[#FFFBE0]"
                      >
                        <td className="px-3 py-2 text-gray-500">
                          {index + 1}
                        </td>
                        <td className="max-w-[180px] px-3 py-2 font-semibold text-gray-900">
                          <p className="truncate">{annonce.titre}</p>
                        </td>
                        <td className="max-w-[250px] px-3 py-2 text-gray-600">
                          <p className="line-clamp-1">{annonce.contenu}</p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          {new Date(annonce.createdAt).toLocaleDateString(
                            "fr-FR"
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {estProviseur ? (
                            <span
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${styleStatut(
                                annonce.statut
                              )}`}
                            >
                              {libelleStatut(annonce.statut)}
                            </span>
                          ) : (
                            <span className="rounded-full bg-[#FFE55C] px-2 py-0.5 text-[10px] font-bold text-gray-900">
                              Publiée
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                          {annonce.auteur.prenom} {annonce.auteur.nom}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center justify-end gap-1">
                            <BoutonEau
                              variante="clair"
                              onClick={() => setAnnonceConsultee(annonce)}
                              title="Consulter l'annonce"
                              aria-label="Consulter l'annonce"
                            >
                              <Eye size={13} />
                            </BoutonEau>

                            {estAuteur && annonce.statut === "BROUILLON" && (
                              <>
                                <BoutonEau
                                  variante="clair"
                                  disabled={envoi}
                                  onClick={() =>
                                    commencerModification(annonce)
                                  }
                                  title="Modifier le brouillon"
                                  aria-label="Modifier le brouillon"
                                >
                                  <Pencil size={13} />
                                </BoutonEau>

                                <BoutonEau
                                  variante="jaune"
                                  disabled={envoi}
                                  onClick={() =>
                                    demanderAction(annonce, "publier")
                                  }
                                  title="Publier l'annonce"
                                  aria-label="Publier l'annonce"
                                >
                                  <Send size={13} />
                                </BoutonEau>

                                <BoutonEau
                                  variante="clair"
                                  disabled={envoi}
                                  onClick={() =>
                                    demanderAction(annonce, "supprimer")
                                  }
                                  title="Supprimer le brouillon"
                                  aria-label="Supprimer le brouillon"
                                  className="hover:border-gray-900 hover:bg-gray-900 hover:text-white"
                                >
                                  <Trash2 size={13} />
                                </BoutonEau>
                              </>
                            )}

                            {estAuteur && annonce.statut === "PUBLIEE" && (
                              <BoutonEau
                                variante="sombre"
                                disabled={envoi}
                                onClick={() =>
                                  demanderAction(annonce, "archiver")
                                }
                                title="Archiver l'annonce"
                                aria-label="Archiver l'annonce"
                              >
                                <Archive size={13} />
                              </BoutonEau>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* MODALE AJOUT / MODIFICATION */}
      {formulaireOuvert && (
        <ModalFlottant
          onFermer={fermerFormulaire}
          bloque={envoi}
          largeur="max-w-xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2
                id="titre-modal-annonce"
                className="text-sm font-extrabold text-gray-900"
              >
                {annonceEnEdition
                  ? "Modifier l'annonce"
                  : "Ajouter une annonce"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Les annonces publiées seront visibles par tous les utilisateurs.
              </p>
            </div>
            <button
              type="button"
              onClick={fermerFormulaire}
              disabled={envoi}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={enregistrerAnnonce}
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
                  Titre de l'annonce <span className="text-gray-900">*</span>
                </span>
                <input
                  type="text"
                  maxLength={200}
                  required
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder="Exemple : Réunion générale"
                  className="champ"
                />
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">
                  Contenu de l'annonce <span className="text-gray-900">*</span>
                </span>
                <textarea
                  rows={7}
                  required
                  value={contenu}
                  onChange={(e) => setContenu(e.target.value)}
                  placeholder="Écrivez le contenu de votre annonce..."
                  className="champ resize-y"
                />
              </label>
            </div>

            <div className="flex shrink-0 flex-wrap justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
              <BoutonEau
                variante="clair"
                onClick={fermerFormulaire}
                disabled={envoi}
              >
                Annuler
              </BoutonEau>

              <BoutonEau variante="jaune" type="submit" disabled={envoi}>
                {envoi ? (
                  <>
                    <Loader2 size={12} className="animate-spin" />
                    Enregistrement...
                  </>
                ) : annonceEnEdition ? (
                  "Enregistrer les modifications"
                ) : (
                  "Enregistrer le brouillon"
                )}
              </BoutonEau>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* MODALE CONSULTATION */}
      {annonceConsultee && (
        <ModalFlottant
          onFermer={() => setAnnonceConsultee(null)}
          largeur="max-w-xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2
              id="titre-modal-consultation"
              className="flex items-center gap-1.5 text-sm font-extrabold text-gray-900"
            >
              <MessageSquare size={14} /> Détails de l'annonce
            </h2>
            <button
              type="button"
              onClick={() => setAnnonceConsultee(null)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            <h3 className="text-base font-bold text-gray-900">
              {annonceConsultee.titre}
            </h3>

            <p className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-xs leading-6 text-gray-700">
              {annonceConsultee.contenu}
            </p>

            <div className="space-y-1 border-t border-gray-200 pt-3 text-[11px] text-gray-500">
              <p>
                <span className="font-semibold text-gray-700">Auteur :</span>{" "}
                {annonceConsultee.auteur.prenom} {annonceConsultee.auteur.nom}
              </p>
              <p>
                <span className="font-semibold text-gray-700">Date :</span>{" "}
                {new Date(annonceConsultee.createdAt).toLocaleString("fr-FR")}
              </p>
              {estProviseur && (
                <p>
                  <span className="font-semibold text-gray-700">Statut :</span>{" "}
                  <span
                    className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${styleStatut(
                      annonceConsultee.statut
                    )}`}
                  >
                    {libelleStatut(annonceConsultee.statut)}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 justify-end border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              variante="sombre"
              onClick={() => setAnnonceConsultee(null)}
            >
              Fermer
            </BoutonEau>
          </div>
        </ModalFlottant>
      )}

      {/* MODALE CONFIRMATION ACTION */}
      {confirmationAction && (
        <ModalFlottant
          onFermer={() => setConfirmationAction(null)}
          bloque={envoi}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2 className="text-sm font-extrabold text-gray-900">
              {confirmationAction.action === "publier"
                ? "Publier l'annonce ?"
                : confirmationAction.action === "archiver"
                ? "Archiver l'annonce ?"
                : "Supprimer l'annonce ?"}
            </h2>
            <button
              type="button"
              onClick={() => setConfirmationAction(null)}
              disabled={envoi}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-900">
                  {confirmationAction.annonce.titre}
                </p>
                <p className="mt-1 text-xs leading-5 text-gray-600">
                  {confirmationAction.action === "publier"
                    ? "L'annonce sera publiée pour tous les utilisateurs et des notifications seront envoyées."
                    : confirmationAction.action === "archiver"
                    ? "L'annonce ne sera plus visible par les utilisateurs mais restera conservée."
                    : "Cette action est irréversible. L'annonce sera définitivement supprimée."}
                </p>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <BoutonEau
              variante="clair"
              onClick={() => setConfirmationAction(null)}
              disabled={envoi}
            >
              Annuler
            </BoutonEau>
            <BoutonEau
              variante="jaune"
              onClick={() => void executerAction()}
              disabled={envoi}
            >
              {envoi ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  Traitement...
                </>
              ) : confirmationAction.action === "publier" ? (
                <>
                  <Send size={13} /> Publier
                </>
              ) : confirmationAction.action === "archiver" ? (
                <>
                  <Archive size={13} /> Archiver
                </>
              ) : (
                <>
                  <Trash2 size={13} /> Supprimer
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
              variante="jaune"
              onClick={() => setMessageInfo(null)}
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
        .carte-anim {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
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