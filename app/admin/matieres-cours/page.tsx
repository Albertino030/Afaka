"use client";

import {
  useEffect,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import {
  BookOpen,
  CalendarDays,
  Search,
  Users,
  Eye,
  X,
  Loader2,
  FileText,
  Filter,
  BookMarked,
  AlertTriangle,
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

type Enseignement = {
  id: string;
  professeurId: string;
  classeId: string;
  matiereId: string;
  professeur: {
    id: string;
    user: {
      nom: string;
      prenom: string;
    };
  };
  classe: {
    id: string;
    nom: string;
    niveau: string;
  };
  matiere: {
    id: string;
    nom: string;
    code: string | null;
  };
};

type Cours = {
  id: string;
  dateCours: string;
  titre: string | null;
  contenu: string | null;
  remarque: string | null;
  createdAt: string;
  enseignement: {
    professeurId: string;
    matiereId: string;
    professeur: {
      user: {
        nom: string;
        prenom: string;
      };
    };
    classe: {
      nom: string;
      niveau: string;
    };
    matiere: {
      nom: string;
      code: string | null;
    };
    anneeScolaire: {
      libelle: string;
    };
  };
  creePar: {
    nom: string;
    prenom: string;
  } | null;
};

type Statistiques = {
  total: number;
  professeurs: number;
  matieres: number;
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function formaterDate(date: string) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";

  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function nomProfesseur(c: Cours) {
  const user = c.enseignement.professeur.user;
  return `${user.prenom} ${user.nom}`;
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau » (styles définis dans le layout admin)          */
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
      "rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800",
    principal:
      "rounded-lg border border-gray-900 bg-white px-3 py-1.5 text-xs font-bold text-gray-900",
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

export default function MatieresCoursPage() {
  const [cours, setCours] = useState<Cours[]>([]);
  const [annees, setAnnees] = useState<AnneeScolaire[]>([]);
  const [enseignements, setEnseignements] = useState<Enseignement[]>([]);
  const [statistiques, setStatistiques] = useState<Statistiques>({
    total: 0,
    professeurs: 0,
    matieres: 0,
  });

  const [anneeId, setAnneeId] = useState("");
  const [professeurId, setProfesseurId] = useState("");
  const [classeId, setClasseId] = useState("");
  const [matiereId, setMatiereId] = useState("");
  const [recherche, setRecherche] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [coursSelectionne, setCoursSelectionne] = useState<Cours | null>(null);

  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  // Chargement des leçons (avec délai de saisie et annulation)
  useEffect(() => {
    const controller = new AbortController();

    const delai = setTimeout(async () => {
      try {
        setChargement(true);
        setErreur("");

        const params = new URLSearchParams();

        if (anneeId) params.set("anneeScolaireId", anneeId);
        if (professeurId) params.set("professeurId", professeurId);
        if (classeId) params.set("classeId", classeId);
        if (matiereId) params.set("matiereId", matiereId);
        if (recherche.trim()) params.set("recherche", recherche.trim());
        if (dateDebut) params.set("dateDebut", dateDebut);
        if (dateFin) params.set("dateFin", dateFin);

        const response = await fetch(`/api/admin/cours?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Impossible de charger les leçons.");
        }

        setCours(data.cours || []);
        setAnnees(data.anneesScolaires || []);
        setEnseignements(data.enseignements || []);
        setStatistiques(
          data.statistiques || {
            total: 0,
            professeurs: 0,
            matieres: 0,
          }
        );

        if (!anneeId && data.anneeScolaire?.id) {
          setAnneeId(data.anneeScolaire.id);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setErreur(
          error instanceof Error ? error.message : "Une erreur est survenue."
        );
      } finally {
        if (!controller.signal.aborted) {
          setChargement(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(delai);
      controller.abort();
    };
  }, [anneeId, professeurId, classeId, matiereId, recherche, dateDebut, dateFin]);

  // Fermer la fenêtre de détail avec la touche Échap
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key === "Escape") setCoursSelectionne(null);
    }

    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  const professeurs = useMemo(() => {
    const map = new Map<string, string>();

    enseignements.forEach((e) => {
      map.set(
        e.professeurId,
        `${e.professeur.user.prenom} ${e.professeur.user.nom}`
      );
    });

    return Array.from(map, ([id, nom]) => ({ id, nom }));
  }, [enseignements]);

  const classes = useMemo(() => {
    const map = new Map<string, string>();

    enseignements.forEach((e) => {
      map.set(e.classeId, e.classe.nom);
    });

    return Array.from(map, ([id, nom]) => ({ id, nom }));
  }, [enseignements]);

  const matieres = useMemo(() => {
    const map = new Map<string, string>();

    enseignements.forEach((e) => {
      map.set(e.matiereId, e.matiere.nom);
    });

    return Array.from(map, ([id, nom]) => ({ id, nom }));
  }, [enseignements]);

  function reinitialiserFiltres() {
    setProfesseurId("");
    setClasseId("");
    setMatiereId("");
    setRecherche("");
    setDateDebut("");
    setDateFin("");
  }

  const anneeCourante = annees.find((a) => a.id === anneeId);

  const champ =
    "champ w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800";

  return (
    <div className="mx-auto max-w-6xl space-y-3 text-xs">
      {/* ------------------------------ En-tête ------------------------------ */}
      <header className="anim-apparition flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
            <BookOpen size={19} />
          </span>

          <div>
            <h1 className="text-base font-extrabold">Matières et cours</h1>
            <p className="text-xs text-gray-700">
              Leçons enregistrées par les professeurs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5">
          <CalendarDays size={16} />
          <div>
            <p className="text-[10px] text-gray-500">Année scolaire</p>
            <p className="text-xs font-bold text-gray-900">
              {anneeCourante?.libelle || "Chargement..."}
            </p>
          </div>
        </div>
      </header>

      {/* ------------------------------ Chiffres ------------------------------ */}
      <section className="grid grid-cols-3 gap-2">
        <CarteStat
          titre="Leçons"
          valeur={statistiques.total}
          icone={BookOpen}
          variante="sombre"
        />
        <CarteStat
          titre="Professeurs"
          valeur={statistiques.professeurs}
          icone={Users}
          variante="jaune"
        />
        <CarteStat
          titre="Matières"
          valeur={statistiques.matieres}
          icone={BookMarked}
        />
      </section>

      {/* ------------------------------ Filtres ------------------------------ */}
      <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C]">
              <Filter size={13} />
            </span>
            Filtres
          </h2>

          <button
            type="button"
            onClick={reinitialiserFiltres}
            className="text-xs font-semibold text-gray-900 underline decoration-[#F2C800] decoration-2 underline-offset-4 transition-colors hover:decoration-gray-900"
          >
            Réinitialiser
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Etiquette texte="Année scolaire">
            <select
              value={anneeId}
              onChange={(e) => setAnneeId(e.target.value)}
              className={champ}
            >
              {annees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.libelle}
                  {a.active && !a.cloturee ? " (active)" : ""}
                  {a.cloturee ? " (clôturée)" : ""}
                </option>
              ))}
            </select>
          </Etiquette>

          <Etiquette texte="Professeur">
            <select
              value={professeurId}
              onChange={(e) => setProfesseurId(e.target.value)}
              className={champ}
            >
              <option value="">Tous les professeurs</option>
              {professeurs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
          </Etiquette>

          <Etiquette texte="Classe">
            <select
              value={classeId}
              onChange={(e) => setClasseId(e.target.value)}
              className={champ}
            >
              <option value="">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Etiquette>

          <Etiquette texte="Matière">
            <select
              value={matiereId}
              onChange={(e) => setMatiereId(e.target.value)}
              className={champ}
            >
              <option value="">Toutes les matières</option>
              {matieres.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </select>
          </Etiquette>

          <div className="sm:col-span-2">
            <Etiquette texte="Recherche">
              <div className="relative">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder="Titre, contenu, professeur, classe..."
                  className={`${champ} pl-8`}
                />
              </div>
            </Etiquette>
          </div>

          <Etiquette texte="Date de début">
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className={champ}
            />
          </Etiquette>

          <Etiquette texte="Date de fin">
            <input
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
              className={champ}
            />
          </Etiquette>
        </div>
      </section>

      {/* ------------------------------ Tableau ------------------------------ */}
      <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2.5">
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Historique des leçons
            </h2>
            <p className="text-[11px] text-gray-500">
              {cours.length} leçon(s) trouvée(s)
            </p>
          </div>

          {chargement && (
            <span className="flex items-center gap-1.5 text-[11px] text-gray-600">
              <Loader2 size={14} className="animate-spin text-[#F2C800]" />
              Chargement...
            </span>
          )}
        </div>

        {erreur && (
          <div
            role="alert"
            className="anim-glisse m-3 flex items-start gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800"
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#FFE55C]">
              <AlertTriangle size={12} />
            </span>
            {erreur}
          </div>
        )}

        <div className="scrollbar-hover overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-gray-50 text-[11px] text-gray-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Date</th>
                <th className="px-3 py-2 font-semibold">Professeur</th>
                <th className="px-3 py-2 font-semibold">Classe</th>
                <th className="px-3 py-2 font-semibold">Matière</th>
                <th className="px-3 py-2 font-semibold">Leçon</th>
                <th className="px-3 py-2 text-right font-semibold">Détail</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {!chargement && cours.length === 0 && !erreur && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center">
                    <BookOpen size={28} className="mx-auto mb-2 text-gray-300" />
                    <p className="text-xs font-semibold text-gray-700">
                      Aucune leçon trouvée
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-400">
                      Modifiez les filtres ou choisissez une autre année
                      scolaire.
                    </p>
                  </td>
                </tr>
              )}

              {cours.map((c, index) => (
                <tr
                  key={c.id}
                  className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                  style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
                >
                  <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                    {formaterDate(c.dateCours)}
                  </td>

                  <td className="px-3 py-2 font-medium text-gray-900">
                    {nomProfesseur(c)}
                  </td>

                  <td className="px-3 py-2">
                    <span className="rounded-full bg-[#FFE55C] px-2 py-0.5 text-[11px] font-semibold text-gray-900">
                      {c.enseignement.classe.nom}
                    </span>
                  </td>

                  <td className="px-3 py-2 text-gray-700">
                    {c.enseignement.matiere.nom}
                  </td>

                  <td className="max-w-[240px] px-3 py-2">
                    <p className="truncate font-semibold text-gray-900">
                      {c.titre || "Leçon sans titre"}
                    </p>
                    <p className="truncate text-[11px] text-gray-400">
                      {c.contenu || "Aucun contenu renseigné"}
                    </p>
                  </td>

                  <td className="px-3 py-2 text-right">
                    <BoutonEau onClick={() => setCoursSelectionne(c)}>
                      <Eye size={13} />
                      Consulter
                    </BoutonEau>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------------------------- Fenêtre de détail ---------------------------- */}
      {coursSelectionne && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-3"
          onClick={() => setCoursSelectionne(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-lecon"
            className="anim-pop max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-gray-100 p-4">
              <div>
                <p className="text-[11px] font-medium text-gray-500">
                  Détail de la leçon
                </p>
                <h2
                  id="titre-lecon"
                  className="mt-0.5 text-base font-bold text-gray-900"
                >
                  {coursSelectionne.titre || "Leçon sans titre"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setCoursSelectionne(null)}
                className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="grid grid-cols-2 gap-2">
                <Fait label="Professeur" valeur={nomProfesseur(coursSelectionne)} />
                <Fait
                  label="Date de la leçon"
                  valeur={formaterDate(coursSelectionne.dateCours)}
                />
                <Fait
                  label="Classe"
                  valeur={coursSelectionne.enseignement.classe.nom}
                />
                <Fait
                  label="Matière"
                  valeur={coursSelectionne.enseignement.matiere.nom}
                />
              </div>

              <div>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-gray-800">
                  <FileText size={14} />
                  Contenu de la leçon
                </h3>
                <div className="whitespace-pre-wrap rounded-lg border border-gray-200 bg-white p-3 text-xs leading-6 text-gray-700">
                  {coursSelectionne.contenu || "Aucun contenu renseigné."}
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 text-xs font-bold text-gray-800">
                  Remarque du professeur
                </h3>
                <div className="whitespace-pre-wrap rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs leading-6 text-gray-700">
                  {coursSelectionne.remarque || "Aucune remarque."}
                </div>
              </div>

              <div className="border-t border-gray-100 pt-3 text-[11px] text-gray-400">
                Année scolaire :{" "}
                {coursSelectionne.enseignement.anneeScolaire.libelle}
                {coursSelectionne.creePar && (
                  <p className="mt-0.5">
                    Enregistré par : {coursSelectionne.creePar.prenom}{" "}
                    {coursSelectionne.creePar.nom}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-100 px-4 py-2.5">
              <BoutonEau
                variante="principal"
                onClick={() => setCoursSelectionne(null)}
              >
                Fermer
              </BoutonEau>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Petits composants                                                         */
/* -------------------------------------------------------------------------- */

function CarteStat({
  titre,
  valeur,
  icone: Icone,
  variante = "clair",
}: {
  titre: string;
  valeur: number;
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
    <article
      className={`carte-anim anim-apparition flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${styles.carte}`}
    >
      <div className="min-w-0">
        <p className={`truncate text-[11px] font-medium ${styles.texte}`}>
          {titre}
        </p>
        <p className={`text-lg font-extrabold leading-6 ${styles.valeur}`}>
          {valeur}
        </p>
      </div>

      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}
      >
        <Icone size={16} />
      </span>
    </article>
  );
}

function Etiquette({
  texte,
  children,
}: {
  texte: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-gray-600">
        {texte}
      </span>
      {children}
    </label>
  );
}

function Fait({ label, valeur }: { label: string; valeur: string }) {
  return (
    <div className="rounded-lg bg-gray-50 px-3 py-2">
      <p className="text-[10px] text-gray-500">{label}</p>
      <p className="text-xs font-semibold text-gray-900">{valeur}</p>
    </div>
  );
}