"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import Link from "next/link";

import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  RefreshCw,
  Search,
  Users,
  UserX,
  LoaderCircle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Presence = {
  id: string;
  datePresence: string;
  statut: string;
  heureArrivee: string | null;
  heureDepart: string | null;
  latitude: number | null;
  longitude: number | null;
  precisionLocalisation: number | null;

  user: {
    id: string;
    nom: string;
    prenom: string;
    email: string;
    telephone: string | null;

    professeur: {
      specialite: string | null;
    } | null;
  };
};

type Reponse = {
  anneeScolaire: {
    id: string;
    libelle: string;
  } | null;

  presences: Presence[];

  message?: string;
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function heure(date: string | null) {
  if (!date) return "—";

  return new Date(date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dateLisible(date: string) {
  return new Date(date).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function statutLabel(statut: string) {
  const valeur = statut.toLowerCase();

  if (valeur.includes("present") || valeur.includes("présent")) {
    return "Présent";
  }

  if (valeur.includes("absent") || valeur.includes("absence")) {
    return "Absent";
  }

  if (valeur.includes("retard")) {
    return "En retard";
  }

  return statut || "Non défini";
}

function statutClasse(statut: string) {
  const valeur = statut.toLowerCase();

  if (valeur.includes("present") || valeur.includes("présent")) {
    return "bg-[#FFE55C] text-gray-900 ring-[#F2C800]";
  }

  if (valeur.includes("absent") || valeur.includes("absence")) {
    return "bg-gray-200 text-gray-600 ring-gray-300";
  }

  if (valeur.includes("retard")) {
    return "bg-[#FFF6BF] text-gray-900 ring-[#F2C800]";
  }

  return "bg-gray-100 text-gray-600 ring-gray-200";
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau » : se remplit de jaune poussin au clic          */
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
        if (delai > 0) {
          setTimeout(() => onClick(evenement), delai);
        } else {
          onClick(evenement);
        }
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

export default function PresencesProviseurPage() {
  const [donnees, setDonnees] = useState<Reponse | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [dateFiltre, setDateFiltre] = useState("");

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const response = await fetch("/api/proviseur/presences", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Chargement impossible.");
      }

      setDonnees(data);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const presencesFiltrees = useMemo(() => {
    const liste = donnees?.presences ?? [];
    const terme = recherche.trim().toLowerCase();

    return liste.filter((presence) => {
      const nom = `${presence.user.prenom} ${presence.user.nom}`.toLowerCase();
      const email = presence.user.email.toLowerCase();

      const correspondRecherche =
        !terme || nom.includes(terme) || email.includes(terme);

      const jour = new Date(presence.datePresence).toISOString().slice(0, 10);
      const correspondDate = !dateFiltre || jour === dateFiltre;

      return correspondRecherche && correspondDate;
    });
  }, [donnees, recherche, dateFiltre]);

  const nombreAvecArrivee = presencesFiltrees.filter((p) =>
    Boolean(p.heureArrivee)
  ).length;
  const nombreSansArrivee = presencesFiltrees.filter(
    (p) => !p.heureArrivee
  ).length;
  const nombreAvecPosition = presencesFiltrees.filter(
    (p) => p.latitude !== null && p.longitude !== null
  ).length;

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* ------------------------------ En-tête ------------------------------ */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <Users size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">
                  Présence des professeurs
                </h1>
                {donnees?.anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {donnees.anneeScolaire.libelle}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Suivez les présences, les horaires et les localisations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BoutonEau
              onClick={() => void charger()}
              disabled={chargement}
            >
              <RefreshCw
                size={14}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>

            <Link
              href="/proviseur"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-900 bg-white px-3 py-1.5 text-xs font-bold text-gray-900 transition hover:bg-[#FFF6BF]"
            >
              <ArrowLeft size={14} />
              Retour
            </Link>
          </div>
        </header>

        {/* ------------------------------ Messages ------------------------------ */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
              <AlertCircle size={14} />
            </span>
            <div>
              <p className="font-bold text-gray-900">
                Impossible de charger les présences
              </p>
              <p className="mt-0.5 text-xs text-gray-600">{erreur}</p>
            </div>
          </div>
        )}

        {/* ------------------------------ Chargement ------------------------------ */}
        {chargement ? (
          <div className="anim-apparition flex min-h-[260px] items-center justify-center rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 text-sm font-medium text-gray-500">
              <LoaderCircle size={22} className="animate-spin" />
              Chargement des présences...
            </div>
          </div>
        ) : !donnees?.anneeScolaire ? (
          <div className="anim-glisse rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-4 text-gray-900">
            <p className="text-sm font-bold">Aucune année scolaire active</p>
            <p className="mt-1 text-xs">
              {donnees?.message || "Veuillez activer une année scolaire."}
            </p>
          </div>
        ) : (
          <>
            {/* ------------------------------ Chiffres ------------------------------ */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <CarteStat
                titre="Déclarations"
                valeur={presencesFiltrees.length}
                variante="sombre"
              >
                <Users size={15} />
              </CarteStat>

              <CarteStat
                titre="Arrivées"
                valeur={nombreAvecArrivee}
                variante="jaune"
              >
                <CheckCircle2 size={15} />
              </CarteStat>

              <CarteStat titre="Sans arrivée" valeur={nombreSansArrivee}>
                <UserX size={15} />
              </CarteStat>

              <CarteStat titre="Localisations" valeur={nombreAvecPosition}>
                <MapPin size={15} />
              </CarteStat>
            </section>

            {/* ------------------------------ Filtres ------------------------------ */}
            <section className="anim-apparition rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="border-b border-gray-100 p-3">
                <h2 className="text-sm font-bold text-gray-900">
                  Rechercher une présence
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Filtrez les déclarations par professeur ou par date.
                </p>
              </div>

              <div className="grid gap-2 p-3 md:grid-cols-[1fr_200px]">
                <label className="relative block">
                  <Search
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    value={recherche}
                    onChange={(event) => setRecherche(event.target.value)}
                    placeholder="Rechercher un professeur ou un e-mail..."
                    aria-label="Rechercher une présence"
                    className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
                  />
                </label>

                <input
                  type="date"
                  value={dateFiltre}
                  onChange={(event) => setDateFiltre(event.target.value)}
                  aria-label="Filtrer par date"
                  className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-3 py-2 text-xs text-gray-500">
                <p>{presencesFiltrees.length} déclaration(s) affichée(s).</p>
                {(recherche || dateFiltre) && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecherche("");
                      setDateFiltre("");
                    }}
                    className="font-semibold text-gray-800 hover:text-gray-900"
                  >
                    Réinitialiser les filtres
                  </button>
                )}
              </div>
            </section>

            {/* ------------------------------ Tableau ------------------------------ */}
            <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
              <div className="flex flex-col gap-2 border-b border-gray-100 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">
                    Historique des présences
                  </h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Consultez les déclarations enregistrées par les professeurs.
                  </p>
                </div>
                <div className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-600">
                  {presencesFiltrees.length} résultat(s)
                </div>
              </div>

              {presencesFiltrees.length === 0 ? (
                <div className="p-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFE55C] text-gray-900">
                    <CalendarDays size={22} />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-gray-900">
                    Aucune présence trouvée
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Aucune déclaration ne correspond aux filtres actuels.
                  </p>
                </div>
              ) : (
                <div className="scrollbar-hover overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs text-gray-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Professeur</th>
                        <th className="px-4 py-2.5 font-semibold">Date</th>
                        <th className="px-4 py-2.5 font-semibold">Arrivée</th>
                        <th className="px-4 py-2.5 font-semibold">Départ</th>
                        <th className="px-4 py-2.5 font-semibold">Statut</th>
                        <th className="px-4 py-2.5 font-semibold">Spécialité</th>
                        <th className="px-4 py-2.5 font-semibold">
                          Localisation
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold">
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {presencesFiltrees.map((presence, index) => (
                        <tr
                          key={presence.id}
                          className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                          style={{
                            animationDelay: `${Math.min(index, 10) * 30}ms`,
                          }}
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                                {`${presence.user.prenom.charAt(0)}${presence.user.nom.charAt(0)}`.toUpperCase()}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-gray-900">
                                  {presence.user.prenom} {presence.user.nom}
                                </p>
                                <p className="truncate text-xs text-gray-500">
                                  {presence.user.email}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-600">
                            {dateLisible(presence.datePresence)}
                          </td>

                          <td className="px-4 py-2.5">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFE55C] px-2.5 py-1.5 text-xs font-bold text-gray-900">
                              <Clock3 size={13} />
                              {heure(presence.heureArrivee)}
                            </span>
                          </td>

                          <td className="px-4 py-2.5">
                            {presence.heureDepart ? (
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2.5 py-1.5 text-xs font-bold text-gray-700">
                                <Clock3 size={13} />
                                {heure(presence.heureDepart)}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )}
                          </td>

                          <td className="px-4 py-2.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statutClasse(
                                presence.statut
                              )}`}
                            >
                              {statutLabel(presence.statut)}
                            </span>
                          </td>

                          <td className="px-4 py-2.5 text-xs text-gray-600">
                            {presence.user.professeur?.specialite || "—"}
                          </td>

                          <td className="px-4 py-2.5">
                            {presence.latitude !== null &&
                            presence.longitude !== null ? (
                              <div>
                                <a
                                  href={`https://www.google.com/maps?q=${presence.latitude},${presence.longitude}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-2.5 py-1.5 text-xs font-bold text-gray-800 transition hover:bg-[#FFE55C]"
                                >
                                  <MapPin size={13} />
                                  Voir la carte
                                </a>
                                {presence.precisionLocalisation !== null && (
                                  <p className="mt-1 text-xs text-gray-400">
                                    Précision :{" "}
                                    {Math.round(
                                      presence.precisionLocalisation
                                    )}{" "}
                                    m
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">
                                Non disponible
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-2.5 text-right">
                            <Link
                              href={`/proviseur/presences/${presence.id}`}
                              className="inline-flex rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900 transition hover:bg-[#FFE55C]"
                            >
                              Voir le détail
                            </Link>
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
      </div>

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
          0% {
            transform: translateY(140%);
            opacity: 1;
          }
          55% {
            transform: translateY(0);
            opacity: 1;
          }
          75% {
            transform: translateY(0);
            opacity: 1;
          }
          100% {
            transform: translateY(0);
            opacity: 0;
          }
        }

        @keyframes vague {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-40px);
          }
        }

        /* Animations simples */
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
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes glisse {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes fondu {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes pop {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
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

        /* Barre de défilement discrète */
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