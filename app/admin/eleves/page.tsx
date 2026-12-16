"use client";

import {
  Suspense,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";

import {
  Search,
  Users,
  UserCheck,
  UserX,
  Eye,
  X,
  GraduationCap,
  RefreshCw,
  CalendarDays,
  User,
  BookOpen,
  AlertTriangle,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Inscription = {
  id: string;
  dateInscription: string;
  statut: string;
  remarque?: string | null;
  classe: {
    id: string;
    nom: string;
    niveau: string;
    anneeScolaire: {
      id: string;
      libelle: string;
      active: boolean;
      cloturee?: boolean;
    };
  };
};

type Eleve = {
  id: string;
  matricule: string;
  nom: string;
  prenom: string;
  nomUsuel?: string | null;
  sexe: string;
  dateNaissance?: string | null;
  lieuNaissance?: string | null;
  ageRevolu?: number | null;
  adresse?: string | null;
  quartier?: string | null;
  telephoneParent?: string | null;
  telephoneParent2?: string | null;
  nomParent?: string | null;
  professionTuteur?: string | null;
  cantineTable?: string | null;
  circuit?: string | null;
  cycleScolaire?: string | null;
  trancheSADD?: string | null;
  actif: boolean;
  createdAt?: string;
  updatedAt?: string;
  inscriptions: Inscription[];
};

type Classe = {
  id: string;
  nom: string;
  niveau: string;
  anneeScolaireId: string;
  anneeScolaire: {
    id: string;
    libelle: string;
    active: boolean;
  };
};

type AnneeScolaire = {
  id: string;
  libelle: string;
  active: boolean;
  cloturee: boolean;
};

type ReponseEleves = {
  eleves?: Eleve[];
  classes?: Classe[];
  anneesScolaires?: AnneeScolaire[];
  anneeScolaireSelectionnee?: AnneeScolaire;
  statistiques?: {
    total?: number;
    actifs?: number;
    inactifs?: number;
    resultat?: number;
  };
  message?: string;
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function dateFr(date?: string | null) {
  if (!date) return "Non renseignée";
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? "Non renseignée" : d.toLocaleDateString("fr-FR");
}

function statutInscription(statut: string) {
  switch (statut) {
    case "ACTIVE":
      return "Active";
    case "ANNULEE":
      return "Annulée";
    case "TERMINEE":
      return "Terminée";
    default:
      return statut;
  }
}

function libelleSexe(sexe: string) {
  if (sexe === "MASCULIN") return "Masculin";
  if (sexe === "FEMININ") return "Féminin";
  return sexe;
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau » (styles définis dans le layout admin)          */
/* -------------------------------------------------------------------------- */

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal" | "puce";
  selectionne?: boolean;
};

function BoutonEau({
  variante = "clair",
  selectionne = false,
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
    puce: selectionne
      ? "rounded-lg border border-gray-900 bg-[#FFE55C] px-2.5 py-1.5 text-left text-gray-900"
      : "rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-left text-gray-700",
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

export default function AdminElevesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-gray-500">
          Chargement de la page des élèves...
        </div>
      }
    >
      <AdminElevesContent />
    </Suspense>
  );
}

function AdminElevesContent() {
  const searchParams = useSearchParams();

  // Année scolaire transmise par la Navbar
  const anneeDepuisUrl = searchParams.get("anneeScolaireId") || "";

  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [classes, setClasses] = useState<Classe[]>([]);
  const [annees, setAnnees] = useState<AnneeScolaire[]>([]);

  const [total, setTotal] = useState(0);
  const [actifs, setActifs] = useState(0);
  const [inactifs, setInactifs] = useState(0);

  const [recherche, setRecherche] = useState("");
  const [classeId, setClasseId] = useState("");
  const [anneeId, setAnneeId] = useState("");
  const [filtreActif, setFiltreActif] = useState("");
  const [rechargement, setRechargement] = useState(0);

  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const [eleveSelectionne, setEleveSelectionne] = useState<Eleve | null>(null);
  const [chargementFiche, setChargementFiche] = useState(false);
  const [erreurFiche, setErreurFiche] = useState("");

  // Synchroniser l'année de la Navbar avec le filtre de la page
  useEffect(() => {
    setAnneeId(anneeDepuisUrl);
    setClasseId("");
  }, [anneeDepuisUrl]);

  // Charger les élèves selon les filtres (avec délai et annulation)
  useEffect(() => {
    const controleur = new AbortController();

    const delai = setTimeout(async () => {
      setChargement(true);
      setErreur("");

      try {
        const params = new URLSearchParams();

        if (recherche.trim()) params.set("recherche", recherche.trim());
        if (classeId) params.set("classeId", classeId);
        if (anneeId) params.set("anneeScolaireId", anneeId);
        if (filtreActif) params.set("actif", filtreActif);

        const response = await fetch(`/api/admin/eleves?${params.toString()}`, {
          method: "GET",
          cache: "no-store",
          signal: controleur.signal,
        });

        const data: ReponseEleves = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Erreur de chargement.");
        }

        setEleves(data.eleves || []);
        setClasses(data.classes || []);
        setAnnees(data.anneesScolaires || []);

        setTotal(data.statistiques?.total || 0);
        setActifs(data.statistiques?.actifs || 0);
        setInactifs(data.statistiques?.inactifs || 0);

        // Si aucune année n'est dans l'URL, utiliser l'année active de l'API
        const anneeRetournee = data.anneeScolaireSelectionnee?.id || "";

        if (!anneeDepuisUrl && anneeRetournee) {
          setAnneeId((ancienne) => (ancienne === "" ? anneeRetournee : ancienne));
        }
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;

        setErreur(
          e instanceof Error ? e.message : "Impossible de charger les élèves."
        );

        setEleves([]);
        setClasses([]);
        setTotal(0);
        setActifs(0);
        setInactifs(0);
      } finally {
        if (!controleur.signal.aborted) {
          setChargement(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(delai);
      controleur.abort();
    };
  }, [recherche, classeId, anneeId, filtreActif, anneeDepuisUrl, rechargement]);

  // Fermer la fiche avec la touche Échap
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key !== "Escape") return;
      setEleveSelectionne(null);
      setErreurFiche("");
    }

    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  // Consulter la fiche détaillée d'un élève
  async function ouvrirFiche(id: string) {
    setChargementFiche(true);
    setErreurFiche("");
    setEleveSelectionne(null);

    try {
      const response = await fetch(
        `/api/admin/eleves/${encodeURIComponent(id)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Impossible de charger la fiche.");
      }

      setEleveSelectionne(data.eleve);
    } catch (e) {
      setErreurFiche(
        e instanceof Error ? e.message : "Erreur lors du chargement."
      );
    } finally {
      setChargementFiche(false);
    }
  }

  // Réinitialiser les filtres sans perdre l'année de la Navbar
  function reinitialiserFiltres() {
    setRecherche("");
    setClasseId("");
    setFiltreActif("");
    setAnneeId(anneeDepuisUrl);
  }

  const inscriptionActuelle = (eleve: Eleve) =>
    eleve.inscriptions.find((i) => i.statut === "ACTIVE") ||
    eleve.inscriptions[0];

  const anneeCourante = annees.find((annee) => annee.id === anneeId);

  const champ =
    "champ w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800";

  return (
    <div className="mx-auto max-w-6xl space-y-3 text-xs">
      {/* ------------------------------ En-tête ------------------------------ */}
      <header className="anim-apparition flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
            <GraduationCap size={19} />
          </span>

          <div>
            <h1 className="text-base font-extrabold">Élèves et classes</h1>
            <p className="text-xs text-gray-700">
              {anneeCourante
                ? `Année affichée : ${anneeCourante.libelle}${
                    anneeCourante.active ? " (active)" : ""
                  }`
                : "Consultation et vérification des dossiers."}
            </p>
          </div>
        </div>

        <BoutonEau
          onClick={() => setRechargement((n) => n + 1)}
          disabled={chargement}
        >
          <RefreshCw size={13} className={chargement ? "animate-spin" : ""} />
          Actualiser
        </BoutonEau>
      </header>

      {/* ------------------------------ Chiffres ------------------------------ */}
      <section className="grid grid-cols-3 gap-2">
        <CarteStat
          titre="Total"
          valeur={total}
          icone={Users}
          variante="sombre"
        />
        <CarteStat
          titre="Actifs"
          valeur={actifs}
          icone={UserCheck}
          variante="jaune"
        />
        <CarteStat titre="Inactifs" valeur={inactifs} icone={UserX} />
      </section>

      {/* ------------------------------ Classes ------------------------------ */}
      <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
            <BookOpen size={13} />
          </span>

          <h2 className="text-sm font-bold text-gray-900">Classes</h2>

          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
            {classes.length}
          </span>
        </div>

        {classes.length === 0 ? (
          <p className="text-xs text-gray-500">
            Aucune classe enregistrée pour cette année scolaire.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {classes.map((classe) => (
              <BoutonEau
                key={classe.id}
                variante="puce"
                selectionne={classeId === classe.id}
                aria-pressed={classeId === classe.id}
                onClick={() => {
                  if (classeId === classe.id) {
                    setClasseId("");
                  } else {
                    setClasseId(classe.id);
                    setAnneeId(classe.anneeScolaireId);
                  }
                }}
              >
                <span className="flex flex-col items-start">
                  <span className="text-xs font-semibold">{classe.nom}</span>
                  <span className="text-[10px] opacity-70">
                    {classe.niveau} · {classe.anneeScolaire.libelle}
                  </span>
                </span>
              </BoutonEau>
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------ Filtres ------------------------------ */}
      <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom, prénom, matricule..."
              aria-label="Rechercher un élève"
              className={`${champ} pl-8`}
            />
          </div>

          <select
            value={anneeId}
            onChange={(e) => {
              setAnneeId(e.target.value);
              setClasseId("");
            }}
            aria-label="Année scolaire"
            className={champ}
          >
            <option value="">Année active par défaut</option>

            {annees.map((annee) => (
              <option key={annee.id} value={annee.id} disabled={annee.cloturee}>
                {annee.libelle}
                {annee.active ? " (active)" : ""}
                {annee.cloturee ? " (clôturée)" : ""}
              </option>
            ))}
          </select>

          <select
            value={classeId}
            onChange={(e) => setClasseId(e.target.value)}
            aria-label="Classe"
            className={champ}
          >
            <option value="">Toutes les classes</option>

            {classes
              .filter((c) => !anneeId || c.anneeScolaireId === anneeId)
              .map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom} - {classe.niveau}
                </option>
              ))}
          </select>

          <select
            value={filtreActif}
            onChange={(e) => setFiltreActif(e.target.value)}
            aria-label="Statut"
            className={champ}
          >
            <option value="">Tous les statuts</option>
            <option value="true">Actifs</option>
            <option value="false">Inactifs</option>
          </select>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-gray-500">
            {eleves.length} résultat(s) affiché(s)
          </p>

          <button
            type="button"
            onClick={reinitialiserFiltres}
            className="text-xs font-semibold text-gray-900 underline decoration-[#F2C800] decoration-2 underline-offset-4 transition-colors hover:decoration-gray-900"
          >
            Réinitialiser les filtres
          </button>
        </div>
      </section>

      {/* ------------------------------ Erreur ------------------------------ */}
      {erreur && (
        <div
          role="alert"
          className="anim-glisse flex items-start gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#FFE55C]">
            <AlertTriangle size={12} />
          </span>
          {erreur}
        </div>
      )}

      {/* ------------------------------ Tableau ------------------------------ */}
      <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2.5">
          <h2 className="text-sm font-bold text-gray-900">Liste des élèves</h2>
          <span className="text-[11px] text-gray-500">
            {eleves.length} élève(s)
          </span>
        </div>

        <div className="scrollbar-hover overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-gray-50 text-[11px] text-gray-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Matricule</th>
                <th className="px-3 py-2 font-semibold">Nom et prénom</th>
                <th className="px-3 py-2 font-semibold">Sexe</th>
                <th className="px-3 py-2 font-semibold">Classe</th>
                <th className="px-3 py-2 font-semibold">Année</th>
                <th className="px-3 py-2 font-semibold">Statut</th>
                <th className="px-3 py-2 text-center font-semibold">Dossier</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {chargement ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-xs text-gray-500"
                  >
                    Chargement des élèves...
                  </td>
                </tr>
              ) : eleves.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-8 text-center text-xs text-gray-500"
                  >
                    Aucun élève trouvé pour cette année scolaire.
                  </td>
                </tr>
              ) : (
                eleves.map((eleve, index) => {
                  const inscription = inscriptionActuelle(eleve);

                  return (
                    <tr
                      key={eleve.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-700">
                        {eleve.matricule}
                      </td>

                      <td className="px-3 py-2">
                        <p className="font-semibold text-gray-900">
                          {eleve.nom} {eleve.prenom}
                        </p>

                        {eleve.nomUsuel && (
                          <p className="text-[10px] text-gray-500">
                            {eleve.nomUsuel}
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-2 text-gray-600">
                        {libelleSexe(eleve.sexe)}
                      </td>

                      <td className="px-3 py-2 text-gray-600">
                        {inscription?.classe.nom || "Non inscrit"}
                      </td>

                      <td className="px-3 py-2 text-gray-600">
                        {inscription?.classe.anneeScolaire.libelle || "—"}
                      </td>

                      <td className="px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            eleve.actif
                              ? "bg-[#FFE55C] text-gray-900"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {eleve.actif ? "Actif" : "Inactif"}
                        </span>
                      </td>

                      <td className="px-3 py-2 text-center">
                        <BoutonEau onClick={() => void ouvrirFiche(eleve.id)}>
                          <Eye size={13} />
                          Consulter
                        </BoutonEau>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ------------------------- Chargement de la fiche ------------------------- */}
      {chargementFiche && (
        <div className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3">
          <div className="anim-pop rounded-xl bg-white px-5 py-4 text-center text-xs shadow-xl">
            <RefreshCw
              size={19}
              className="mx-auto mb-2 animate-spin text-[#F2C800]"
            />
            Chargement du dossier...
          </div>
        </div>
      )}

      {/* --------------------------- Erreur de la fiche --------------------------- */}
      {erreurFiche && (
        <div className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3">
          <div className="anim-pop w-full max-w-sm rounded-xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">Erreur</h3>

              <button
                type="button"
                onClick={() => setErreurFiche("")}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={17} />
              </button>
            </div>

            <p className="text-xs text-gray-700">{erreurFiche}</p>

            <div className="mt-4 flex justify-end">
              <BoutonEau variante="principal" onClick={() => setErreurFiche("")}>
                Fermer
              </BoutonEau>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------- Fiche détaillée ---------------------------- */}
      {eleveSelectionne && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-2 sm:p-4"
          onClick={() => setEleveSelectionne(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-fiche"
            className="anim-pop max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
              <div>
                <h2
                  id="titre-fiche"
                  className="text-sm font-bold text-gray-900"
                >
                  Dossier de l’élève
                </h2>

                <p className="text-[11px] text-gray-500">
                  Matricule : {eleveSelectionne.matricule}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setEleveSelectionne(null)}
                aria-label="Fermer"
                className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
              >
                <X size={17} />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#FFF6BF] p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                  <User size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-gray-900">
                    {eleveSelectionne.nom} {eleveSelectionne.prenom}
                  </h3>

                  <p className="text-xs text-gray-600">
                    {eleveSelectionne.nomUsuel || "Nom usuel non renseigné"}
                  </p>
                </div>

                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    eleveSelectionne.actif
                      ? "bg-[#FFE55C] text-gray-900"
                      : "bg-gray-200 text-gray-600"
                  }`}
                >
                  {eleveSelectionne.actif ? "Actif" : "Inactif"}
                </span>
              </div>

              <SectionFiche titre="Informations personnelles">
                <Information label="Matricule" valeur={eleveSelectionne.matricule} />
                <Information label="Nom" valeur={eleveSelectionne.nom} />
                <Information label="Prénom" valeur={eleveSelectionne.prenom} />
                <Information label="Sexe" valeur={libelleSexe(eleveSelectionne.sexe)} />
                <Information label="Nom usuel" valeur={eleveSelectionne.nomUsuel} />
                <Information label="Date de naissance" valeur={dateFr(eleveSelectionne.dateNaissance)} />
                <Information label="Lieu de naissance" valeur={eleveSelectionne.lieuNaissance} />
                <Information label="Âge" valeur={eleveSelectionne.ageRevolu?.toString()} />
                <Information label="Adresse" valeur={eleveSelectionne.adresse} />
                <Information label="Quartier" valeur={eleveSelectionne.quartier} />
              </SectionFiche>

              <SectionFiche titre="Parent ou tuteur">
                <Information label="Nom du parent" valeur={eleveSelectionne.nomParent} />
                <Information label="Profession du tuteur" valeur={eleveSelectionne.professionTuteur} />
                <Information label="Téléphone principal" valeur={eleveSelectionne.telephoneParent} />
                <Information label="Téléphone secondaire" valeur={eleveSelectionne.telephoneParent2} />
              </SectionFiche>

              <SectionFiche titre="Autres informations">
                <Information label="Cantine / table" valeur={eleveSelectionne.cantineTable} />
                <Information label="Circuit" valeur={eleveSelectionne.circuit} />
                <Information label="Cycle scolaire" valeur={eleveSelectionne.cycleScolaire} />
                <Information label="Tranche SADD" valeur={eleveSelectionne.trancheSADD} />
              </SectionFiche>

              <section>
                <h3 className="mb-2 flex items-center gap-2 border-b border-gray-100 pb-1.5 text-xs font-bold text-gray-800">
                  <CalendarDays size={14} />
                  Historique des inscriptions
                </h3>

                {eleveSelectionne.inscriptions.length === 0 ? (
                  <p className="rounded-md bg-gray-50 p-3 text-xs text-gray-500">
                    Aucune inscription enregistrée.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {eleveSelectionne.inscriptions.map((inscription) => (
                      <div
                        key={inscription.id}
                        className="rounded-lg border border-gray-200 p-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-semibold text-gray-900">
                              {inscription.classe.nom}
                            </p>

                            <p className="text-[11px] text-gray-500">
                              {inscription.classe.niveau}
                            </p>
                          </div>

                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-700">
                            {statutInscription(inscription.statut)}
                          </span>
                        </div>

                        <div className="mt-1.5 grid grid-cols-1 gap-1 text-[11px] sm:grid-cols-2">
                          <p className="text-gray-600">
                            Année :{" "}
                            <strong className="text-gray-900">
                              {inscription.classe.anneeScolaire.libelle}
                            </strong>
                          </p>

                          <p className="text-gray-600">
                            Inscription :{" "}
                            <strong className="text-gray-900">
                              {dateFr(inscription.dateInscription)}
                            </strong>
                          </p>
                        </div>

                        {inscription.remarque && (
                          <p className="mt-1 text-[11px] text-gray-500">
                            Remarque : {inscription.remarque}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="flex items-start gap-2 rounded-lg border border-[#F2C800] bg-[#FFF6BF] p-2.5 text-[11px] text-gray-800">
                <Eye size={13} className="mt-0.5 shrink-0" />
                Consultation uniquement : aucune modification n’est possible
                depuis l’espace admin.
              </div>
            </div>

            <div className="sticky bottom-0 flex justify-end border-t border-gray-100 bg-white px-4 py-2.5">
              <BoutonEau
                variante="principal"
                onClick={() => setEleveSelectionne(null)}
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

function SectionFiche({
  titre,
  children,
}: {
  titre: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 border-b border-gray-100 pb-1.5 text-xs font-bold text-gray-800">
        {titre}
      </h3>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {children}
      </div>
    </section>
  );
}

function Information({
  label,
  valeur,
}: {
  label: string;
  valeur?: string | null;
}) {
  return (
    <div className="rounded-md border border-gray-100 bg-gray-50 px-2.5 py-1.5">
      <p className="text-[10px] text-gray-500">{label}</p>

      <p className="break-words text-xs font-medium text-gray-900">
        {valeur || "Non renseigné"}
      </p>
    </div>
  );
}