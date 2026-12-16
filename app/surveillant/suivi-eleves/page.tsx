"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import {
  Search,
  Users,
  ClipboardList,
  Clock,
  AlertTriangle,
  Eye,
  X,
  RefreshCw,
  UserRound,
  CalendarDays,
  ShieldAlert,
  CheckCircle2,
  BookOpen,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Classe = { id: string; nom: string; niveau: string };

type EleveListe = {
  id: string;
  eleve: {
    id: string;
    matricule: string;
    nom: string;
    prenom: string;
    sexe: string;
    dateNaissance: string | null;
    telephoneParent: string | null;
    nomParent: string | null;
  };
  classe: Classe;
  statistiques: {
    absences: number;
    retards: number;
    incidents: number;
    incidentsOuverts: number;
  };
};

type Presence = {
  id: string;
  datePresence: string;
  statut: string;
  heureArrivee: string | null;
  justification: string | null;
  createdAt: string;
  marquePar: { nom: string; prenom: string; role: string } | null;
};

type Incident = {
  id: string;
  titre: string;
  description: string;
  type: string;
  gravite: string;
  statut: string;
  dateIncident: string;
  resolution: string | null;
  resoluLe: string | null;
  creePar: { nom: string; prenom: string; role: string };
  suiviPar: { nom: string; prenom: string; role: string } | null;
};

type FicheEleve = {
  anneeScolaire: { id: string; libelle: string };
  inscription: {
    id: string;
    dateInscription: string;
    remarque: string | null;
  };
  eleve: {
    id: string;
    matricule: string;
    nom: string;
    prenom: string;
    sexe: string;
    dateNaissance: string | null;
    lieuNaissance: string | null;
    adresse: string | null;
    quartier: string | null;
    nomParent: string | null;
    telephoneParent: string | null;
    telephoneParent2: string | null;
    professionTuteur: string | null;
  };
  classe: Classe;
  statistiques: {
    absences: number;
    retards: number;
    absencesJustifiees: number;
    incidents: number;
    incidentsOuverts: number;
  };
  historiquePresences: Presence[];
  incidents: Incident[];
};

