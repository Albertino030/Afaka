"use client";

import {
  useCallback,
  useEffect,
  useState,
  Suspense,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import {
  CalendarDays,
  BookOpen,
  ClipboardCheck,
  FileChartColumn,
  RefreshCw,
  AlertTriangle,
  Loader2,
  Megaphone,
  GraduationCap,
  Users,
  Clock,
  ArrowUpRight,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type AnneeScolaire = {
  id: string;
  libelle: string;
  active: boolean;
  cloturee: boolean;
};

type Annonce = {
  id: string;
  titre: string;
  statut: string;
  createdAt: string;
  publieeLe: string | null;
};

type CoursJour = {
  id: string;
  heureDebut: string;
  heureFin: string;
  matiere: string;
  classe: string;
  salle: string | null;
};

type DashboardProfesseur = {
  anneeScolaire: {
    id: string;
    libelle: string;
    dateDebut: string;
    dateFin: string;
  } | null;

  anneesScolaires: AnneeScolaire[];

  professeur: {
    id: string;
    nom: string;
    prenom: string;
    specialite: string | null;
  } | null;

  statistiques: {
    classes: number;
    matieres: number;
    eleves: number;
    cours: number;
    presencesAujourdhui: number;
    notesSaisies: number;
    absencesEnAttente: number;
    annonces: number;
  };

  coursAujourdhui: CoursJour[];
  annoncesRecentes: Annonce[];
};

type ErreurApi = {
  message?: string;
  code?: string;
  status?: number;
};

/* -------------------------------------------------------------------------- */
/*  Palette                                                                   */
/* -------------------------------------------------------------------------- */

const COULEURS = {
  jaune: "#FFE55C",
  grisFonce: "#1F2937",
  grisClair: "#D1D5DB",
  grisPale: "#E5E7EB",
};

const NB_LIGNES = 3;

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function nombre(value: number | undefined) {
  return new Intl.NumberFormat("fr-FR").format(value ?? 0);
}

function dateValide(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateCourte(value: string | null | undefined) {
  const date = dateValide(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function dateHeure(value: string | null | undefined) {
  const date = dateValide(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function heureCourte(value: string | null | undefined) {
  if (!value) return "—";
  if (value.includes("T")) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  }
  return value.slice(0, 5);
}

function libelleStatut(statut: string) {
  switch (statut) {
    case "PUBLIEE":
      return "Publiée";
    case "BROUILLON":
      return "Brouillon";
    default:
      return statut;
  }
}

/* -------------------------------------------------------------------------- */
/*  Anneau SVG                                                                */
/* -------------------------------------------------------------------------- */

type Segment = { label: string; valeur: number; couleur: string };

function Anneau({
  segments,
  centre,
}: {
  segments: Segment[];
  centre: string;
}) {
  const total = segments.reduce((somme, s) => somme + s.valeur, 0);

  const arcs = segments.reduce<
    { segment: Segment; pct: number; decalage: number }[]
  >((acc, segment) => {
    const pct = total > 0 ? (segment.valeur / total) * 100 : 0;
    const decalage = acc.reduce((somme, a) => somme + a.pct, 0);
    acc.push({ segment, pct, decalage });
    return acc;
  }, []);

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-24 w-24 shrink-0">
        <svg
          viewBox="0 0 42 42"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={centre}
        >
          <circle
            cx="21"
            cy="21"
            r="15.9155"
            fill="none"
            stroke={COULEURS.grisPale}
            strokeWidth="5"
          />
          {arcs.map(({ segment, pct, decalage }) =>
            pct > 0 ? (
              <circle
                key={segment.label}
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke={segment.couleur}
                strokeWidth="5"
                className="arc-anim"
                strokeDasharray={`${pct} ${100 - pct}`}
                strokeDashoffset={-decalage}
              >
                <title>{`${segment.label} : ${nombre(segment.valeur)}`}</title>
              </circle>
            ) : null
          )}
        </svg>

        <span className="absolute inset-0 flex items-center justify-center text-base font-extrabold text-gray-900">
          {centre}
        </span>
      </div>

      <ul className="w-full space-y-1.5">
        {segments.map((segment) => (
          <li
            key={segment.label}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="flex items-center gap-2 text-gray-600">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: segment.couleur }}
              />
              {segment.label}
            </span>
            <span className="font-bold text-gray-900">
              {nombre(segment.valeur)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Bouton bouteille d’eau                                                    */
/* -------------------------------------------------------------------------- */

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal";
};

function BoutonEau({
  variante = "clair",
  className = "",
  children,
  onClick,
  ...reste
}: PropsBouton) {
  const [clics, setClics] = useState(0);

  const styles = {
    clair:
      "rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800",
    principal:
      "rounded-lg border border-gray-900 bg-white px-3 py-2 text-xs font-bold text-gray-900",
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
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {children}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/*  KPI & Panneau                                                             */
/* -------------------------------------------------------------------------- */

function Kpi({
  titre,
  valeur,
  description,
  icone: Icone,
  variante = "clair",
}: {
  titre: string;
  valeur: string;
  description: string;
  icone: ElementType;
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
      className={`carte-anim anim-apparition rounded-xl border p-4 ${styles.carte}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs font-medium ${styles.texte}`}>{titre}</p>
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}
        >
          <Icone size={15} />
        </div>
      </div>

      <p className={`mt-2 text-xl font-extrabold ${styles.valeur}`}>{valeur}</p>
      <p className={`mt-0.5 truncate text-xs ${styles.texte}`}>{description}</p>
    </div>
  );
}

function Panneau({
  titre,
  icone: Icone,
  action,
  children,
}: {
  titre: string;
  icone?: ElementType;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="anim-apparition rounded-xl border border-gray-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          {Icone && (
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
              <Icone size={14} />
            </span>
          )}
          {titre}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Contenu principal                                                         */
/* -------------------------------------------------------------------------- */

function ProfesseurDashboardContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const anneeDepuisUrl = searchParams.get("anneeScolaireId") || "";

  const [donnees, setDonnees] = useState<DashboardProfesseur | null>(null);
  const [anneeId, setAnneeId] = useState("");
  const [chargement, setChargement] = useState(true);
  const [actualisation, setActualisation] = useState(false);
  const [erreur, setErreur] = useState<ErreurApi | null>(null);

  const chargerDashboard = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setErreur(null);

        const params = new URLSearchParams();
        if (anneeDepuisUrl) params.set("anneeScolaireId", anneeDepuisUrl);

        const response = await fetch(
          `/api/professeur/dashboard?${params.toString()}`,
          { method: "GET", cache: "no-store", signal }
        );

        const resultat = (await response.json()) as DashboardProfesseur &
          ErreurApi;

        if (!response.ok) {
          setErreur({
            message:
              resultat.message ||
              "Erreur lors du chargement du tableau de bord.",
            code: resultat.code,
            status: response.status,
          });
          return;
        }

        setDonnees(resultat);
        setAnneeId(resultat.anneeScolaire?.id ?? "");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setErreur({
          message:
            error instanceof Error ? error.message : "Une erreur est survenue.",
          code: "CLIENT_ERROR",
        });
      } finally {
        if (!signal?.aborted) {
          setChargement(false);
          setActualisation(false);
        }
      }
    },
    [anneeDepuisUrl]
  );

  useEffect(() => {
    const controleur = new AbortController();
    setChargement(true);
    chargerDashboard(controleur.signal);
    return () => controleur.abort();
  }, [chargerDashboard]);

  function changerAnnee(nouvelleAnneeId: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (nouvelleAnneeId) params.set("anneeScolaireId", nouvelleAnneeId);
    else params.delete("anneeScolaireId");
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  function actualiser() {
    setActualisation(true);
    chargerDashboard();
  }

  /* ----------------------------- Chargement ----------------------------- */
  if (chargement && !donnees) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-[#F2C800]" size={30} />
      </div>
    );
  }

  /* ------------------------------ Erreur ------------------------------ */
  if (erreur && !donnees) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-gray-300 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 font-bold text-gray-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C]">
            <AlertTriangle size={18} />
          </span>
          Impossible de charger le tableau de bord
        </div>
        <p className="mt-2 text-sm text-gray-600">
          {erreur.message || "Une erreur est survenue."}
        </p>
        <div className="mt-4 flex gap-2">
          <BoutonEau variante="principal" onClick={actualiser}>
            <RefreshCw size={14} />
            Réessayer
          </BoutonEau>
          {erreur.status === 401 && (
            <BoutonEau onClick={() => (window.location.href = "/login")}>
              Se connecter
            </BoutonEau>
          )}
        </div>
      </div>
    );
  }

  if (!donnees) return null;

  const stats = donnees.statistiques;
  const annee = donnees.anneeScolaire;
  const anneesScolaires = donnees.anneesScolaires ?? [];
  const cours = donnees.coursAujourdhui ?? [];
  const annonces = (donnees.annoncesRecentes ?? []).slice(0, NB_LIGNES);
  const professeur = donnees.professeur;

  const presencesTaux =
    stats.eleves > 0
      ? Math.round((stats.presencesAujourdhui / stats.eleves) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* ------------------------------ Bandeau jaune ------------------------------ */}
      <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-extrabold">
            Bonjour{professeur ? `, ${professeur.prenom} ${professeur.nom}` : ""}
          </h1>
          {annee && (
            <p className="text-xs text-gray-700">
              Année {annee.libelle} · du {dateCourte(annee.dateDebut)} au{" "}
              {dateCourte(annee.dateFin)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Année scolaire affichée"
            value={anneeDepuisUrl || anneeId}
            onChange={(e) => changerAnnee(e.target.value)}
            className="min-w-40 rounded-lg border border-transparent bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-gray-900"
          >
            {anneesScolaires.length === 0 && (
              <option value="">Aucune année scolaire</option>
            )}
            {anneesScolaires.map((item) => (
              <option key={item.id} value={item.id}>
                {item.libelle}
                {item.active ? " (active)" : ""}
                {item.cloturee ? " (clôturée)" : ""}
              </option>
            ))}
          </select>

          <BoutonEau
            onClick={actualiser}
            disabled={actualisation}
            aria-label="Actualiser"
            className="flex h-9 w-9 items-center justify-center !p-0"
          >
            <RefreshCw
              size={16}
              className={actualisation ? "animate-spin" : ""}
            />
          </BoutonEau>
        </div>
      </section>

      {erreur && (
        <div
          role="alert"
          className="rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-700"
        >
          {erreur.message}
        </div>
      )}

      {/* ------------------------------ KPI ------------------------------ */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          titre="Mes classes"
          valeur={nombre(stats.classes)}
          description={`${nombre(stats.matieres)} matières`}
          icone={GraduationCap}
          variante="sombre"
        />

        <Kpi
          titre="Mes élèves"
          valeur={nombre(stats.eleves)}
          description={`${nombre(stats.presencesAujourdhui)} présents aujourd’hui`}
          icone={Users}
        />

        <Kpi
          titre="Cours"
          valeur={nombre(stats.cours)}
          description="Cours affectés"
          icone={BookOpen}
          variante="jaune"
        />

        <Kpi
          titre="Notes saisies"
          valeur={nombre(stats.notesSaisies)}
          description={`${nombre(stats.absencesEnAttente)} absences en attente`}
          icone={FileChartColumn}
        />
      </section>

      {/* --------------------------- Cours du jour --------------------------- */}
      <Panneau
        titre="Cours d’aujourd’hui"
        icone={Clock}
        action={
          <Link
            href="/professeur/emploi-du-temps"
            className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 hover:text-gray-900"
          >
            Emploi du temps
            <ArrowUpRight size={13} />
          </Link>
        }
      >
        {cours.length === 0 ? (
          <p className="py-3 text-center text-sm text-gray-500">
            Aucun cours programmé aujourd’hui.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {cours.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                    {heureCourte(c.heureDebut)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {c.matiere}
                    </p>
                    <p className="truncate text-xs text-gray-500">
                      {c.classe}
                      {c.salle ? ` · Salle ${c.salle}` : ""}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-gray-500">
                  {heureCourte(c.heureDebut)} – {heureCourte(c.heureFin)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panneau>

      {/* --------------------------- Diagrammes --------------------------- */}
      <section className="grid gap-3 md:grid-cols-2">
        <Panneau titre="Présences aujourd’hui">
          <Anneau
            segments={[
              {
                label: "Présents",
                valeur: stats.presencesAujourdhui,
                couleur: COULEURS.jaune,
              },
              {
                label: "Restants",
                valeur: Math.max(stats.eleves - stats.presencesAujourdhui, 0),
                couleur: COULEURS.grisFonce,
              },
            ]}
            centre={`${presencesTaux} %`}
          />
        </Panneau>

        <Panneau titre="Répartition">
          <Anneau
            segments={[
              {
                label: "Classes",
                valeur: stats.classes,
                couleur: COULEURS.jaune,
              },
              {
                label: "Matières",
                valeur: stats.matieres,
                couleur: COULEURS.grisFonce,
              },
              {
                label: "Cours",
                valeur: stats.cours,
                couleur: COULEURS.grisClair,
              },
            ]}
            centre={nombre(stats.classes)}
          />
        </Panneau>
      </section>

      {/* --------------------------- Annonces --------------------------- */}
      <Panneau titre="Dernières annonces" icone={Megaphone}>
        {annonces.length === 0 ? (
          <p className="py-3 text-center text-sm text-gray-500">
            Aucune annonce.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {annonces.map((annonce) => (
              <li
                key={annonce.id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {annonce.titre}
                  </p>
                  <p className="text-xs text-gray-500">
                    {dateHeure(annonce.createdAt)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    annonce.statut === "PUBLIEE"
                      ? "bg-[#FFE55C] text-gray-900"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  {libelleStatut(annonce.statut)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panneau>

      {/* --------------------------- Modules rapides --------------------------- */}
      <section className="anim-apparition grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[
          {
            titre: "Mon emploi du temps",
            description: "Horaires, classes, matières et salles de cours.",
            url: "/professeur/emploi-du-temps",
            icone: CalendarDays,
          },
          {
            titre: "Mes cours",
            description: "Matières et cours qui me sont attribués.",
            url: "/professeur/cours",
            icone: BookOpen,
          },
          {
            titre: "Présences des élèves",
            description: "Suivi des présences et absences pendant les cours.",
            url: "/professeur/presences",
            icone: ClipboardCheck,
          },
          {
            titre: "Notes et examens",
            description: "Consulter et gérer les notes de mes classes.",
            url: "/professeur/notes",
            icone: FileChartColumn,
          },
        ].map(({ titre, description, url, icone: Icone }, index) => (
          <Link
            key={url}
            href={url}
            className="anim-apparition group rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-[#F2C800] hover:shadow-md"
            style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
          >
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900 transition group-hover:bg-[#FFF6BF]">
              <Icone size={17} />
            </div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-bold text-gray-900">{titre}</h3>
              <ArrowUpRight
                size={15}
                className="shrink-0 text-gray-400 transition group-hover:text-gray-900"
              />
            </div>
            <p className="mt-1.5 text-xs leading-5 text-gray-500">
              {description}
            </p>
          </Link>
        ))}
      </section>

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
        .anim-apparition {
          animation: apparition 0.35s ease-out both;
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
        .arc-anim {
          animation: arc 0.9s ease-out both;
        }
        @keyframes arc {
          from {
            stroke-dasharray: 0 100;
          }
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
        @media (prefers-reduced-motion: reduce) {
          .anim-apparition,
          .arc-anim {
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
    </div>
  );
}

export default function ProfesseurPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="animate-spin text-[#F2C800]" size={30} />
        </div>
      }
    >
      <ProfesseurDashboardContent />
    </Suspense>
  );
}