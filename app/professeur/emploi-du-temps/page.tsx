"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Clock,
  DoorOpen,
  GraduationCap,
  LoaderCircle,
  RefreshCw,
  UserRound,
  X,
  Info,
  ChevronDown,
  MapPin,
} from "lucide-react";

/* =========================================================
   TYPES
========================================================= */

type ModeAffichage = "JOUR" | "SEMAINE";

type Enseignement = {
  id: string;
  classe?: {
    id: string;
    nom?: string | null;
    libelle?: string | null;
  } | null;
  matiere?: {
    id: string;
    nom?: string | null;
    libelle?: string | null;
  } | null;
  professeur?: {
    user?: {
      nom?: string | null;
      prenom?: string | null;
    } | null;
  } | null;
};

type Seance = {
  id: string;
  jour: string;
  heureDebut?: string | null;
  heureFin?: string | null;
  salle?: string | null;
  titre?: string | null;
  description?: string | null;
  type?: string | null;
  touteLaJournee?: boolean;
  enseignement?: Enseignement | null;
};

type AnneeScolaire = {
  id: string;
  libelle: string;
};

/* =========================================================
   CONSTANTES
========================================================= */

const JOURS = [
  { valeur: "LUNDI", label: "Lun.", complet: "Lundi" },
  { valeur: "MARDI", label: "Mar.", complet: "Mardi" },
  { valeur: "MERCREDI", label: "Mer.", complet: "Mercredi" },
  { valeur: "JEUDI", label: "Jeu.", complet: "Jeudi" },
  { valeur: "VENDREDI", label: "Ven.", complet: "Vendredi" },
  { valeur: "SAMEDI", label: "Sam.", complet: "Samedi" },
  { valeur: "DIMANCHE", label: "Dim.", complet: "Dimanche" },
];

/* =========================================================
   FONCTIONS UTILITAIRES
========================================================= */