type Donnees = {
  anneeScolaire: { id: string; libelle: string };
  classes: Classe[];
  eleves: EleveListe[];
  statistiques: {
    totalEleves: number;
    totalAbsences: number;
    totalRetards: number;
    totalIncidents: number;
  };
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function dateFormat(date?: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function dateHeureFormat(date?: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function nomComplet(nom: string, prenom: string) {
  return `${nom} ${prenom}`.trim();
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
/*  Badge & CarteStat                                                         */
/* -------------------------------------------------------------------------- */

function BadgeStatut({ statut }: { statut: string }) {
  const styles: Record<string, string> = {
    ABSENT: "bg-gray-200 text-gray-700 ring-gray-300",
    RETARD: "bg-[#FFE55C] text-gray-900 ring-[#F2C800]",
    JUSTIFIE: "bg-[#FFF6BF] text-gray-900 ring-[#F2C800]",
    OUVERT: "bg-gray-200 text-gray-700 ring-gray-300",
    EN_COURS: "bg-[#FFF6BF] text-gray-900 ring-[#F2C800]",
    RESOLU: "bg-[#FFE55C] text-gray-900 ring-[#F2C800]",
    CLOTURE: "bg-gray-100 text-gray-600 ring-gray-200",
  };
  const labels: Record<string, string> = {
    ABSENT: "Absent",
    RETARD: "Retard",
    JUSTIFIE: "Justifié",
    OUVERT: "Ouvert",
    EN_COURS: "En cours",
    RESOLU: "Résolu",
    CLOTURE: "Clôturé",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${
        styles[statut] || "bg-gray-100 text-gray-600 ring-gray-200"
      }`}
    >
      {labels[statut] || statut}
    </span>
  );
}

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
    <div
      className={`carte-anim anim-apparition rounded-xl border p-3 ${styles.carte}`}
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
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function SuiviElevesPage() {
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [recherche, setRecherche] = useState("");
  const [classeId, setClasseId] = useState("");
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const [fiche, setFiche] = useState<FicheEleve | null>(null);
  const [chargementFiche, setChargementFiche] = useState(false);
  const [erreurFiche, setErreurFiche] = useState("");

  const chargerDonnees = useCallback(async () => {
    try {
      setChargement(true);
      setErreur("");
      const params = new URLSearchParams();
      if (recherche.trim()) params.set("recherche", recherche.trim());
      if (classeId) params.set("classeId", classeId);

      const response = await fetch(
        `/api/surveillant/suivi-eleves?${params.toString()}`,
        { cache: "no-store" }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(
          resultat.message || "Impossible de charger les élèves."
        );
      }
      setDonnees(resultat);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, [recherche, classeId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") fermerFiche();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function consulterEleve(id: string) {
    try {
      setFiche(null);
      setErreurFiche("");
      setChargementFiche(true);
      const response = await fetch(
        `/api/surveillant/suivi-eleves/${id}`,
        { cache: "no-store" }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(
          resultat.message || "Impossible de charger la fiche."
        );
      }
      setFiche(resultat);
    } catch (error) {
      setErreurFiche(
        error instanceof Error
          ? error.message
          : "Erreur lors du chargement de la fiche."
      );
    } finally {
      setChargementFiche(false);
    }
  }

  function fermerFiche() {
    setFiche(null);
    setErreurFiche("");
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* EN-TÊTE */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <Users size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">Suivi des élèves</h1>
                {donnees?.anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {donnees.anneeScolaire.libelle}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Consultez les informations, les absences, les retards et les
                incidents des élèves.
              </p>
            </div>
          </div>

          <BoutonEau
            variante="principal"
            onClick={() => void chargerDonnees()}
            disabled={chargement}
            delai={250}
          >
            <RefreshCw
              size={14}
              className={chargement ? "animate-spin" : ""}
            />
            Actualiser
          </BoutonEau>
        </header>

        {/* STATISTIQUES */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <CarteStat
            titre="Élèves affichés"
            valeur={donnees?.statistiques.totalEleves ?? 0}
            icone={Users}
            variante="sombre"
          />
          <CarteStat
            titre="Absences"
            valeur={donnees?.statistiques.totalAbsences ?? 0}
            icone={ClipboardList}
          />
          <CarteStat
            titre="Retards"
            valeur={donnees?.statistiques.totalRetards ?? 0}
            icone={Clock}
            variante="jaune"
          />
          <CarteStat
            titre="Incidents"
            valeur={donnees?.statistiques.totalIncidents ?? 0}
            icone={AlertTriangle}
          />
        </section>

        {/* FILTRES */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="grid gap-2 md:grid-cols-[1fr_200px]">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={recherche}
                onChange={(event) => setRecherche(event.target.value)}
                placeholder="Rechercher par nom, prénom ou matricule..."
                aria-label="Rechercher un élève"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={classeId}
              onChange={(event) => setClasseId(event.target.value)}
              aria-label="Filtrer par classe"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Toutes les classes</option>
              {donnees?.classes.map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom} — {classe.niveau}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* ERREUR */}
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
              aria-label="Fermer"
              className="text-gray-400 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* TABLEAU */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 p-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Liste des élèves
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {donnees?.eleves.length ?? 0} élève(s)
              </p>
            </div>
          </div>

          {chargement ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-gray-500">
              <RefreshCw size={16} className="animate-spin" />
              Chargement des élèves...
            </div>
          ) : donnees?.eleves.length === 0 ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <Users size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-800">
                Aucun élève trouvé
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Modifiez votre recherche ou sélectionnez une autre classe.
              </p>
            </div>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">N°</th>
                    <th className="px-4 py-2.5 font-semibold">Élève</th>
                    <th className="px-4 py-2.5 font-semibold">Matricule</th>
                    <th className="px-4 py-2.5 font-semibold">Classe</th>
                    <th className="px-4 py-2.5 text-center font-semibold">
                      Absences
                    </th>
                    <th className="px-4 py-2.5 text-center font-semibold">
                      Retards
                    </th>
                    <th className="px-4 py-2.5 text-center font-semibold">
                      Incidents
                    </th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {donnees?.eleves.map((item, index) => (
                    <tr
                      key={item.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5 text-xs text-gray-500">
                        {index + 1}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900">
                            {`${item.eleve.prenom.charAt(0)}${item.eleve.nom.charAt(0)}`.toUpperCase()}
                          </span>
                          <span className="text-sm font-semibold text-gray-900">
                            {nomComplet(item.eleve.nom, item.eleve.prenom)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {item.eleve.matricule}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        <span className="font-medium text-gray-800">
                          {item.classe.nom}
                        </span>
                        <span className="ml-1 text-gray-400">
                          ({item.classe.niveau})
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs">
                        <span className="font-bold text-gray-900">
                          {item.statistiques.absences}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs">
                        <span className="font-bold text-gray-900">
                          {item.statistiques.retards}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center text-xs">
                        <span className="font-bold text-gray-900">
                          {item.statistiques.incidents}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <BoutonEau
                          variante="principal"
                          onClick={() => void consulterEleve(item.id)}
                          delai={250}
                        >
                          <Eye size={13} />
                          Consulter
                        </BoutonEau>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* MODAL FICHE */}
      {(chargementFiche || fiche || erreurFiche) && (
        <div
          className="anim-fondu fixed inset-0 z-[100] flex items-center justify-center bg-gray-900/50 p-3 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) fermerFiche();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-fiche-eleve"
            className="anim-pop my-auto flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-gray-100 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                  <UserRound size={16} />
                </span>
                <div>
                  <h2
                    id="titre-fiche-eleve"
                    className="text-base font-bold text-gray-900"
                  >
                    Fiche de suivi de l'élève
                  </h2>
                  <p className="text-xs text-gray-500">
                    Informations et historique scolaire
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={fermerFiche}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {chargementFiche ? (
                <div className="flex items-center justify-center gap-2 p-10 text-sm text-gray-500">
                  <RefreshCw size={16} className="animate-spin" />
                  Chargement de la fiche...
                </div>
              ) : erreurFiche ? (
                <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-xs text-gray-700">
                  {erreurFiche}
                </div>
              ) : fiche ? (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3 sm:flex-row sm:items-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                      <UserRound size={22} />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-base font-extrabold text-gray-900">
                        {nomComplet(fiche.eleve.nom, fiche.eleve.prenom)}
                      </h3>
                      <p className="text-xs text-gray-500">
                        Matricule : {fiche.eleve.matricule}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-gray-900">
                        {fiche.classe.nom} — {fiche.classe.niveau}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] text-gray-400">
                        Année scolaire
                      </p>
                      <p className="text-sm font-bold text-gray-800">
                        {fiche.anneeScolaire.libelle}
                      </p>
                    </div>
                  </div>

                  {/* Stats individuelles */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <CarteStat
                      titre="Absences"
                      valeur={fiche.statistiques.absences}
                      icone={ClipboardList}
                      variante="sombre"
                    />
                    <CarteStat
                      titre="Retards"
                      valeur={fiche.statistiques.retards}
                      icone={Clock}
                    />
                    <CarteStat
                      titre="Justifiés"
                      valeur={fiche.statistiques.absencesJustifiees}
                      icone={CalendarDays}
                      variante="jaune"
                    />
                    <CarteStat
                      titre="Incidents"
                      valeur={fiche.statistiques.incidents}
                      icone={ShieldAlert}
                    />
                    <CarteStat
                      titre="Incidents ouverts"
                      valeur={fiche.statistiques.incidentsOuverts}
                      icone={AlertTriangle}
                    />
                  </div>

                  {/* Infos personnelles */}
                  <section className="rounded-xl border border-gray-200 p-3">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-gray-900">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
                        <UserRound size={13} />
                      </span>
                      Informations personnelles
                    </h3>
                    <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <Info label="Sexe" valeur={fiche.eleve.sexe} />
                      <Info
                        label="Date de naissance"
                        valeur={dateFormat(fiche.eleve.dateNaissance)}
                      />
                      <Info
                        label="Lieu de naissance"
                        valeur={fiche.eleve.lieuNaissance}
                      />
                      <Info
                        label="Adresse"
                        valeur={fiche.eleve.adresse}
                      />
                      <Info
                        label="Quartier"
                        valeur={fiche.eleve.quartier}
                      />
                      <Info
                        label="Date d'inscription"
                        valeur={dateFormat(fiche.inscription.dateInscription)}
                      />
                    </div>
                  </section>

                  {/* Parents */}
                  <section className="rounded-xl border border-gray-200 p-3">
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-gray-900">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
                        <Users size={13} />
                      </span>
                      Informations du parent ou tuteur
                    </h3>
                    <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <Info
                        label="Nom du parent"
                        valeur={fiche.eleve.nomParent}
                      />
                      <Info
                        label="Téléphone principal"
                        valeur={fiche.eleve.telephoneParent}
                      />
                      <Info
                        label="Deuxième téléphone"
                        valeur={fiche.eleve.telephoneParent2}
                      />
                      <Info
                        label="Profession du tuteur"
                        valeur={fiche.eleve.professionTuteur}
                      />
                    </div>
                  </section>

                  {/* Historique présences */}
                  <section className="overflow-hidden rounded-xl border border-gray-200">
                    <div className="flex items-center justify-between border-b border-gray-100 p-3">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
                          <CalendarDays size={13} />
                        </span>
                        Historique des absences et retards
                      </h3>
                      <span className="text-xs text-gray-400">
                        {fiche.historiquePresences.length} entrée(s)
                      </span>
                    </div>
                    {fiche.historiquePresences.length === 0 ? (
                      <p className="p-5 text-center text-xs text-gray-400">
                        Aucun signalement enregistré.
                      </p>
                    ) : (
                      <div className="scrollbar-hover overflow-x-auto">
                        <table className="w-full min-w-[650px] text-left text-xs">
                          <thead className="bg-gray-50 text-gray-500">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">
                                Date
                              </th>
                              <th className="px-4 py-2.5 font-semibold">
                                Type
                              </th>
                              <th className="px-4 py-2.5 font-semibold">
                                Heure d'arrivée
                              </th>
                              <th className="px-4 py-2.5 font-semibold">
                                Motif / justification
                              </th>
                              <th className="px-4 py-2.5 font-semibold">
                                Enregistré par
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {fiche.historiquePresences.map((presence) => (
                              <tr
                                key={presence.id}
                                className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                              >
                                <td className="px-4 py-2.5">
                                  {dateFormat(presence.datePresence)}
                                </td>
                                <td className="px-4 py-2.5">
                                  <BadgeStatut statut={presence.statut} />
                                </td>
                                <td className="px-4 py-2.5">
                                  {presence.heureArrivee
                                    ? new Date(
                                        presence.heureArrivee
                                      ).toLocaleTimeString("fr-FR", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })
                                    : "—"}
                                </td>
                                <td className="max-w-[220px] px-4 py-2.5 text-gray-600">
                                  {presence.justification || "—"}
                                </td>
                                <td className="px-4 py-2.5 text-gray-600">
                                  {presence.marquePar
                                    ? nomComplet(
                                        presence.marquePar.nom,
                                        presence.marquePar.prenom
                                      )
                                    : "—"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Historique incidents */}
                  <section className="overflow-hidden rounded-xl border border-gray-200">
                    <div className="flex items-center justify-between border-b border-gray-100 p-3">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-gray-900">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
                          <ShieldAlert size={13} />
                        </span>
                        Historique des incidents
                      </h3>
                      <span className="text-xs text-gray-400">
                        {fiche.incidents.length} incident(s)
                      </span>
                    </div>
                    {fiche.incidents.length === 0 ? (
                      <p className="p-5 text-center text-xs text-gray-400">
                        Aucun incident enregistré pour cet élève.
                      </p>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {fiche.incidents.map((incident) => (
                          <div
                            key={incident.id}
                            className="space-y-2 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-bold text-gray-900">
                                  {incident.titre}
                                </p>
                                <p className="mt-0.5 text-[10px] text-gray-400">
                                  {dateHeureFormat(incident.dateIncident)}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <BadgeStatut statut={incident.statut} />
                                <span className="rounded-full bg-[#FFF6BF] px-2.5 py-0.5 text-[10px] font-semibold text-gray-900 ring-1 ring-[#F2C800]">
                                  {incident.gravite}
                                </span>
                              </div>
                            </div>
                            <p className="whitespace-pre-wrap text-xs leading-5 text-gray-600">
                              {incident.description}
                            </p>
                            <div className="grid gap-2 text-[11px] text-gray-500 sm:grid-cols-2">
                              <p>
                                Type :{" "}
                                <span className="font-semibold text-gray-700">
                                  {incident.type}
                                </span>
                              </p>
                              <p>
                                Créé par :{" "}
                                <span className="font-semibold text-gray-700">
                                  {nomComplet(
                                    incident.creePar.nom,
                                    incident.creePar.prenom
                                  )}
                                </span>
                              </p>
                              {incident.suiviPar && (
                                <p>
                                  Suivi par :{" "}
                                  <span className="font-semibold text-gray-700">
                                    {nomComplet(
                                      incident.suiviPar.nom,
                                      incident.suiviPar.prenom
                                    )}
                                  </span>
                                </p>
                              )}
                              {incident.resoluLe && (
                                <p>
                                  Résolu le :{" "}
                                  <span className="font-semibold text-gray-700">
                                    {dateFormat(incident.resoluLe)}
                                  </span>
                                </p>
                              )}
                            </div>
                            {incident.resolution && (
                              <div className="rounded-lg bg-[#FFF6BF] p-2.5 text-xs text-gray-900">
                                <p className="mb-1 font-bold">Résolution</p>
                                {incident.resolution}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {fiche.inscription.remarque && (
                    <div className="rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3">
                      <p className="text-xs font-bold text-gray-900">
                        Remarque sur l'inscription
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-gray-800">
                        {fiche.inscription.remarque}
                      </p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 justify-end border-t border-gray-100 p-3">
              <BoutonEau onClick={fermerFiche} delai={250}>
                Fermer
              </BoutonEau>
            </div>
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
        .carte-anim {
          transition:
            transform 0.2s ease,
            box-shadow 0.2s ease;
        }
        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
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
      `}</style>
    </main>
  );
}

/* -------------------------------------------------------------------------- */
/*  Info                                                                      */
/* -------------------------------------------------------------------------- */

function Info({
  label,
  valeur,
}: {
  label: string;
  valeur: string | null | undefined;
}) {
  return (
    <div>
      <p className="text-[10px] text-gray-400">{label}</p>
      <p className="mt-0.5 font-medium text-gray-700">{valeur || "—"}</p>
    </div>
  );
}