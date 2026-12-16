"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  AlertTriangle,
  Search,
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  X,
  ShieldAlert,
  ClipboardList,
  CheckCircle2,
  Clock,
  UserRound,
  Check,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Inscription = {
  id: string;
  eleve: { matricule: string; nom: string; prenom: string };
  classe: { nom: string; niveau: string };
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
  inscription: Inscription | null;
  creePar: { id: string; nom: string; prenom: string; role: string };
  suiviPar: { id: string; nom: string; prenom: string; role: string } | null;
};

type Donnees = {
  anneeScolaire: { id: string; libelle: string };
  incidents: Incident[];
  classes: { id: string; nom: string; niveau: string }[];
  inscriptions: Inscription[];
  statistiques: {
    total: number;
    ouverts: number;
    enCours: number;
    resolus: number;
    graves: number;
  };
};

/* -------------------------------------------------------------------------- */
/*  Constantes                                                                */
/* -------------------------------------------------------------------------- */

const TYPES = [
  { value: "ABSENCE", label: "Absence inhabituelle" },
  { value: "RETARD", label: "Retard inhabituel" },
  { value: "DISCIPLINE", label: "Problème disciplinaire" },
  { value: "SECURITE", label: "Problème de sécurité" },
  { value: "MATERIEL", label: "Problème matériel" },
  { value: "AUTRE", label: "Autre incident / imprévu" },
];

const GRAVITES = [
  { value: "FAIBLE", label: "Faible" },
  { value: "MOYENNE", label: "Moyenne" },
  { value: "ELEVEE", label: "Élevée" },
  { value: "CRITIQUE", label: "Critique" },
];

