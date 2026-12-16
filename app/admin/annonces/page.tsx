
"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode, type FormEvent } from "react";
import {
  Plus,
  Search,
  Megaphone,
  CalendarDays,
  Pencil,
  Trash2,
  Archive,
  Send,
  X,
  Loader2,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  Save,
  RefreshCw,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* TYPES                                                                      */
/* -------------------------------------------------------------------------- */

type Annonce = {
  id: number;
  titre: string;
  contenu: string;
  statut: string;
  createdAt: string;
  updatedAt?: string;
  anneeScolaire?: {
    id: number;
    libelle: string;
  } | null;
};

type ActionType = "publier" | "archiver" | "supprimer";
type ModalType = "creer" | "modifier" | "confirmation" | null;

type Confirmation = {
  type: ActionType;
  annonce: Annonce;
};

/* -------------------------------------------------------------------------- */
/* BOUTON AVEC ANIMATION JAUNE                                                */
/* -------------------------------------------------------------------------- */

function BoutonAnime({
  children,
  onClick,
  variant = "primary",
  disabled = false,
  type = "button",
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
  type?: "button" | "submit";
  className?: string;
}) {
  const [animation, setAnimation] = useState(false);

  const couleurs = {
    primary: "border-[#F2C94C] bg-[#F2C94C] text-[#404040]",
    secondary: "border-[#D1D5DB] bg-white text-[#404040]",
    ghost: "border-transparent bg-transparent text-[#555555]",
  };

  function cliquer() {
    if (disabled || animation) return;

    setAnimation(true);

    if (type === "button") {
      window.setTimeout(() => {
        setAnimation(false);
        onClick?.();
      }, 420);
    } else {
      onClick?.();
      window.setTimeout(() => setAnimation(false), 420);
    }
  }

  return (
    <button
      type={type}
      disabled={disabled || animation}
      onClick={cliquer}
      className={`relative isolate inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 ${couleurs[variant]} ${className}`}
    >
      <span
        className={`absolute inset-0 z-0 origin-bottom bg-[#F2C94C] transition-transform duration-[420ms] ease-out ${
          animation ? "scale-y-100" : "scale-y-0"
        }`}
      />

      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* MODALE                                                                     */
/* -------------------------------------------------------------------------- */

function Modal({
  titre,
  children,
  fermer,
  largeur = "max-w-lg",
  fermerAutorise = true,
}: {
  titre: string;
  children: ReactNode;
  fermer: () => void;
  largeur?: string;
  fermerAutorise?: boolean;
}) {
  useEffect(() => {
    function gererTouche(event: KeyboardEvent) {
      if (event.key === "Escape" && fermerAutorise) {
        fermer();
      }
    }

    window.addEventListener("keydown", gererTouche);
    return () => window.removeEventListener("keydown", gererTouche);
  }, [fermer, fermerAutorise]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-3 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && fermerAutorise) {
          fermer();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        className={`my-auto w-full ${largeur} overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xl`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-[#E5E7EB] px-4 py-3">
          <h2 className="text-sm font-bold text-[#404040]">{titre}</h2>

          <button
            type="button"
            onClick={fermer}
            disabled={!fermerAutorise}
            aria-label="Fermer"
            className="rounded-md p-1.5 text-[#777777] transition hover:bg-[#F1F2F4] hover:text-[#404040] disabled:opacity-50"
          >
            <X size={17} />
          </button>
        </header>

        <div className="max-h-[75vh] overflow-y-auto p-4">
          {children}
        </div>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* PAGE PRINCIPALE                                                            */
/* -------------------------------------------------------------------------- */

export default function AnnoncesPage() {
  const [annonces, setAnnonces] = useState<Annonce[]>([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("tous");
  const [rechargement, setRechargement] = useState(0);

  const [modal, setModal] = useState<ModalType>(null);
  const [annonceSelectionnee, setAnnonceSelectionnee] =
    useState<Annonce | null>(null);
  const [confirmation, setConfirmation] =
    useState<Confirmation | null>(null);

  const [titre, setTitre] = useState("");
  const [contenu, setContenu] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  /* ---------------------------------------------------------------------- */
  /* CHARGEMENT DES ANNONCES                                                */
  /* ---------------------------------------------------------------------- */

  const chargerAnnonces = useCallback(async () => {
    try {
      setChargement(true);
      setErreur("");

      const response = await fetch("/api/admin/annonces", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de charger les annonces."
        );
      }

      setAnnonces(
        Array.isArray(data) ? data : Array.isArray(data.annonces) ? data.annonces : []
      );
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    chargerAnnonces();
  }, [chargerAnnonces, rechargement]);

  /* ---------------------------------------------------------------------- */
  /* STATISTIQUES                                                           */
  /* ---------------------------------------------------------------------- */

  const statistiques = useMemo(() => ({
    total: annonces.length,
    brouillons: annonces.filter(
      (a) => a.statut?.toLowerCase() === "brouillon"
    ).length,
    publiees: annonces.filter(
      (a) => a.statut?.toLowerCase() === "publiee"
    ).length,
    archivees: annonces.filter(
      (a) => a.statut?.toLowerCase() === "archivee"
    ).length,
  }), [annonces]);

  /* ---------------------------------------------------------------------- */
  /* RECHERCHE ET FILTRES                                                   */
  /* ---------------------------------------------------------------------- */

  const annoncesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return annonces.filter((annonce) => {
      const rechercheOK =
        annonce.titre.toLowerCase().includes(terme) ||
        annonce.contenu.toLowerCase().includes(terme);

      const statutOK =
        filtre === "tous" ||
        annonce.statut?.toLowerCase() === filtre.toLowerCase();

      return rechercheOK && statutOK;
    });
  }, [annonces, recherche, filtre]);

  /* ---------------------------------------------------------------------- */
  /* OUVERTURE DES MODALES                                                  */
  /* ---------------------------------------------------------------------- */

  function ouvrirCreation() {
    setTitre("");
    setContenu("");
    setAnnonceSelectionnee(null);
    setErreur("");
    setModal("creer");
  }

  function ouvrirModification(annonce: Annonce) {
    setAnnonceSelectionnee(annonce);
    setTitre(annonce.titre);
    setContenu(annonce.contenu);
    setErreur("");
    setModal("modifier");
  }

  function demanderConfirmation(type: ActionType, annonce: Annonce) {
    setConfirmation({ type, annonce });
    setErreur("");
    setModal("confirmation");
  }

  function fermerModal() {
    if (enregistrement) return;

    setModal(null);
    setAnnonceSelectionnee(null);
    setConfirmation(null);
    setErreur("");
  }

  /* ---------------------------------------------------------------------- */
  /* CRÉATION ET MODIFICATION                                               */
  /* ---------------------------------------------------------------------- */

  async function enregistrerAnnonce(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!titre.trim() || !contenu.trim()) {
      setErreur("Veuillez remplir le titre et le contenu.");
      return;
    }

    try {
      setEnregistrement(true);
      setErreur("");

      const modification = modal === "modifier";

      if (modification && !annonceSelectionnee) {
        throw new Error("Aucune annonce sélectionnée pour la modification.");
      }

      const response = await fetch(
        modification
          ? `/api/admin/annonces/${annonceSelectionnee!.id}`
          : "/api/admin/annonces",
        {
          method: modification ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            modification
              ? {
                  action: "modifier",
                  titre: titre.trim(),
                  contenu: contenu.trim(),
                }
              : {
                  titre: titre.trim(),
                  contenu: contenu.trim(),
                }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Enregistrement impossible.");
      }

      setModal(null);
      setAnnonceSelectionnee(null);
      setMessage(
        modification
          ? "Annonce modifiée avec succès."
          : "Annonce créée avec succès."
      );

      await chargerAnnonces();
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* PUBLICATION, ARCHIVAGE ET SUPPRESSION                                  */
  /* ---------------------------------------------------------------------- */

  async function executerAction() {
    if (!confirmation) return;

    const { type, annonce } = confirmation;

    try {
      setEnregistrement(true);
      setErreur("");

      const response =
        type === "supprimer"
          ? await fetch(`/api/admin/annonces/${annonce.id}`, {
              method: "DELETE",
            })
          : await fetch(`/api/admin/annonces/${annonce.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: type }),
            });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Cette opération a échoué.");
      }

      let succes = "Opération effectuée avec succès.";

      if (type === "publier") {
        succes = "Annonce publiée avec succès.";

        if (data.emailsEnvoyes !== undefined) {
          succes += ` Emails envoyés : ${data.emailsEnvoyes}.`;
        }

        if (data.emailsEchoues !== undefined) {
          succes += ` Échecs : ${data.emailsEchoues}.`;
        }
      } else if (type === "archiver") {
        succes = "Annonce archivée avec succès.";
      } else {
        succes = "Annonce supprimée avec succès.";
      }

      setConfirmation(null);
      setModal(null);
      setMessage(succes);

      await chargerAnnonces();
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* UTILITAIRES D'AFFICHAGE                                                */
  /* ---------------------------------------------------------------------- */

  function statutStyle(statut: string) {
    switch (statut?.toLowerCase()) {
      case "publiee":
        return "border-[#E5D69E] bg-[#FFF1BF] text-[#555555]";
      case "archivee":
        return "border-[#D1D5DB] bg-[#E5E7EB] text-[#555555]";
      default:
        return "border-[#D1D5DB] bg-[#F1F2F4] text-[#555555]";
    }
  }

  function dateFormatee(date: string) {
    const valeur = new Date(date);

    if (Number.isNaN(valeur.getTime())) return "Date inconnue";

    return valeur.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const champ =
    "h-8 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-xs text-[#404040] outline-none transition focus:border-[#D6B83F] focus:ring-2 focus:ring-[#F2C94C]/20";

  /* ---------------------------------------------------------------------- */
  /* AFFICHAGE                                                              */
  /* ---------------------------------------------------------------------- */

  return (
    <main className="min-h-screen bg-[#F1F2F4] px-3 py-3 sm:px-4">
      <div className="mx-auto max-w-6xl space-y-3">

        {/* EN-TÊTE */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E0E1E3] bg-white px-3 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF1BF] text-[#555555]">
              <Megaphone size={18} />
            </div>

            <div>
              <h1 className="text-base font-bold leading-tight text-[#404040]">
                Annonces
              </h1>
              <p className="mt-0.5 text-[11px] text-[#777777]">
                Gestion des communications de l'établissement
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BoutonAnime
              variant="secondary"
              onClick={() => setRechargement((n) => n + 1)}
              disabled={chargement}
            >
              <RefreshCw
                size={13}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonAnime>

            <BoutonAnime onClick={ouvrirCreation}>
              <Plus size={14} />
              Nouvelle annonce
            </BoutonAnime>
          </div>
        </header>

        {/* STATISTIQUES */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            {
              label: "Total",
              valeur: statistiques.total,
              icone: <FileText size={16} />,
            },
            {
              label: "Brouillons",
              valeur: statistiques.brouillons,
              icone: <Clock size={16} />,
            },
            {
              label: "Publiées",
              valeur: statistiques.publiees,
              icone: <CheckCircle2 size={16} />,
            },
            {
              label: "Archivées",
              valeur: statistiques.archivees,
              icone: <Archive size={16} />,
            },
          ].map((stat) => (
            <article
              key={stat.label}
              className="flex items-center gap-2.5 rounded-lg border border-[#E0E1E3] bg-white px-3 py-2.5 transition hover:shadow-sm"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FFF1BF] text-[#555555]">
                {stat.icone}
              </div>

              <div className="min-w-0">
                <p className="text-[10px] text-[#777777]">{stat.label}</p>
                <p className="text-lg font-bold leading-tight tabular-nums text-[#404040]">
                  {stat.valeur}
                </p>
              </div>
            </article>
          ))}
        </section>

        {/* MESSAGE DE SUCCÈS */}
        {message && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E5D69E] bg-[#FFF9E6] px-3 py-2 text-xs text-[#555555]">
            <span className="flex items-center gap-2">
              <CheckCircle2 size={14} />
              {message}
            </span>

            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Fermer le message"
              className="rounded-md p-1 text-[#777777] hover:bg-[#FFF1BF]"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* MESSAGE D'ERREUR */}
        {erreur && !modal && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#555555]"
          >
            <AlertCircle size={14} />
            <span>{erreur}</span>
            <button
              type="button"
              onClick={() => setErreur("")}
              className="ml-auto rounded-md p-1 hover:bg-[#F1F2F4]"
              aria-label="Fermer"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* LISTE DES ANNONCES */}
        <section className="overflow-hidden rounded-lg border border-[#DADCE0] bg-white">
          <div className="flex flex-col gap-2 border-b border-[#E5E7EB] p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#404040]">
                Liste des annonces
              </h2>
              <p className="text-[10px] text-[#888888]">
                {annoncesFiltrees.length} résultat(s)
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#999999]"
                />
                <input
                  value={recherche}
                  onChange={(event) => setRecherche(event.target.value)}
                  placeholder="Rechercher une annonce..."
                  className="h-8 w-full rounded-md border border-[#D1D5DB] bg-white pl-8 pr-3 text-xs text-[#404040] outline-none transition focus:border-[#D6B83F] sm:w-56"
                />
              </div>

              <select
                value={filtre}
                onChange={(event) => setFiltre(event.target.value)}
                className="h-8 rounded-md border border-[#D1D5DB] bg-white px-2 text-xs text-[#404040] outline-none focus:border-[#D6B83F]"
              >
                <option value="tous">Tous les statuts</option>
                <option value="brouillon">Brouillons</option>
                <option value="publiee">Publiées</option>
                <option value="archivee">Archivées</option>
              </select>
            </div>
          </div>

          {chargement ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#777777]">
              <Loader2 size={16} className="animate-spin" />
              Chargement des annonces...
            </div>
          ) : annoncesFiltrees.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2F4] text-[#888888]">
                <Megaphone size={18} />
              </div>

              <p className="text-xs font-semibold text-[#555555]">
                Aucune annonce trouvée
              </p>

              <p className="mt-1 text-[11px] text-[#999999]">
                Crée une annonce ou modifie ta recherche.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left">
                <thead className="bg-[#F7F7F7]">
                  <tr className="text-[10px] font-semibold uppercase tracking-wide text-[#777777]">
                    <th className="px-3 py-2.5">Annonce</th>
                    <th className="px-3 py-2.5">Année scolaire</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Statut</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#EEEEEE]">
                  {annoncesFiltrees.map((annonce) => (
                    <tr
                      key={annonce.id}
                      className="transition-colors hover:bg-[#FFFCF2]"
                    >
                      <td className="max-w-[280px] px-3 py-2.5">
                        <p className="truncate text-xs font-semibold text-[#404040]">
                          {annonce.titre}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[10px] text-[#888888]">
                          {annonce.contenu}
                        </p>
                      </td>

                      <td className="px-3 py-2.5 text-[11px] text-[#666666]">
                        {annonce.anneeScolaire?.libelle || "—"}
                      </td>

                      <td className="whitespace-nowrap px-3 py-2.5 text-[11px] text-[#666666]">
                        <span className="flex items-center gap-1.5">
                          <CalendarDays size={12} />
                          {dateFormatee(annonce.createdAt)}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-semibold ${statutStyle(annonce.statut)}`}
                        >
                          {annonce.statut}
                        </span>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <BoutonAnime
                            variant="secondary"
                            onClick={() => ouvrirModification(annonce)}
                            className="px-2 py-1.5 text-[10px]"
                          >
                            <Pencil size={12} />
                            Modifier
                          </BoutonAnime>

                          {annonce.statut?.toLowerCase() === "brouillon" && (
                            <>
                              <BoutonAnime
                                variant="secondary"
                                onClick={() =>
                                  demanderConfirmation("publier", annonce)
                                }
                                className="px-2 py-1.5"
                              >
                                <Send size={12} />
                              </BoutonAnime>

                              <BoutonAnime
                                variant="secondary"
                                onClick={() =>
                                  demanderConfirmation("supprimer", annonce)
                                }
                                className="px-2 py-1.5"
                              >
                                <Trash2 size={12} />
                              </BoutonAnime>
                            </>
                          )}

                          {annonce.statut?.toLowerCase() === "publiee" && (
                            <BoutonAnime
                              variant="secondary"
                              onClick={() =>
                                demanderConfirmation("archiver", annonce)
                              }
                              className="px-2 py-1.5"
                            >
                              <Archive size={12} />
                            </BoutonAnime>
                          )}

                          {annonce.statut?.toLowerCase() === "archivee" && (
                            <span
                              title="Annonce archivée"
                              className="rounded-md border border-[#D1D5DB] bg-[#F1F2F4] p-1.5 text-[#777777]"
                            >
                              <Eye size={13} />
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-right text-[10px] text-[#999999]">
          AFAKA · Gestion des annonces
        </p>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* MODALE DE CRÉATION / MODIFICATION                                  */}
      {/* ------------------------------------------------------------------ */}

      {(modal === "creer" || modal === "modifier") && (
        <Modal
          titre={
            modal === "creer"
              ? "Nouvelle annonce"
              : "Modifier l'annonce"
          }
          fermer={fermerModal}
          fermerAutorise={!enregistrement}
        >
          <form onSubmit={enregistrerAnnonce} className="space-y-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#555555]">
                Titre de l'annonce
              </label>

              <input
                value={titre}
                onChange={(event) => setTitre(event.target.value)}
                placeholder="Saisir le titre..."
                maxLength={150}
                className="h-9 w-full rounded-md border border-[#D1D5DB] bg-white px-3 text-xs text-[#404040] outline-none transition focus:border-[#D6B83F] focus:ring-2 focus:ring-[#F2C94C]/20"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#555555]">
                Contenu
              </label>

              <textarea
                value={contenu}
                onChange={(event) => setContenu(event.target.value)}
                placeholder="Rédiger le contenu de l'annonce..."
                rows={5}
                className="w-full resize-y rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#404040] outline-none transition focus:border-[#D6B83F] focus:ring-2 focus:ring-[#F2C94C]/20"
                required
              />

              <p className="mt-1 text-right text-[10px] text-[#999999]">
                {contenu.length} caractères
              </p>
            </div>

            {erreur && (
              <p
                role="alert"
                className="flex items-center gap-1.5 rounded-md border border-[#D1D5DB] bg-[#F1F2F4] px-2.5 py-2 text-[11px] text-[#555555]"
              >
                <AlertCircle size={13} />
                {erreur}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-3">
              <BoutonAnime
                variant="secondary"
                onClick={fermerModal}
                disabled={enregistrement}
              >
                Annuler
              </BoutonAnime>

              <BoutonAnime type="submit" disabled={enregistrement}>
                {enregistrement ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : modal === "modifier" ? (
                  <Save size={13} />
                ) : (
                  <Plus size={13} />
                )}

                {modal === "modifier"
                  ? "Enregistrer"
                  : "Créer l'annonce"}
              </BoutonAnime>
            </div>
          </form>
        </Modal>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* MODALE DE CONFIRMATION                                             */}
      {/* ------------------------------------------------------------------ */}

      {modal === "confirmation" && confirmation && (
        <Modal
          titre={
            confirmation.type === "publier"
              ? "Publier l'annonce"
              : confirmation.type === "archiver"
                ? "Archiver l'annonce"
                : "Supprimer l'annonce"
          }
          fermer={fermerModal}
          largeur="max-w-sm"
          fermerAutorise={!enregistrement}
        >
          <div className="space-y-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF1BF] text-[#555555]">
              {confirmation.type === "publier" ? (
                <Send size={16} />
              ) : confirmation.type === "archiver" ? (
                <Archive size={16} />
              ) : (
                <Trash2 size={16} />
              )}
            </div>

            <p className="text-xs leading-relaxed text-[#555555]">
              {confirmation.type === "publier"
                ? "Voulez-vous vraiment publier cette annonce ?"
                : confirmation.type === "archiver"
                  ? "Voulez-vous vraiment archiver cette annonce ?"
                  : "Voulez-vous vraiment supprimer définitivement cette annonce ?"}
            </p>

            <div className="rounded-md border border-[#E5E7EB] bg-[#F7F7F7] px-3 py-2">
              <p className="text-xs font-semibold text-[#404040]">
                {confirmation.annonce.titre}
              </p>
            </div>

            {erreur && (
              <p
                role="alert"
                className="rounded-md bg-[#F1F2F4] px-2.5 py-2 text-[11px] text-[#555555]"
              >
                {erreur}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-3">
              <BoutonAnime
                variant="secondary"
                onClick={fermerModal}
                disabled={enregistrement}
              >
                Annuler
              </BoutonAnime>

              <BoutonAnime
                onClick={executerAction}
                disabled={enregistrement}
              >
                {enregistrement ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={13} />
                )}
                Confirmer
              </BoutonAnime>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