function normaliserTexte(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

function valeurTexte(valeur: unknown, secours = "Non renseigné"): string {
  return typeof valeur === "string" && valeur.trim()
    ? valeur.trim()
    : secours;
}

function formatJour(jour: string): string {
  const normalise = jour.toUpperCase();
  return JOURS.find((item) => item.valeur === normalise)?.complet ?? jour;
}

function formatHeure(heure?: string | null): string {
  if (!heure) return "--:--";
  const match = heure.match(/T?(\d{2}):(\d{2})/);
  return match ? `${match[1]}:${match[2]}` : heure;
}

function nomClasse(seance: Seance): string {
  return valeurTexte(
    seance.enseignement?.classe?.nom ??
      seance.enseignement?.classe?.libelle,
    "Classe non renseignée"
  );
}

function nomMatiere(seance: Seance): string {
  return valeurTexte(
    seance.enseignement?.matiere?.nom ??
      seance.enseignement?.matiere?.libelle,
    "Matière"
  );
}

function nomProfesseur(seance: Seance): string {
  const user = seance.enseignement?.professeur?.user;
  const prenom =
    typeof user?.prenom === "string" ? user.prenom.trim() : "";
  const nom =
    typeof user?.nom === "string" ? user.nom.trim() : "";
  return `${prenom} ${nom}`.trim() || "Professeur non renseigné";
}

function typeLabel(type?: string | null): string {
  switch ((type ?? "COURS").toUpperCase()) {
    case "REUNION":
      return "Réunion";
    case "CONFERENCE":
      return "Conférence";
    case "REPOS":
      return "Repos";
    case "IMPREVU":
      return "Imprévu";
    case "AUTRE":
      return "Autre";
    default:
      return "Cours";
  }
}

function estCours(seance: Seance): boolean {
  return (seance.type ?? "COURS").toUpperCase() === "COURS";
}

function minutesDepuisMinuit(heure?: string | null): number {
  const valeur = formatHeure(heure);
  if (valeur === "--:--") return -1;
  const [h, m] = valeur.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

function couleurType(type?: string | null): string {
  switch ((type ?? "COURS").toUpperCase()) {
    case "REUNION":
      return "border-[#F2C800] bg-[#FFF6BF]";
    case "CONFERENCE":
      return "border-[#F2C800] bg-[#FFFBE0]";
    case "REPOS":
      return "border-gray-200 bg-gray-100";
    case "IMPREVU":
      return "border-gray-300 bg-gray-50";
    case "AUTRE":
      return "border-gray-200 bg-white";
    default:
      return "border-[#F2C800] bg-[#FFE55C]";
  }
}

function trierSeances(seances: Seance[]): Seance[] {
  return [...seances].sort((a, b) => {
    if (a.touteLaJournee && !b.touteLaJournee) return -1;
    if (!a.touteLaJournee && b.touteLaJournee) return 1;
    return (
      minutesDepuisMinuit(a.heureDebut) -
      minutesDepuisMinuit(b.heureDebut)
    );
  });
}

/* =========================================================
   BOUTON BOUTEILLE D'EAU
========================================================= */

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

/* =========================================================
   PAGE PRINCIPALE
========================================================= */

export default function EmploiDuTempsProfesseurPage() {
  const [seances, setSeances] = useState<Seance[]>([]);
  const [anneeScolaire, setAnneeScolaire] =
    useState<AnneeScolaire | null>(null);
  const [modeAffichage, setModeAffichage] =
    useState<ModeAffichage>("JOUR");
  const [jourActuel, setJourActuel] = useState("LUNDI");
  const [dateAujourdHui, setDateAujourdHui] = useState("");
  const [seanceSelectionnee, setSeanceSelectionnee] =
    useState<Seance | null>(null);
  const [chargement, setChargement] = useState(true);
  const [chargementDetail, setChargementDetail] = useState(false);
  const [erreur, setErreur] = useState("");
  const [erreurDetail, setErreurDetail] = useState("");
  const [actualisation, setActualisation] = useState(0);

  useEffect(() => {
    const maintenant = new Date();
    const jourTexte = new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Indian/Antananarivo",
      weekday: "long",
    }).format(maintenant);
    const jourNormalise = normaliserTexte(jourTexte);
    const jour = JOURS.find(
      (item) => normaliserTexte(item.complet) === jourNormalise
    );
    setJourActuel(jour?.valeur ?? "LUNDI");
    setDateAujourdHui(
      new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Indian/Antananarivo",
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(maintenant)
    );
  }, []);

  const informationsJour = JOURS.find(
    (jour) => jour.valeur === jourActuel
  );

  const chargerEmploiDuTemps = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const response = await fetch("/api/professeur/emploi-du-temps", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message ?? "Impossible de charger votre emploi du temps."
        );
      }
      setSeances(
        Array.isArray(data.emploisDuTemps) ? data.emploisDuTemps : []
      );
      setAnneeScolaire(data.anneeScolaire ?? null);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      setSeances([]);
      setAnneeScolaire(null);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerEmploiDuTemps();
  }, [chargerEmploiDuTemps, actualisation]);

  const seancesFiltrees = useMemo(() => {
    if (modeAffichage === "JOUR") {
      return seances.filter(
        (seance) => seance.jour.toUpperCase() === jourActuel
      );
    }
    return seances;
  }, [seances, modeAffichage, jourActuel]);

  const seancesTriees = useMemo(
    () => trierSeances(seancesFiltrees),
    [seancesFiltrees]
  );

  const nombreJours = useMemo(() => {
    return new Set(
      seancesFiltrees.map((seance) => seance.jour.toUpperCase())
    ).size;
  }, [seancesFiltrees]);

  const nombreCours = useMemo(() => {
    return seancesFiltrees.filter(estCours).length;
  }, [seancesFiltrees]);

  const nombreSalles = useMemo(() => {
    return new Set(
      seancesFiltrees
        .map((seance) => seance.salle?.trim())
        .filter((salle): salle is string => Boolean(salle))
    ).size;
  }, [seancesFiltrees]);

  const seancesParJour = useMemo(() => {
    return JOURS.map((jour) => ({
      ...jour,
      seances: trierSeances(
        seancesTriees.filter(
          (seance) => seance.jour.toUpperCase() === jour.valeur
        )
      ),
    }));
  }, [seancesTriees]);

  async function ouvrirDetail(id: string) {
    setSeanceSelectionnee(null);
    setChargementDetail(true);
    setErreurDetail("");
    try {
      const response = await fetch(
        `/api/professeur/emploi-du-temps/${encodeURIComponent(id)}`,
        {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message ?? "Impossible de charger le détail de cette séance."
        );
      }
      if (!data.emploiDuTemps) {
        throw new Error(
          "Les informations de cette séance sont introuvables."
        );
      }
      setSeanceSelectionnee(data.emploiDuTemps);
    } catch (error) {
      setErreurDetail(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargementDetail(false);
    }
  }

  function fermerDetail() {
    setSeanceSelectionnee(null);
    setErreurDetail("");
    setChargementDetail(false);
  }

  function afficherCarte(seance: Seance) {
    const cours = estCours(seance);
    return (
      <button
        key={seance.id}
        type="button"
        onClick={() => void ouvrirDetail(seance.id)}
        className={`btn-eau group w-full rounded-xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${couleurType(
          seance.type
        )}`}
      >
        <span aria-hidden className="eau" />
        <div className="relative z-10 flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              cours
                ? "bg-gray-900 text-[#FFE55C]"
                : "bg-white text-gray-900"
            }`}
          >
            {cours ? <BookOpen size={18} /> : <CalendarDays size={18} />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-white/80 px-2 py-0.5 text-[9px] font-extrabold text-gray-800">
                {typeLabel(seance.type)}
              </span>
              {seance.touteLaJournee && (
                <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-bold text-gray-500">
                  Toute la journée
                </span>
              )}
            </div>

            <h3 className="mt-1.5 text-sm font-extrabold text-gray-900">
              {cours
                ? nomMatiere(seance)
                : valeurTexte(seance.titre, typeLabel(seance.type))}
            </h3>

            {cours && (
              <p className="mt-0.5 text-xs font-semibold text-gray-700">
                {nomClasse(seance)}
              </p>
            )}

            {seance.description && (
              <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-gray-600">
                {seance.description}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] font-semibold text-gray-700">
              {!seance.touteLaJournee && (
                <span className="flex items-center gap-1">
                  <Clock size={12} />
                  {formatHeure(seance.heureDebut)} –{" "}
                  {formatHeure(seance.heureFin)}
                </span>
              )}
              {seance.salle && (
                <span className="flex items-center gap-1">
                  <DoorOpen size={12} />
                  {seance.salle}
                </span>
              )}
            </div>
          </div>

          <div className="shrink-0 self-center text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-gray-900">
            <ChevronDown size={16} className="-rotate-90" />
          </div>
        </div>
      </button>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* EN-TÊTE */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <CalendarDays size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">
                  Mon emploi du temps
                </h1>
                {anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {anneeScolaire.libelle}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Consultez vos cours et vos horaires.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/professeur"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 transition hover:bg-gray-50"
            >
              <ArrowLeft size={14} />
              Retour
            </Link>

            <BoutonEau
              variante="principal"
              onClick={() => setActualisation((v) => v + 1)}
              disabled={chargement}
              delai={250}
            >
              <RefreshCw
                size={14}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>
          </div>
        </header>

        {/* STATISTIQUES */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              titre: "Séances affichées",
              valeur: seancesFiltrees.length,
              icone: <BookOpen size={15} />,
              variante: "sombre" as const,
            },
            {
              titre: "Jours programmés",
              valeur: nombreJours,
              icone: <CalendarDays size={15} />,
              variante: "clair" as const,
            },
            {
              titre: "Cours",
              valeur: nombreCours,
              icone: <GraduationCap size={15} />,
              variante: "jaune" as const,
            },
            {
              titre: "Salles",
              valeur: nombreSalles,
              icone: <DoorOpen size={15} />,
              variante: "clair" as const,
            },
          ].map((s) => (
            <CarteStat
              key={s.titre}
              titre={s.titre}
              valeur={chargement ? "—" : String(s.valeur)}
              variante={s.variante}
            >
              {s.icone}
            </CarteStat>
          ))}
        </section>

        {/* CHOIX DU MODE */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Mon planning
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {modeAffichage === "JOUR"
                  ? `${informationsJour?.complet ?? ""} — ${
                      dateAujourdHui || "Chargement de la date..."
                    }`
                  : "Consultez les séances de toute la semaine."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => setModeAffichage("JOUR")}
                className={`rounded-md px-3 py-1.5 text-xs font-extrabold transition ${
                  modeAffichage === "JOUR"
                    ? "bg-[#FFE55C] text-gray-900 shadow-sm"
                    : "text-gray-500 hover:bg-white"
                }`}
              >
                <CalendarDays size={13} className="mr-1 inline" />
                Aujourd'hui
              </button>
              <button
                type="button"
                onClick={() => setModeAffichage("SEMAINE")}
                className={`rounded-md px-3 py-1.5 text-xs font-extrabold transition ${
                  modeAffichage === "SEMAINE"
                    ? "bg-[#FFE55C] text-gray-900 shadow-sm"
                    : "text-gray-500 hover:bg-white"
                }`}
              >
                <BookOpen size={13} className="mr-1 inline" />
                Toute la semaine
              </button>
            </div>
          </div>
        </section>

        {/* ERREUR */}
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
                Erreur de chargement
              </p>
              <p className="mt-0.5 text-xs text-gray-600">{erreur}</p>
            </div>
          </div>
        )}

        {/* CHARGEMENT */}
        {chargement && !erreur ? (
          <div className="anim-apparition flex min-h-[220px] items-center justify-center rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 text-sm font-medium text-gray-500">
              <LoaderCircle size={18} className="animate-spin" />
              Chargement de votre emploi du temps...
            </div>
          </div>
        ) : (
          !erreur && (
            <>
              {/* VUE DU JOUR */}
              {modeAffichage === "JOUR" && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-gray-900">
                        {informationsJour?.complet}
                      </h2>
                      <p className="text-xs text-gray-500">
                        Votre programme d'aujourd'hui
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FFE55C] px-2.5 py-1 text-xs font-bold text-gray-900">
                      {seancesTriees.length} séance(s)
                    </span>
                  </div>

                  {seancesTriees.length > 0 ? (
                    <div className="space-y-2">
                      {seancesTriees.map((seance) => afficherCarte(seance))}
                    </div>
                  ) : (
                    <div className="anim-apparition rounded-xl border border-gray-200 bg-white px-4 py-10 text-center shadow-sm">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                        <CalendarDays size={22} />
                      </div>
                      <h3 className="mt-3 text-sm font-bold text-gray-900">
                        Aucune séance aujourd'hui
                      </h3>
                      <p className="mt-1 text-xs text-gray-500">
                        Votre emploi du temps ne contient aucune séance pour
                        cette journée.
                      </p>
                      <div className="mt-4 flex justify-center">
                        <BoutonEau
                          variante="principal"
                          onClick={() => setModeAffichage("SEMAINE")}
                          delai={250}
                        >
                          Voir toute la semaine
                        </BoutonEau>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* VUE DE LA SEMAINE */}
              {modeAffichage === "SEMAINE" && (
                <section className="space-y-3">
                  <div>
                    <h2 className="text-sm font-bold text-gray-900">
                      Programme de la semaine
                    </h2>
                    <p className="text-xs text-gray-500">
                      Ouvrez une journée pour consulter ses séances.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {seancesParJour.map((jour) => (
                      <details
                        key={jour.valeur}
                        open={jour.valeur === jourActuel}
                        className="group overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 transition hover:bg-[#FFFBE0]">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-extrabold text-gray-900">
                              {jour.label}
                            </div>
                            <div>
                              <p className="text-sm font-bold text-gray-900">
                                {jour.complet}
                              </p>
                              <p className="mt-0.5 text-xs text-gray-500">
                                {jour.seances.length} séance(s)
                              </p>
                            </div>
                          </div>
                          <ChevronDown
                            size={16}
                            className="shrink-0 text-gray-400 transition group-open:rotate-180"
                          />
                        </summary>
                        <div className="space-y-2 border-t border-gray-100 bg-gray-50/70 p-3">
                          {jour.seances.length > 0 ? (
                            jour.seances.map((seance) =>
                              afficherCarte(seance)
                            )
                          ) : (
                            <p className="rounded-lg border border-dashed border-gray-200 bg-white p-4 text-center text-xs text-gray-400">
                              Aucune séance programmée ce jour.
                            </p>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              )}
            </>
          )
        )}
      </div>

      {/* MODAL DÉTAIL */}
      {(chargementDetail || seanceSelectionnee || erreurDetail) && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) fermerDetail();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-detail-seance"
            className="anim-pop my-auto max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                  <CalendarDays size={16} />
                </span>
                <div>
                  <h2
                    id="titre-detail-seance"
                    className="text-base font-bold text-gray-900"
                  >
                    Détail de la séance
                  </h2>
                  <p className="text-xs text-gray-500">
                    Informations de votre emploi du temps
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fermerDetail}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            {chargementDetail ? (
              <div className="flex items-center justify-center py-10">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-500">
                  <LoaderCircle size={16} className="animate-spin" />
                  Chargement des détails...
                </div>
              </div>
            ) : erreurDetail ? (
              <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-xs text-gray-700">
                <div className="flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0" />
                  <p>{erreurDetail}</p>
                </div>
              </div>
            ) : seanceSelectionnee ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#F2C800] bg-[#FFE55C] p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-900 text-[#FFE55C]">
                      {estCours(seanceSelectionnee) ? (
                        <BookOpen size={18} />
                      ) : (
                        <CalendarDays size={18} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-gray-900">
                        {estCours(seanceSelectionnee)
                          ? nomMatiere(seanceSelectionnee)
                          : valeurTexte(
                              seanceSelectionnee.titre,
                              typeLabel(seanceSelectionnee.type)
                            )}
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-gray-800">
                        {typeLabel(seanceSelectionnee.type)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-400">
                      <CalendarDays size={12} />
                      Jour
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-gray-800">
                      {formatJour(seanceSelectionnee.jour)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-400">
                      <Clock size={12} />
                      Horaire
                    </div>
                    <p className="mt-1 text-xs font-extrabold text-gray-800">
                      {seanceSelectionnee.touteLaJournee
                        ? "Toute la journée"
                        : `${formatHeure(
                            seanceSelectionnee.heureDebut
                          )} - ${formatHeure(seanceSelectionnee.heureFin)}`}
                    </p>
                  </div>
                </div>

                {estCours(seanceSelectionnee) && (
                  <InfoLigne
                    icone={<GraduationCap size={16} />}
                    label="Classe"
                    valeur={nomClasse(seanceSelectionnee)}
                  />
                )}

                {estCours(seanceSelectionnee) && (
                  <InfoLigne
                    icone={<UserRound size={16} />}
                    label="Professeur"
                    valeur={nomProfesseur(seanceSelectionnee)}
                  />
                )}

                {seanceSelectionnee.salle && (
                  <InfoLigne
                    icone={<MapPin size={16} />}
                    label="Salle"
                    valeur={seanceSelectionnee.salle}
                  />
                )}

                {seanceSelectionnee.description && (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                    <p className="text-[10px] font-bold uppercase text-gray-400">
                      Description
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-gray-700">
                      {seanceSelectionnee.description}
                    </p>
                  </div>
                )}

                {estCours(seanceSelectionnee) && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#F2C800] bg-[#FFF6BF] p-3 text-[11px] leading-4 text-gray-800">
                    <Info size={14} className="mt-0.5 shrink-0" />
                    <p>
                      Les informations de cette séance proviennent de l'emploi
                      du temps créé par le Proviseur.
                    </p>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        </div>
      )}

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
          .btn-eau {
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

function CarteStat({
  titre,
  valeur,
  variante = "clair",
  children,
}: {
  titre: string;
  valeur: string;
  variante?: "clair" | "sombre" | "jaune";
  children: React.ReactNode;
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

function InfoLigne({
  icone,
  label,
  valeur,
}: {
  icone: React.ReactNode;
  label: string;
  valeur: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
      <span className="text-gray-900">{icone}</span>
      <div>
        <p className="text-[10px] font-bold uppercase text-gray-400">
          {label}
        </p>
        <p className="text-xs font-extrabold text-gray-800">{valeur}</p>
      </div>
    </div>
  );
}