const STATUTS = [
  { value: "", label: "Tous les statuts" },
  { value: "OUVERT", label: "Ouvert" },
  { value: "EN_COURS", label: "En cours" },
  { value: "RESOLU", label: "Résolu" },
  { value: "CLOTURE", label: "Clôturé" },
];

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function dateFormat(date?: string | null) {
  if (!date) return "—";
  return new Date(date).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function datePourInput(date?: string | null) {
  if (!date) return "";
  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return "";
  const decalage = valeur.getTimezoneOffset() * 60000;
  return new Date(valeur.getTime() - decalage).toISOString().slice(0, 16);
}

function labelType(type: string) {
  return TYPES.find((item) => item.value === type)?.label || type;
}

function labelGravite(gravite: string) {
  return GRAVITES.find((item) => item.value === gravite)?.label || gravite;
}

function normaliserTexte(texte: string) {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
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
    OUVERT: "bg-gray-200 text-gray-700 ring-gray-300",
    EN_COURS: "bg-[#FFF6BF] text-gray-900 ring-[#F2C800]",
    RESOLU: "bg-[#FFE55C] text-gray-900 ring-[#F2C800]",
    CLOTURE: "bg-gray-100 text-gray-600 ring-gray-200",
  };
  const labels: Record<string, string> = {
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
  icone,
  variante = "clair",
}: {
  titre: string;
  valeur: string;
  icone: ReactNode;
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
          {icone}
        </div>
      </div>
      <p className={`mt-2 text-xl font-extrabold ${styles.valeur}`}>{valeur}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function IncidentsPage() {
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [recherche, setRecherche] = useState("");
  const [classeId, setClasseId] = useState("");
  const [statut, setStatut] = useState("");
  const [type, setType] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [chargementDetail, setChargementDetail] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [formModifie, setFormModifie] = useState(false);
  const [confirmationSuppression, setConfirmationSuppression] =
    useState<Incident | null>(null);
  const [suppressionId, setSuppressionId] = useState<string | null>(null);
  const [confirmationAbandon, setConfirmationAbandon] = useState(false);

  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [typeForm, setTypeForm] = useState("AUTRE");
  const [gravite, setGravite] = useState("FAIBLE");
  const [inscriptionId, setInscriptionId] = useState("");
  const [dateIncident, setDateIncident] = useState("");

  const [rechercheEleve, setRechercheEleve] = useState("");
  const [suggestionsOuvertes, setSuggestionsOuvertes] = useState(false);

  const chargerDonnees = useCallback(async () => {
    try {
      setChargement(true);
      setErreur("");
      const params = new URLSearchParams();
      if (recherche.trim()) params.set("recherche", recherche.trim());
      if (classeId) params.set("classeId", classeId);
      if (statut) params.set("statut", statut);
      if (type) params.set("type", type);

      const response = await fetch(
        `/api/surveillant/incidents?${params.toString()}`,
        { cache: "no-store" }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Erreur de chargement.");
      }
      setDonnees(resultat);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Erreur de chargement."
      );
    } finally {
      setChargement(false);
    }
  }, [recherche, classeId, statut, type]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  /* Échap pour fermer les modales */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || suppressionId) return;
      if (confirmationSuppression) setConfirmationSuppression(null);
      else if (confirmationAbandon) setConfirmationAbandon(false);
      else if (detail) setDetail(null);
      else if (modalOuvert) fermerFormulaire();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    confirmationSuppression,
    confirmationAbandon,
    detail,
    modalOuvert,
    enregistrement,
    suppressionId,
  ]);

  const elevesFiltres = (donnees?.inscriptions || [])
    .filter((item) => {
      const rechercheNormalisee = normaliserTexte(rechercheEleve);
      if (!rechercheNormalisee) return false;
      const nomComplet = normaliserTexte(
        `${item.eleve.nom} ${item.eleve.prenom}`
      );
      const prenomNom = normaliserTexte(
        `${item.eleve.prenom} ${item.eleve.nom}`
      );
      const matricule = normaliserTexte(item.eleve.matricule);
      return (
        nomComplet.includes(rechercheNormalisee) ||
        prenomNom.includes(rechercheNormalisee) ||
        matricule.includes(rechercheNormalisee)
      );
    })
    .slice(0, 10);

  const eleveSelectionne = donnees?.inscriptions.find(
    (item) => item.id === inscriptionId
  );

  function selectionnerEleve(item: Inscription) {
    setInscriptionId(item.id);
    setRechercheEleve(`${item.eleve.nom} ${item.eleve.prenom}`);
    setSuggestionsOuvertes(false);
    setFormModifie(true);
  }

  function reinitialiserFormulaire() {
    setTitre("");
    setDescription("");
    setTypeForm("AUTRE");
    setGravite("FAIBLE");
    setInscriptionId("");
    setDateIncident("");
    setRechercheEleve("");
    setSuggestionsOuvertes(false);
    setEditionId(null);
    setFormModifie(false);
  }

  function fermerFormulaire() {
    if (formModifie) {
      setConfirmationAbandon(true);
      return;
    }
    setModalOuvert(false);
    reinitialiserFormulaire();
  }

  function ouvrirCreation() {
    reinitialiserFormulaire();
    setModalOuvert(true);
  }

  function ouvrirEdition(incident: Incident) {
    setEditionId(incident.id);
    setTitre(incident.titre);
    setDescription(incident.description);
    setTypeForm(incident.type);
    setGravite(incident.gravite);
    setInscriptionId(incident.inscription?.id || "");
    setRechercheEleve(
      incident.inscription
        ? `${incident.inscription.eleve.nom} ${incident.inscription.eleve.prenom}`
        : ""
    );
    setSuggestionsOuvertes(false);
    setDateIncident(datePourInput(incident.dateIncident));
    setFormModifie(false);
    setModalOuvert(true);
  }

  async function enregistrerIncident(event: React.FormEvent) {
    event.preventDefault();
    if (!titre.trim() || !description.trim()) {
      setErreur("Le titre et la description sont obligatoires.");
      return;
    }

    try {
      setEnregistrement(true);
      setErreur("");
      setMessage("");

      const body = {
        titre: titre.trim(),
        description: description.trim(),
        type: typeForm,
        gravite,
        inscriptionId: inscriptionId || null,
        dateIncident: dateIncident
          ? new Date(dateIncident).toISOString()
          : new Date().toISOString(),
      };

      const response = await fetch(
        editionId
          ? `/api/surveillant/incidents/${editionId}`
          : "/api/surveillant/incidents",
        {
          method: editionId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Enregistrement impossible.");
      }

      setModalOuvert(false);
      reinitialiserFormulaire();
      setMessage(resultat.message || "Enregistrement effectué.");
      await chargerDonnees();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Erreur d'enregistrement."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function consulterIncident(id: string) {
    try {
      setChargementDetail(true);
      setDetail(null);
      setErreur("");
      const response = await fetch(
        `/api/surveillant/incidents/${id}`,
        { cache: "no-store" }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Consultation impossible.");
      }
      setDetail(resultat.incident);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Erreur de consultation."
      );
    } finally {
      setChargementDetail(false);
    }
  }

  async function confirmerSuppression() {
    const incident = confirmationSuppression;
    if (!incident) return;

    try {
      setSuppressionId(incident.id);
      setErreur("");
      setMessage("");

      const response = await fetch(
        `/api/surveillant/incidents/${incident.id}`,
        { method: "DELETE" }
      );
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Suppression impossible.");
      }

      setConfirmationSuppression(null);
      setMessage(resultat.message || "Signalement supprimé.");
      if (detail?.id === incident.id) setDetail(null);
      await chargerDonnees();
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Erreur de suppression."
      );
    } finally {
      setSuppressionId(null);
    }
  }

  const peutModifier = (incident: Incident) => incident.statut === "OUVERT";

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-4">
        {/* ------------------------------ En-tête ------------------------------ */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <ShieldAlert size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">
                  Incidents et imprévus
                </h1>
                {donnees?.anneeScolaire && (
                  <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
                    {donnees.anneeScolaire.libelle}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                Signalez les événements inhabituels et suivez leur traitement.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BoutonEau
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
            <BoutonEau
              variante="principal"
              onClick={ouvrirCreation}
              delai={300}
            >
              <Plus size={14} />
              Nouvel incident
            </BoutonEau>
          </div>
        </header>

        {/* ------------------------------ Messages ------------------------------ */}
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

        {message && (
          <div className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-[#F2C800] bg-[#FFF6BF] p-3 text-sm text-gray-800">
            <span className="flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              {message}
            </span>
            <button
              type="button"
              onClick={() => setMessage("")}
              aria-label="Fermer"
              className="text-gray-500 transition-colors hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ------------------------------ Chiffres ------------------------------ */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <CarteStat
            titre="Total signalements"
            valeur={String(donnees?.statistiques.total ?? 0)}
            icone={<ClipboardList size={15} />}
            variante="sombre"
          />
          <CarteStat
            titre="Ouverts"
            valeur={String(donnees?.statistiques.ouverts ?? 0)}
            icone={<AlertTriangle size={15} />}
            variante="jaune"
          />
          <CarteStat
            titre="En cours"
            valeur={String(donnees?.statistiques.enCours ?? 0)}
            icone={<Clock size={15} />}
          />
          <CarteStat
            titre="Résolus / clôturés"
            valeur={String(donnees?.statistiques.resolus ?? 0)}
            icone={<CheckCircle2 size={15} />}
          />
          <CarteStat
            titre="Graves / critiques"
            valeur={String(donnees?.statistiques.graves ?? 0)}
            icone={<ShieldAlert size={15} />}
          />
        </section>

        {/* ------------------------------ Filtres ------------------------------ */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un incident..."
                aria-label="Rechercher un incident"
                className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={classeId}
              onChange={(e) => setClasseId(e.target.value)}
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
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label="Filtrer par type"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Tous les types</option>
              {TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <select
              value={statut}
              onChange={(e) => setStatut(e.target.value)}
              aria-label="Filtrer par statut"
              className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
            >
              {STATUTS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* ------------------------------ Liste ------------------------------ */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 p-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Liste des signalements
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {donnees?.incidents.length ?? 0} résultat(s)
              </p>
            </div>
          </div>

          {chargement ? (
            <div className="flex items-center justify-center gap-2 p-8 text-sm text-gray-500">
              <RefreshCw size={16} className="animate-spin" />
              Chargement...
            </div>
          ) : !donnees?.incidents.length ? (
            <div className="p-8 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-800">
                Aucun incident ou imprévu
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Aucun signalement ne correspond aux filtres sélectionnés.
              </p>
            </div>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Titre / type</th>
                    <th className="px-4 py-2.5 font-semibold">Élève concerné</th>
                    <th className="px-4 py-2.5 font-semibold">Classe</th>
                    <th className="px-4 py-2.5 font-semibold">Gravité</th>
                    <th className="px-4 py-2.5 font-semibold">Statut</th>
                    <th className="px-4 py-2.5 font-semibold">Signalé par</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {donnees.incidents.map((incident, index) => (
                    <tr
                      key={incident.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-600">
                        {dateFormat(incident.dateIncident)}
                      </td>
                      <td className="max-w-[230px] px-4 py-2.5">
                        <p className="text-sm font-semibold text-gray-900">
                          {incident.titre}
                        </p>
                        <p className="mt-0.5 text-xs text-gray-400">
                          {labelType(incident.type)}
                        </p>
                      </td>
                      <td className="px-4 py-2.5">
                        {incident.inscription ? (
                          <>
                            <p className="text-xs font-medium text-gray-800">
                              {incident.inscription.eleve.nom}{" "}
                              {incident.inscription.eleve.prenom}
                            </p>
                            <p className="text-[11px] text-gray-400">
                              {incident.inscription.eleve.matricule}
                            </p>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400">
                            Aucun élève associé
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {incident.inscription?.classe.nom || "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${
                            incident.gravite === "CRITIQUE"
                              ? "bg-gray-200 text-gray-700 ring-gray-300"
                              : incident.gravite === "ELEVEE"
                              ? "bg-[#FFF6BF] text-gray-900 ring-[#F2C800]"
                              : incident.gravite === "MOYENNE"
                              ? "bg-[#FFE55C] text-gray-900 ring-[#F2C800]"
                              : "bg-gray-100 text-gray-600 ring-gray-200"
                          }`}
                        >
                          {labelGravite(incident.gravite)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <BadgeStatut statut={incident.statut} />
                      </td>
                      <td className="px-4 py-2.5 text-xs text-gray-600">
                        {incident.creePar.prenom} {incident.creePar.nom}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          <BoutonEau
                            variante="icone"
                            title="Consulter"
                            aria-label="Consulter l'incident"
                            onClick={() => void consulterIncident(incident.id)}
                            delai={250}
                          >
                            <Eye size={14} />
                          </BoutonEau>
                          {peutModifier(incident) && (
                            <>
                              <BoutonEau
                                variante="icone"
                                title="Modifier"
                                aria-label="Modifier l'incident"
                                onClick={() => ouvrirEdition(incident)}
                                delai={250}
                              >
                                <Pencil size={14} />
                              </BoutonEau>
                              <BoutonEau
                                variante="icone"
                                title="Supprimer"
                                aria-label="Supprimer l'incident"
                                onClick={() =>
                                  setConfirmationSuppression(incident)
                                }
                                delai={250}
                              >
                                <Trash2 size={14} />
                              </BoutonEau>
                            </>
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
      </div>

      {/* ---------------------- MODALE AJOUT / MODIFICATION ---------------------- */}
      {modalOuvert && (
        <div
          className="anim-fondu fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !enregistrement) {
              fermerFormulaire();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-modal-incident"
            className="anim-pop my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-3">
              <div>
                <h2
                  id="titre-modal-incident"
                  className="text-base font-bold text-gray-900"
                >
                  {editionId
                    ? "Modifier le signalement"
                    : "Nouvel incident / imprévu"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-700">
                  Renseignez librement les informations de l'événement.
                </p>
              </div>
              <button
                type="button"
                onClick={fermerFormulaire}
                disabled={enregistrement}
                aria-label="Fermer"
                className="rounded-lg p-1.5 text-gray-700 transition hover:bg-white/70 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={enregistrerIncident} className="space-y-3 p-4">
              <div>
                <label
                  htmlFor="titre-incident"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Titre du signalement *
                </label>
                <input
                  id="titre-incident"
                  required
                  maxLength={200}
                  value={titre}
                  onChange={(e) => {
                    setTitre(e.target.value);
                    setFormModifie(true);
                  }}
                  placeholder="Ex. : Conflit entre deux élèves"
                  className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="type-incident"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Type d'événement *
                  </label>
                  <select
                    id="type-incident"
                    value={typeForm}
                    onChange={(e) => {
                      setTypeForm(e.target.value);
                      setFormModifie(true);
                    }}
                    className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                  >
                    {TYPES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="gravite-incident"
                    className="mb-1 block text-xs font-semibold text-gray-700"
                  >
                    Niveau de gravité *
                  </label>
                  <select
                    id="gravite-incident"
                    value={gravite}
                    onChange={(e) => {
                      setGravite(e.target.value);
                      setFormModifie(true);
                    }}
                    className="champ w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
                  >
                    {GRAVITES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="relative">
                <label
                  htmlFor="recherche-eleve"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Élève concerné (facultatif)
                </label>
                <div className="relative">
                  <UserRound
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="recherche-eleve"
                    type="text"
                    autoComplete="off"
                    value={rechercheEleve}
                    onFocus={() => {
                      if (rechercheEleve.trim()) {
                        setSuggestionsOuvertes(true);
                      }
                    }}
                    onChange={(e) => {
                      const valeur = e.target.value;
                      setRechercheEleve(valeur);
                      setInscriptionId("");
                      setSuggestionsOuvertes(valeur.trim().length > 0);
                      setFormModifie(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setSuggestionsOuvertes(false);
                      }
                      if (
                        e.key === "Enter" &&
                        suggestionsOuvertes &&
                        elevesFiltres.length > 0
                      ) {
                        e.preventDefault();
                        selectionnerEleve(elevesFiltres[0]);
                      }
                    }}
                    placeholder="Tapez le nom ou le prénom de l'élève..."
                    className="champ w-full rounded-lg border border-gray-200 py-1.5 pl-9 pr-9 text-xs"
                  />
                  {rechercheEleve && (
                    <button
                      type="button"
                      title="Effacer la recherche"
                      onClick={() => {
                        setRechercheEleve("");
                        setInscriptionId("");
                        setSuggestionsOuvertes(false);
                        setFormModifie(true);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {suggestionsOuvertes && rechercheEleve.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl">
                    {elevesFiltres.length > 0 ? (
                      <>
                        <div className="border-b border-gray-100 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                            {elevesFiltres.length} résultat(s) trouvé(s)
                          </p>
                        </div>
                        {elevesFiltres.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => selectionnerEleve(item)}
                            className={`flex w-full items-center gap-2.5 border-b border-gray-50 px-3 py-2 text-left transition hover:bg-[#FFFBE0] ${
                              inscriptionId === item.id ? "bg-[#FFFBE0]" : ""
                            }`}
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                              <UserRound size={15} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-gray-900">
                                {item.eleve.nom} {item.eleve.prenom}
                              </p>
                              <p className="text-[11px] text-gray-500">
                                {item.classe.nom} — {item.eleve.matricule}
                              </p>
                            </div>
                            {inscriptionId === item.id && (
                              <Check size={16} className="text-gray-900" />
                            )}
                          </button>
                        ))}
                      </>
                    ) : (
                      <div className="px-4 py-4 text-center">
                        <Search size={20} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-xs font-semibold text-gray-700">
                          Aucun élève trouvé
                        </p>
                        <p className="mt-1 text-[11px] text-gray-400">
                          Essayez avec un autre nom, prénom ou matricule.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {eleveSelectionne && !suggestionsOuvertes && (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#F2C800] bg-[#FFF6BF] p-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckCircle2 size={15} className="shrink-0 text-gray-900" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-gray-900">
                          {eleveSelectionne.eleve.nom}{" "}
                          {eleveSelectionne.eleve.prenom}
                        </p>
                        <p className="text-[11px] text-gray-700">
                          {eleveSelectionne.classe.nom} —{" "}
                          {eleveSelectionne.eleve.matricule}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      title="Changer d'élève"
                      onClick={() => {
                        setRechercheEleve("");
                        setInscriptionId("");
                        setSuggestionsOuvertes(false);
                        setFormModifie(true);
                      }}
                      className="shrink-0 rounded-lg p-1.5 text-gray-700 hover:bg-white/70"
                    >
                      <Pencil size={13} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="date-incident"
                  className="mb-1 block text-xs font-semibold text-gray-700"
                >
                  Date et heure de l'événement
                </label>
                <input
                  id="date-incident"
                  type="datetime-local"
                  value={dateIncident}
                  onChange={(e) => {
                    setDateIncident(e.target.value);
                    setFormModifie(true);
                  }}
                  className="champ w-full rounded-lg border border-gray-200 px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="description-incident"
                    className="block text-xs font-semibold text-gray-700"
                  >
                    Description détaillée *
                  </label>
                  <span className="text-[10px] text-gray-400">
                    {description.length} caractères
                  </span>
                </div>
                <textarea
                  id="description-incident"
                  required
                  rows={6}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setFormModifie(true);
                  }}
                  placeholder="Décrivez librement ce qui s'est passé..."
                  className="champ w-full resize-y rounded-lg border border-gray-200 px-3 py-1.5 text-xs leading-5"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                <BoutonEau
                  onClick={fermerFormulaire}
                  disabled={enregistrement}
                  delai={250}
                >
                  Annuler
                </BoutonEau>
                <BoutonEau
                  type="submit"
                  variante="principal"
                  disabled={
                    enregistrement || !titre.trim() || !description.trim()
                  }
                >
                  {enregistrement && (
                    <RefreshCw size={13} className="animate-spin" />
                  )}
                  {editionId
                    ? "Enregistrer les modifications"
                    : "Envoyer le signalement"}
                </BoutonEau>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* ---------------------- MODALE CONFIRMATION ABANDON ---------------------- */}
      {confirmationAbandon && (
        <div
          className="anim-fondu fixed inset-0 z-[120] flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmationAbandon(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-abandon"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="titre-abandon" className="text-base font-bold text-gray-900">
                  Abandonner les modifications ?
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  Les informations saisies seront perdues.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <BoutonEau
                onClick={() => setConfirmationAbandon(false)}
                delai={250}
              >
                Continuer l'édition
              </BoutonEau>
              <BoutonEau
                variante="principal"
                onClick={() => {
                  setConfirmationAbandon(false);
                  setModalOuvert(false);
                  reinitialiserFormulaire();
                }}
              >
                Abandonner
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ---------------------- MODALE CONFIRMATION SUPPRESSION ---------------------- */}
      {confirmationSuppression && (
        <div
          className="anim-fondu fixed inset-0 z-[120] flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !suppressionId) {
              setConfirmationSuppression(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-suppression"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <Trash2 size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="titre-suppression"
                  className="text-base font-bold text-gray-900"
                >
                  Supprimer le signalement ?
                </h2>
                <p className="mt-0.5 truncate text-xs text-gray-500">
                  « {confirmationSuppression.titre} »
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmationSuppression(null)}
                disabled={Boolean(suppressionId)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-5 text-gray-600">
              Cette action est irréversible. Le signalement sera définitivement
              supprimé.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <BoutonEau
                onClick={() => setConfirmationSuppression(null)}
                disabled={Boolean(suppressionId)}
                delai={250}
              >
                Annuler
              </BoutonEau>
              <BoutonEau
                variante="principal"
                onClick={() => void confirmerSuppression()}
                disabled={Boolean(suppressionId)}
              >
                {suppressionId ? (
                  <>
                    <RefreshCw size={13} className="animate-spin" />
                    Suppression...
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    Supprimer
                  </>
                )}
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ---------------------- MODALE DÉTAIL ---------------------- */}
      {(detail || chargementDetail) && (
        <div
          className="anim-fondu fixed inset-0 z-[110] flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !chargementDetail) {
              setDetail(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-detail-incident"
            className="anim-pop my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                  <ShieldAlert size={16} />
                </span>
                <div>
                  <h2
                    id="titre-detail-incident"
                    className="text-base font-bold text-gray-900"
                  >
                    Détail du signalement
                  </h2>
                  <p className="text-xs text-gray-500">
                    Informations complètes et suivi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            {chargementDetail ? (
              <div className="p-10 text-center text-sm text-gray-500">
                <RefreshCw size={18} className="mx-auto mb-2 animate-spin" />
                Chargement...
              </div>
            ) : detail ? (
              <div className="space-y-3 p-4">
                <div>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    <BadgeStatut statut={detail.statut} />
                    <span className="rounded-full bg-[#FFF6BF] px-2.5 py-0.5 text-[11px] font-semibold text-gray-900 ring-1 ring-[#F2C800]">
                      {labelGravite(detail.gravite)}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-gray-900">
                    {detail.titre}
                  </h3>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {labelType(detail.type)}
                  </p>
                </div>

                <div className="grid gap-3 rounded-xl bg-gray-50 p-3 text-xs sm:grid-cols-2">
                  <div>
                    <p className="text-gray-400">Date de l'événement</p>
                    <p className="mt-1 font-semibold text-gray-800">
                      {dateFormat(detail.dateIncident)}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Signalé par</p>
                    <p className="mt-1 font-semibold text-gray-800">
                      {detail.creePar.prenom} {detail.creePar.nom}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Élève concerné</p>
                    <p className="mt-1 font-semibold text-gray-800">
                      {detail.inscription
                        ? `${detail.inscription.eleve.nom} ${detail.inscription.eleve.prenom}`
                        : "Aucun élève associé"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400">Classe</p>
                    <p className="mt-1 font-semibold text-gray-800">
                      {detail.inscription?.classe.nom || "—"}
                    </p>
                  </div>
                </div>

                <section>
                  <h4 className="mb-1 text-xs font-bold text-gray-900">
                    Description
                  </h4>
                  <p className="whitespace-pre-wrap rounded-xl border border-gray-200 p-3 text-xs leading-6 text-gray-700">
                    {detail.description}
                  </p>
                </section>

                <section className="rounded-xl border border-gray-200 p-3">
                  <h4 className="mb-2 text-xs font-bold text-gray-900">
                    Suivi par l'administration
                  </h4>
                  {detail.suiviPar ? (
                    <p className="text-xs text-gray-700">
                      Responsable :{" "}
                      <strong>
                        {detail.suiviPar.prenom} {detail.suiviPar.nom}
                      </strong>
                    </p>
                  ) : (
                    <p className="text-xs text-gray-400">
                      Aucun responsable de suivi pour le moment.
                    </p>
                  )}
                  {detail.resolution && (
                    <div className="mt-3 rounded-lg bg-[#FFF6BF] p-3">
                      <p className="text-xs font-bold text-gray-900">
                        Résolution / décision
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-gray-800">
                        {detail.resolution}
                      </p>
                      {detail.resoluLe && (
                        <p className="mt-2 text-[11px] text-gray-600">
                          Date : {dateFormat(detail.resoluLe)}
                        </p>
                      )}
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            <div className="flex justify-end border-t border-gray-100 p-3">
              <BoutonEau onClick={() => setDetail(null)} delai={250}>
                Fermer
              </BoutonEau>
            </div>
          </section>
        </div>
      )}

      {/* ------------------------- Styles et animations ------------------------- */}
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