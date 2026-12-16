"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Edit3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Jour =
  | "LUNDI"
  | "MARDI"
  | "MERCREDI"
  | "JEUDI"
  | "VENDREDI"
  | "SAMEDI"
  | "DIMANCHE";

type TypeEmploi =
  | "COURS"
  | "REUNION"
  | "CONFERENCE"
  | "REPOS"
  | "IMPREVU"
  | "AUTRE";

type Enseignement = {
  id: string;
  classe?: { id: string; nom?: string; libelle?: string } | null;
  matiere?: { id: string; nom?: string; libelle?: string } | null;
  professeur?: { user?: { nom?: string; prenom?: string } | null } | null;
};

type Emploi = {
  id: string;
  enseignementId?: string | null;
  anneeScolaireId: string;
  type: TypeEmploi;
  jour: Jour;
  heureDebut?: string | null;
  heureFin?: string | null;
  titre?: string | null;
  description?: string | null;
  salle?: string | null;
  touteLaJournee: boolean;
  enseignement?: Enseignement | null;
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

/* -------------------------------------------------------------------------- */
/*  Constantes                                                                */
/* -------------------------------------------------------------------------- */

const JOURS: { valeur: Jour; label: string }[] = [
  { valeur: "LUNDI", label: "Lundi" },
  { valeur: "MARDI", label: "Mardi" },
  { valeur: "MERCREDI", label: "Mercredi" },
  { valeur: "JEUDI", label: "Jeudi" },
  { valeur: "VENDREDI", label: "Vendredi" },
  { valeur: "SAMEDI", label: "Samedi" },
  { valeur: "DIMANCHE", label: "Dimanche" },
];

const HEURES = [
  "07:00", "08:00", "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00", "17:00", "18:00",
];

const TYPES: { valeur: TypeEmploi; label: string }[] = [
  { valeur: "COURS", label: "Cours" },
  { valeur: "REUNION", label: "Réunion" },
  { valeur: "CONFERENCE", label: "Conférence" },
  { valeur: "REPOS", label: "Repos" },
  { valeur: "IMPREVU", label: "Imprévu" },
  { valeur: "AUTRE", label: "Autre" },
];

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function valeurTexte(valeur: unknown, secours = "Non renseigné"): string {
  return typeof valeur === "string" && valeur.trim() ? valeur : secours;
}

function nomProfesseur(enseignement?: Enseignement | null): string {
  return valeurTexte(
    [
      enseignement?.professeur?.user?.prenom,
      enseignement?.professeur?.user?.nom,
    ]
      .filter(Boolean)
      .join(" "),
    "Professeur"
  );
}

function nomClasse(enseignement?: Enseignement | null): string {
  return valeurTexte(
    enseignement?.classe?.nom ?? enseignement?.classe?.libelle,
    "Classe"
  );
}

function nomMatiere(enseignement?: Enseignement | null): string {
  return valeurTexte(
    enseignement?.matiere?.nom ?? enseignement?.matiere?.libelle,
    "Matière"
  );
}

function typeLabel(type: TypeEmploi): string {
  return TYPES.find((item) => item.valeur === type)?.label ?? type;
}

function heureVersMinutes(heure?: string | null): number {
  if (!heure) return -1;
  const [h, m] = heure.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

function seanceDansHeure(emploi: Emploi, heure: string): boolean {
  if (emploi.touteLaJournee) return false;
  const debut = heureVersMinutes(emploi.heureDebut);
  const fin = heureVersMinutes(emploi.heureFin);
  const heureCourante = heureVersMinutes(heure);
  return (
    debut >= 0 && fin >= 0 && heureCourante >= debut && heureCourante < fin
  );
}

function typeClasses(type: TypeEmploi): string {
  switch (type) {
    case "COURS":
    case "CONFERENCE":
      return "border-[#F2C800] bg-[#FFF6BF]";
    case "IMPREVU":
      return "border-[#FFE55C] bg-[#FFE55C]";
    case "REUNION":
      return "border-gray-300 bg-gray-100";
    case "REPOS":
      return "border-gray-300 bg-gray-50";
    case "AUTRE":
    default:
      return "border-gray-200 bg-white";
  }
}

/* -------------------------------------------------------------------------- */
/*  Modale flottante                                                          */
/* -------------------------------------------------------------------------- */

function ModalFlottant({
  children,
  onFermer,
  bloque = false,
  largeur = "max-w-lg",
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
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function EmploiDuTempsProviseurPage() {
  const [emplois, setEmplois] = useState<Emploi[]>([]);
  const [enseignements, setEnseignements] = useState<Enseignement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [actualisation, setActualisation] = useState(0);

  const [recherche, setRecherche] = useState("");
  const [professeurFiltre, setProfesseurFiltre] = useState("TOUS");
  const [classeFiltre, setClasseFiltre] = useState("TOUS");
  const [typeFiltre, setTypeFiltre] = useState("TOUS");

  const [modalOuverte, setModalOuverte] = useState(false);
  const [emploiSelectionne, setEmploiSelectionne] = useState<Emploi | null>(
    null
  );
  const [emploiASupprimer, setEmploiASupprimer] = useState<Emploi | null>(null);

  const [type, setType] = useState<TypeEmploi>("COURS");
  const [enseignementId, setEnseignementId] = useState("");
  const [jour, setJour] = useState<Jour>("LUNDI");
  const [heureDebut, setHeureDebut] = useState("08:00");
  const [heureFin, setHeureFin] = useState("09:00");
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [salle, setSalle] = useState("");
  const [touteLaJournee, setTouteLaJournee] = useState(false);

  const [enregistrement, setEnregistrement] = useState(false);
  const [suppression, setSuppression] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  const chargerDonnees = useCallback(async () => {
    setChargement(true);
    setErreur("");
    try {
      const [emploiResponse, enseignementResponse] = await Promise.all([
        fetch("/api/proviseur/emploi-du-temps", {
          cache: "no-store",
          credentials: "same-origin",
        }),
        fetch("/api/proviseur/enseignements?statut=actifs", {
          cache: "no-store",
          credentials: "same-origin",
        }),
      ]);

      const emploiData = await emploiResponse.json();
      const enseignementData = await enseignementResponse.json();

      if (!emploiResponse.ok) {
        throw new Error(
          emploiData.message || "Impossible de charger l'emploi du temps."
        );
      }
      if (!enseignementResponse.ok) {
        throw new Error(
          enseignementData.message ||
            "Impossible de charger les enseignements."
        );
      }

      setEmplois(
        Array.isArray(emploiData.emploisDuTemps)
          ? emploiData.emploisDuTemps
          : []
      );
      setEnseignements(
        Array.isArray(enseignementData.enseignements)
          ? enseignementData.enseignements
          : Array.isArray(enseignementData.data)
          ? enseignementData.data
          : []
      );
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees, actualisation]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (enregistrement || suppression) return;
      if (messageInfo) setMessageInfo(null);
      else if (emploiASupprimer) setEmploiASupprimer(null);
      else if (modalOuverte) fermerModal();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    modalOuverte,
    emploiASupprimer,
    messageInfo,
    enregistrement,
    suppression,
  ]);

  const professeurs = useMemo(() => {
    const map = new Map<string, string>();
    enseignements.forEach((enseignement) => {
      if (enseignement.professeur?.user) {
        map.set(
          enseignement.professeur.user.nom ??
            enseignement.professeur.user.prenom ??
            enseignement.id,
          nomProfesseur(enseignement)
        );
      }
    });
    emplois.forEach((emploi) => {
      if (emploi.enseignement?.professeur?.user) {
        const user = emploi.enseignement.professeur.user;
        map.set(
          user.nom ?? user.prenom ?? emploi.id,
          nomProfesseur(emploi.enseignement)
        );
      }
    });
    return Array.from(map.entries())
      .map(([id, nom]) => ({ id, nom }))
      .sort((a, b) => a.nom.localeCompare(b.nom));
  }, [enseignements, emplois]);

  const classes = useMemo(() => {
    const map = new Map<string, string>();
    enseignements.forEach((enseignement) => {
      const classe = enseignement.classe;
      if (classe) {
        map.set(classe.id, valeurTexte(classe.nom ?? classe.libelle, "Classe"));
      }
    });
    emplois.forEach((emploi) => {
      const classe = emploi.enseignement?.classe;
      if (classe) {
        map.set(classe.id, valeurTexte(classe.nom ?? classe.libelle, "Classe"));
      }
    });
    return Array.from(map.entries())
      .map(([id, nom]) => ({ id, nom }))
      .sort((a, b) => a.nom.localeCompare(b.nom));
  }, [enseignements, emplois]);

  const emploisFiltres = useMemo(() => {
    const rechercheNormalisee = recherche.trim().toLowerCase();
    return emplois.filter((emploi) => {
      const prof = nomProfesseur(emploi.enseignement);
      const classe = nomClasse(emploi.enseignement);
      const matiere = nomMatiere(emploi.enseignement);
      const texte = [
        prof,
        classe,
        matiere,
        emploi.titre ?? "",
        emploi.description ?? "",
        emploi.salle ?? "",
        typeLabel(emploi.type),
      ]
        .join(" ")
        .toLowerCase();

      if (rechercheNormalisee && !texte.includes(rechercheNormalisee))
        return false;
      if (
        professeurFiltre !== "TOUS" &&
        !(
          emploi.enseignement?.professeur?.user?.nom === professeurFiltre ||
          emploi.enseignement?.professeur?.user?.prenom === professeurFiltre
        )
      )
        return false;
      if (
        classeFiltre !== "TOUS" &&
        emploi.enseignement?.classe?.id !== classeFiltre
      )
        return false;
      if (typeFiltre !== "TOUS" && emploi.type !== typeFiltre) return false;
      return true;
    });
  }, [emplois, recherche, professeurFiltre, classeFiltre, typeFiltre]);

  const statistiques = useMemo(() => {
    return {
      total: emploisFiltres.length,
      cours: emploisFiltres.filter((e) => e.type === "COURS").length,
      evenements: emploisFiltres.filter((e) => e.type !== "COURS").length,
      professeurs: new Set(
        emploisFiltres
          .map((e) => e.enseignement?.professeur?.user?.nom)
          .filter(Boolean)
      ).size,
    };
  }, [emploisFiltres]);

  function trouverEmploi(jour: Jour, heure: string) {
    return emploisFiltres.find(
      (e) => e.jour === jour && seanceDansHeure(e, heure)
    );
  }

  function trouverTouteLaJournee(jour: Jour) {
    return emploisFiltres.find((e) => e.jour === jour && e.touteLaJournee);
  }

  function ouvrirAjout() {
    setEmploiSelectionne(null);
    setType("COURS");
    setEnseignementId("");
    setJour("LUNDI");
    setHeureDebut("08:00");
    setHeureFin("09:00");
    setTitre("");
    setDescription("");
    setSalle("");
    setTouteLaJournee(false);
    setMessage("");
    setModalOuverte(true);
  }

  function ouvrirModification(emploi: Emploi) {
    setEmploiSelectionne(emploi);
    setType(emploi.type);
    setEnseignementId(emploi.enseignementId ?? "");
    setJour(emploi.jour);
    setHeureDebut(emploi.heureDebut ?? "08:00");
    setHeureFin(emploi.heureFin ?? "09:00");
    setTitre(emploi.titre ?? "");
    setDescription(emploi.description ?? "");
    setSalle(emploi.salle ?? "");
    setTouteLaJournee(emploi.touteLaJournee);
    setMessage("");
    setModalOuverte(true);
  }

  function fermerModal() {
    if (enregistrement) return;
    setModalOuverte(false);
    setEmploiSelectionne(null);
  }

  async function enregistrer(event: FormEvent) {
    event.preventDefault();
    setEnregistrement(true);
    setMessage("");
    try {
      const payload = {
        type,
        enseignementId: type === "COURS" ? enseignementId || null : null,
        jour,
        heureDebut: touteLaJournee ? null : heureDebut,
        heureFin: touteLaJournee ? null : heureFin,
        titre: titre.trim() || null,
        description: description.trim() || null,
        salle: salle.trim() || null,
        touteLaJournee,
      };

      const url = emploiSelectionne
        ? `/api/proviseur/emploi-du-temps/${emploiSelectionne.id}`
        : "/api/proviseur/emploi-du-temps";
      const method = emploiSelectionne ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok)
        throw new Error(data.message || "Impossible d'enregistrer.");

      setModalOuverte(false);
      setEmploiSelectionne(null);
      const texte = emploiSelectionne
        ? "Emploi du temps modifié."
        : "Emploi du temps ajouté.";
      setMessage(texte);
      setMessageInfo({ type: "succes", texte });
      setActualisation((v) => v + 1);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  function demanderSuppression(emploi: Emploi) {
    setEmploiASupprimer(emploi);
  }

  async function confirmerSuppression() {
    if (!emploiASupprimer || suppression) return;
    const emploi = emploiASupprimer;
    setSuppression(emploi.id);
    setErreur("");
    try {
      const response = await fetch(
        `/api/proviseur/emploi-du-temps/${emploi.id}`,
        { method: "DELETE", credentials: "same-origin" }
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.message || "Impossible de supprimer.");

      setEmploiASupprimer(null);
      const texte = "Élément supprimé avec succès.";
      setMessage(texte);
      setMessageInfo({ type: "succes", texte });
      setActualisation((v) => v + 1);
    } catch (error) {
      setEmploiASupprimer(null);
      setErreur(
        error instanceof Error ? error.message : "Impossible de supprimer."
      );
      setMessageInfo({
        type: "erreur",
        texte:
          error instanceof Error
            ? error.message
            : "Impossible de supprimer l'élément.",
      });
    } finally {
      setSuppression(null);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-6xl space-y-3">
        {/* EN-TÊTE */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-lg font-extrabold">Emploi du temps</h1>
            <p className="text-xs text-gray-700">
              {chargement
                ? "Chargement..."
                : `${statistiques.total} élément(s) · ${statistiques.cours} cours · ${statistiques.evenements} événement(s)`}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Link
              href="/proviseur"
              className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-100"
            >
              <ArrowLeft size={12} /> Retour
            </Link>
            <button
              type="button"
              onClick={() => setActualisation((v) => v + 1)}
              disabled={chargement}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900 transition hover:bg-gray-100 disabled:opacity-50"
            >
              <RefreshCw
                size={12}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </button>
            <button
              type="button"
              onClick={ouvrirAjout}
              className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-gray-800"
            >
              <Plus size={14} /> Ajouter
            </button>
          </div>
        </section>

        {/* KPI */}
        <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="carte-anim anim-apparition rounded-lg border border-gray-900 bg-gray-900 p-2.5 text-white">
            <p className="text-[10px] font-medium opacity-80">Total</p>
            <p className="mt-0.5 text-lg font-extrabold">
              {chargement ? "—" : statistiques.total}
            </p>
          </div>
          <div className="carte-anim anim-apparition rounded-lg border border-[#F2C800] bg-[#FFE55C] p-2.5">
            <p className="text-[10px] font-medium text-gray-700">Cours</p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {chargement ? "—" : statistiques.cours}
            </p>
          </div>
          <div className="carte-anim anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
            <p className="text-[10px] font-medium text-gray-500">
              Événements
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {chargement ? "—" : statistiques.evenements}
            </p>
          </div>
          <div className="carte-anim anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
            <p className="text-[10px] font-medium text-gray-500">
              Professeurs
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">
              {chargement ? "—" : statistiques.professeurs}
            </p>
          </div>
        </section>

        {/* FILTRES */}
        <section className="anim-apparition rounded-lg border border-gray-200 bg-white p-2.5">
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_1fr_1fr_1fr]">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher..."
                className="champ pl-8"
              />
            </div>
            <select
              value={professeurFiltre}
              onChange={(e) => setProfesseurFiltre(e.target.value)}
              className="champ"
            >
              <option value="TOUS">Tous les professeurs</option>
              {professeurs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nom}
                </option>
              ))}
            </select>
            <select
              value={classeFiltre}
              onChange={(e) => setClasseFiltre(e.target.value)}
              className="champ"
            >
              <option value="TOUS">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
            <select
              value={typeFiltre}
              onChange={(e) => setTypeFiltre(e.target.value)}
              className="champ"
            >
              <option value="TOUS">Tous les types</option>
              {TYPES.map((item) => (
                <option key={item.valeur} value={item.valeur}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* ALERTES */}
        {message && (
          <div className="anim-apparition flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <CalendarDays size={13} />
              </span>
              {message}
            </span>
            <button
              type="button"
              onClick={() => setMessage("")}
              className="text-gray-500 hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {erreur && (
          <div
            role="alert"
            className="anim-apparition flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800"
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
              className="text-gray-500 hover:text-gray-900"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* GRILLE */}
        {chargement ? (
          <div className="flex min-h-64 items-center justify-center rounded-lg border border-gray-200 bg-white">
            <div className="text-center">
              <LoaderCircle
                size={28}
                className="mx-auto mb-2 animate-spin text-[#F2C800]"
              />
              <p className="text-xs text-gray-500">
                Chargement de l'emploi du temps...
              </p>
            </div>
          </div>
        ) : (
          <section className="anim-apparition overflow-hidden rounded-lg border border-gray-200 bg-white">
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse">
                <thead>
                  <tr>
                    <th className="w-[58px] min-w-[58px] border-b border-r border-gray-200 bg-gray-50 px-1 py-2 text-center text-[9px] font-bold text-gray-500">
                      Heure
                    </th>
                    {JOURS.map((item) => (
                      <th
                        key={item.valeur}
                        className="min-w-[120px] border-b border-r border-gray-200 bg-gray-50 px-1 py-2 text-center text-[10px] font-bold text-gray-700 last:border-r-0"
                      >
                        {item.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {/* Toute la journée */}
                  <tr>
                    <td className="border-b border-r border-gray-200 bg-[#FFE55C] px-1 py-1 text-center text-[8px] font-bold text-gray-900">
                      Journée
                    </td>
                    {JOURS.map((item) => {
                      const emploi = trouverTouteLaJournee(item.valeur);
                      return (
                        <td
                          key={item.valeur}
                          className="h-[42px] border-b border-r border-gray-200 p-1 last:border-r-0"
                        >
                          {emploi ? (
                            <div
                              className={`cellule-anim group rounded-md border p-1.5 ${typeClasses(
                                emploi.type
                              )}`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <div className="min-w-0">
                                  <p className="truncate text-[9px] font-bold text-gray-900">
                                    {emploi.titre || typeLabel(emploi.type)}
                                  </p>
                                  <p className="mt-0.5 truncate text-[8px] text-gray-500">
                                    {emploi.salle || "Sans salle"}
                                  </p>
                                </div>
                                <div className="actions-cellule flex shrink-0 gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => ouvrirModification(emploi)}
                                    className="rounded p-0.5 text-gray-600 hover:bg-white"
                                    title="Modifier"
                                  >
                                    <Edit3 size={9} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      demanderSuppression(emploi)
                                    }
                                    disabled={suppression === emploi.id}
                                    className="rounded p-0.5 text-gray-900 hover:bg-white"
                                    title="Supprimer"
                                  >
                                    <Trash2 size={9} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="h-full min-h-[30px]" />
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Heures */}
                  {HEURES.map((heure) => (
                    <tr key={heure}>
                      <td className="h-[58px] border-b border-r border-gray-200 bg-gray-50 px-1 text-center align-middle text-[9px] font-bold text-gray-500">
                        {heure}
                      </td>
                      {JOURS.map((item) => {
                        const emploi = trouverEmploi(item.valeur, heure);
                        return (
                          <td
                            key={`${item.valeur}-${heure}`}
                            className="h-[58px] border-b border-r border-gray-200 p-1 last:border-r-0"
                          >
                            {emploi ? (
                              <div
                                className={`cellule-anim group h-full min-h-[48px] rounded-md border p-1.5 ${typeClasses(
                                  emploi.type
                                )}`}
                              >
                                <div className="flex h-full flex-col">
                                  <div className="flex items-start justify-between gap-1">
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-[9px] font-bold text-gray-900">
                                        {emploi.type === "COURS"
                                          ? nomMatiere(emploi.enseignement)
                                          : emploi.titre ||
                                            typeLabel(emploi.type)}
                                      </p>
                                      {emploi.type === "COURS" && (
                                        <p className="truncate text-[8px] text-gray-600">
                                          {nomClasse(emploi.enseignement)}
                                        </p>
                                      )}
                                      {emploi.type !== "COURS" &&
                                        emploi.description && (
                                          <p className="truncate text-[8px] text-gray-500">
                                            {emploi.description}
                                          </p>
                                        )}
                                    </div>
                                    <div className="actions-cellule flex shrink-0 gap-0.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          ouvrirModification(emploi)
                                        }
                                        className="rounded p-0.5 text-gray-600 hover:bg-white"
                                        title="Modifier"
                                      >
                                        <Edit3 size={9} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          demanderSuppression(emploi)
                                        }
                                        disabled={suppression === emploi.id}
                                        className="rounded p-0.5 text-gray-900 hover:bg-white"
                                        title="Supprimer"
                                      >
                                        <Trash2 size={9} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="mt-auto flex items-center justify-between gap-1 pt-1">
                                    <span className="truncate text-[7px] text-gray-500">
                                      {emploi.type === "COURS"
                                        ? nomProfesseur(emploi.enseignement)
                                        : typeLabel(emploi.type)}
                                    </span>
                                    <span className="shrink-0 text-[7px] font-semibold text-gray-500">
                                      {emploi.heureDebut && emploi.heureFin
                                        ? `${emploi.heureDebut}-${emploi.heureFin}`
                                        : ""}
                                    </span>
                                  </div>

                                  {emploi.salle && (
                                    <div className="mt-0.5 truncate text-[7px] text-gray-400">
                                      Salle : {emploi.salle}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setJour(item.valeur);
                                  setHeureDebut(heure);
                                  const index = HEURES.indexOf(heure);
                                  setHeureFin(HEURES[index + 1] ?? "19:00");
                                  setType("COURS");
                                  setEnseignementId("");
                                  setTitre("");
                                  setDescription("");
                                  setSalle("");
                                  setTouteLaJournee(false);
                                  setEmploiSelectionne(null);
                                  setModalOuverte(true);
                                }}
                                className="case-vide flex h-full min-h-[48px] w-full items-center justify-center rounded-md border border-dashed border-gray-200 text-gray-300 transition hover:border-[#F2C800] hover:bg-[#FFF6BF] hover:text-gray-900"
                                title={`Ajouter à ${item.label} ${heure}`}
                              >
                                <Plus size={13} />
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>

      {/* MODALE AJOUT / MODIFICATION */}
      {modalOuverte && (
        <ModalFlottant
          onFermer={fermerModal}
          bloque={enregistrement}
          largeur="max-w-lg"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <div>
              <h2 className="text-sm font-extrabold text-gray-900">
                {emploiSelectionne
                  ? "Modifier l'emploi du temps"
                  : "Ajouter à l'emploi du temps"}
              </h2>
              <p className="text-[10px] text-gray-700">
                Cours ou événement scolaire.
              </p>
            </div>
            <button
              type="button"
              onClick={fermerModal}
              disabled={enregistrement}
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <form
            onSubmit={enregistrer}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Type</span>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as TypeEmploi)}
                  className="champ"
                >
                  {TYPES.map((item) => (
                    <option key={item.valeur} value={item.valeur}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              {type === "COURS" && (
                <label className="block text-xs font-medium text-gray-700">
                  <span className="mb-1 block">Enseignement</span>
                  <select
                    value={enseignementId}
                    onChange={(e) => setEnseignementId(e.target.value)}
                    required
                    className="champ"
                  >
                    <option value="">Sélectionner un enseignement</option>
                    {enseignements.map((ens) => (
                      <option key={ens.id} value={ens.id}>
                        {nomMatiere(ens)} — {nomClasse(ens)} —{" "}
                        {nomProfesseur(ens)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Jour</span>
                <select
                  value={jour}
                  onChange={(e) => setJour(e.target.value as Jour)}
                  className="champ"
                >
                  {JOURS.map((item) => (
                    <option key={item.valeur} value={item.valeur}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                <input
                  type="checkbox"
                  checked={touteLaJournee}
                  onChange={(e) => setTouteLaJournee(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[#F2C800]"
                />
                <span className="text-xs font-semibold text-gray-700">
                  Toute la journée
                </span>
              </label>

              {!touteLaJournee && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs font-medium text-gray-700">
                    <span className="mb-1 block">Début</span>
                    <input
                      type="time"
                      value={heureDebut}
                      onChange={(e) => setHeureDebut(e.target.value)}
                      required
                      className="champ"
                    />
                  </label>
                  <label className="block text-xs font-medium text-gray-700">
                    <span className="mb-1 block">Fin</span>
                    <input
                      type="time"
                      value={heureFin}
                      onChange={(e) => setHeureFin(e.target.value)}
                      required
                      className="champ"
                    />
                  </label>
                </div>
              )}

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Titre</span>
                <input
                  type="text"
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder={
                    type === "COURS" ? "Optionnel" : "Titre de l'événement"
                  }
                  className="champ"
                />
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Salle</span>
                <input
                  type="text"
                  value={salle}
                  onChange={(e) => setSalle(e.target.value)}
                  placeholder="Salle"
                  className="champ"
                />
              </label>

              <label className="block text-xs font-medium text-gray-700">
                <span className="mb-1 block">Description</span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Description ou remarque..."
                  className="champ resize-none"
                />
              </label>

              {message && (
                <div className="rounded-md bg-gray-100 px-2.5 py-1.5 text-xs text-gray-800">
                  {message}
                </div>
              )}
            </div>

            <div className="flex shrink-0 gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
              <button
                type="button"
                onClick={fermerModal}
                disabled={enregistrement}
                className="h-8 flex-1 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={enregistrement}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900 hover:bg-[#F2C800] disabled:opacity-50"
              >
                {enregistrement ? (
                  <>
                    <LoaderCircle size={12} className="animate-spin" />
                    Enregistrement...
                  </>
                ) : emploiSelectionne ? (
                  "Enregistrer"
                ) : (
                  "Ajouter"
                )}
              </button>
            </div>
          </form>
        </ModalFlottant>
      )}

      {/* MODALE CONFIRMATION SUPPRESSION */}
      {emploiASupprimer && (
        <ModalFlottant
          onFermer={() => setEmploiASupprimer(null)}
          bloque={Boolean(suppression)}
          largeur="max-w-sm"
        >
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#FFE55C] px-4 py-2.5">
            <h2 className="text-sm font-extrabold text-gray-900">
              Supprimer cet élément ?
            </h2>
            <button
              type="button"
              onClick={() => setEmploiASupprimer(null)}
              disabled={Boolean(suppression)}
              aria-label="Fermer"
              className="rounded-md p-1 text-gray-900 hover:bg-white/50 disabled:opacity-50"
            >
              <X size={14} />
            </button>
          </div>

          <div className="p-4">
            <p className="text-xs leading-5 text-gray-600">
              Cette action est irréversible. L'élément sera définitivement
              supprimé de l'emploi du temps.
            </p>
            <div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs">
              <p className="font-semibold text-gray-900">
                {emploiASupprimer.titre ||
                  (emploiASupprimer.type === "COURS"
                    ? nomMatiere(emploiASupprimer.enseignement)
                    : typeLabel(emploiASupprimer.type))}
              </p>
              <p className="text-gray-500">
                {JOURS.find((j) => j.valeur === emploiASupprimer.jour)?.label}{" "}
                ·{" "}
                {emploiASupprimer.touteLaJournee
                  ? "Toute la journée"
                  : `${emploiASupprimer.heureDebut ?? "—"} - ${
                      emploiASupprimer.heureFin ?? "—"
                    }`}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-1.5 border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setEmploiASupprimer(null)}
              disabled={Boolean(suppression)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => void confirmerSuppression()}
              disabled={Boolean(suppression)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-gray-800 disabled:opacity-60"
            >
              {suppression && (
                <LoaderCircle size={12} className="animate-spin" />
              )}
              Supprimer
            </button>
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
          <div className="flex justify-end border-t border-gray-100 bg-gray-50 px-4 py-2.5">
            <button
              type="button"
              onClick={() => setMessageInfo(null)}
              className="rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 hover:bg-[#F2C800]"
            >
              Fermer
            </button>
          </div>
        </ModalFlottant>
      )}

      <style jsx global>{`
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
          .carte-anim {
            transition: none;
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