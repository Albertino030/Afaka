"use client";

import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ElementType,
  type ReactNode,
} from "react";
import {
  Search,
  RefreshCw,
  Users,
  UserX,
  Clock,
  CalendarDays,
  Eye,
  X,
  AlertTriangle,
  BookOpen,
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

type Classe = {
  id: string;
  nom: string;
  niveau: string;
};

type Presence = {
  id: string;
  datePresence: string;
  statut: string;
  heureArrivee: string | null;
  justification: string | null;
  createdAt: string;
  inscription: {
    id: string;
    eleve: {
      nom: string;
      prenom: string;
      matricule: string;
    };
    classe: {
      id: string;
      nom: string;
      niveau: string;
    };
  };
  marquePar: {
    nom: string;
    prenom: string;
    role: string;
  } | null;
};

type Statistiques = {
  total: number;
  absents: number;
  retards: number;
  elevesConcernes: number;
};

type ReponseAPI = {
  anneeScolaire: AnneeScolaire | null;
  anneesScolaires: AnneeScolaire[];
  classes: Classe[];
  presences: Presence[];
  statistiques: Statistiques;
  message?: string;
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function dateLocale(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function heureLocale(value: string | null) {
  if (!value) return "Non renseignée";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Non renseignée";

  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

/* -------------------------------------------------------------------------- */
/*  Bouton « bouteille d’eau » (styles définis dans le layout admin)          */
/* -------------------------------------------------------------------------- */

type PropsBouton = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "principal";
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
/*  Fenêtre modale réutilisable                                               */
/* -------------------------------------------------------------------------- */

function Modal({
  titre,
  sousTitre,
  onFermer,
  largeur = "max-w-lg",
  pied,
  children,
}: {
  titre: string;
  sousTitre?: string;
  onFermer: () => void;
  largeur?: string;
  pied?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    function surTouche(evenement: KeyboardEvent) {
      if (evenement.key === "Escape") onFermer();
    }

    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [onFermer]);

  return (
    <div
      className="anim-fondu fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gray-900/50 p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFermer();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        className={`anim-pop my-auto w-full ${largeur} rounded-xl bg-white shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-gray-900">{titre}</h2>
            {sousTitre && (
              <p className="mt-0.5 text-[11px] text-gray-500">{sousTitre}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <X size={17} />
          </button>
        </header>

        <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>

        {pied && (
          <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 px-4 py-2.5">
            {pied}
          </footer>
        )}
      </section>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function AdminPresencesPage() {
  const [donnees, setDonnees] = useState<ReponseAPI | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [rechargement, setRechargement] = useState(0);

  const [anneeId, setAnneeId] = useState("");
  const [classeId, setClasseId] = useState("");
  const [statut, setStatut] = useState("");
  const [recherche, setRecherche] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [presenceSelectionnee, setPresenceSelectionnee] =
    useState<Presence | null>(null);

  // Chargement des signalements (délai de saisie + annulation)
  useEffect(() => {
    const controleur = new AbortController();

    const delai = setTimeout(async () => {
      try {
        setChargement(true);
        setErreur("");

        const params = new URLSearchParams();

        if (anneeId) params.set("anneeScolaireId", anneeId);
        if (classeId) params.set("classeId", classeId);
        if (statut) params.set("statut", statut);
        if (recherche.trim()) params.set("recherche", recherche.trim());
        if (dateDebut) params.set("dateDebut", dateDebut);
        if (dateFin) params.set("dateFin", dateFin);

        const response = await fetch(
          `/api/admin/presences?${params.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            signal: controleur.signal,
          }
        );

        const result = (await response.json()) as ReponseAPI;

        if (!response.ok) {
          throw new Error(
            result.message || "Impossible de charger les présences."
          );
        }

        setDonnees(result);

        if (!anneeId && result.anneeScolaire) {
          setAnneeId(result.anneeScolaire.id);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        setErreur(
          error instanceof Error ? error.message : "Une erreur est survenue."
        );
      } finally {
        if (!controleur.signal.aborted) {
          setChargement(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(delai);
      controleur.abort();
    };
  }, [anneeId, classeId, statut, recherche, dateDebut, dateFin, rechargement]);

  const presences = donnees?.presences ?? [];
  const statistiques = donnees?.statistiques;

  function reinitialiserFiltres() {
    setClasseId("");
    setStatut("");
    setRecherche("");
    setDateDebut("");
    setDateFin("");
  }

  const champ =
    "champ w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-800";

  return (
    <div className="mx-auto max-w-6xl space-y-3 text-xs">
      {/* ------------------------------ En-tête ------------------------------ */}
      <header className="anim-apparition flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white">
            <CalendarDays size={19} />
          </span>

          <div>
            <h1 className="text-base font-extrabold">Suivi des présences</h1>
            <p className="text-xs text-gray-700">
              Absences et retards signalés par le surveillant.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={anneeId}
            onChange={(e) => setAnneeId(e.target.value)}
            aria-label="Année scolaire"
            className="champ min-w-40 rounded-lg border border-transparent bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-900"
          >
            <option value="">Choisir une année</option>

            {donnees?.anneesScolaires.map((annee) => (
              <option key={annee.id} value={annee.id}>
                {annee.libelle}
                {annee.active ? " (active)" : ""}
                {annee.cloturee ? " (clôturée)" : ""}
              </option>
            ))}
          </select>

          <BoutonEau
            onClick={() => setRechargement((n) => n + 1)}
            disabled={chargement}
          >
            <RefreshCw size={13} className={chargement ? "animate-spin" : ""} />
            Actualiser
          </BoutonEau>
        </div>
      </header>

      {/* ------------------------------ Chiffres ------------------------------ */}
      <section className="grid grid-cols-2 gap-2 xl:grid-cols-4">
        <CarteStat
          titre="Signalements"
          valeur={statistiques?.total ?? 0}
          icone={BookOpen}
          variante="sombre"
        />
        <CarteStat
          titre="Absences"
          valeur={statistiques?.absents ?? 0}
          icone={UserX}
          variante="jaune"
        />
        <CarteStat
          titre="Retards"
          valeur={statistiques?.retards ?? 0}
          icone={Clock}
        />
        <CarteStat
          titre="Élèves concernés"
          valeur={statistiques?.elevesConcernes ?? 0}
          icone={Users}
        />
      </section>

      {/* ------------------------------ Filtres ------------------------------ */}
      <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Filtres</h2>

          <button
            type="button"
            onClick={reinitialiserFiltres}
            className="text-xs font-semibold text-gray-900 underline decoration-[#F2C800] decoration-2 underline-offset-4 transition-colors hover:decoration-gray-900"
          >
            Réinitialiser
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-5">
          <Etiquette texte="Recherche">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, matricule..."
                className={`${champ} pl-8`}
              />
            </div>
          </Etiquette>

          <Etiquette texte="Classe">
            <select
              value={classeId}
              onChange={(e) => setClasseId(e.target.value)}
              className={champ}
            >
              <option value="">Toutes les classes</option>
              {donnees?.classes.map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom} - {classe.niveau}
                </option>
              ))}
            </select>
          </Etiquette>

          <Etiquette texte="Type de signalement">
            <select
              value={statut}
              onChange={(e) => setStatut(e.target.value)}
              className={champ}
            >
              <option value="">Tous les statuts</option>
              <option value="ABSENT">Absent</option>
              <option value="RETARD">En retard</option>
            </select>
          </Etiquette>

          <Etiquette texte="Du">
            <input
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
              className={champ}
            />
          </Etiquette>

          <Etiquette texte="Au">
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
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Historique des signalements
            </h2>
            <p className="text-[11px] text-gray-500">
              Données issues du module surveillant.
            </p>
          </div>

          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-700">
            {presences.length} résultat(s)
          </span>
        </div>

        {chargement ? (
          <div className="flex items-center justify-center gap-2 p-10 text-xs text-gray-500">
            <RefreshCw size={16} className="animate-spin text-[#F2C800]" />
            Chargement des présences...
          </div>
        ) : presences.length === 0 ? (
          <div className="p-10 text-center">
            <CalendarDays size={30} className="mx-auto mb-2 text-gray-300" />
            <p className="text-xs font-semibold text-gray-700">
              Aucun signalement trouvé
            </p>
            <p className="mt-0.5 text-[11px] text-gray-400">
              Aucun absent ou retard ne correspond aux filtres sélectionnés.
            </p>
          </div>
        ) : (
          <div className="scrollbar-hover overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-gray-50 text-[11px] text-gray-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Date</th>
                  <th className="px-3 py-2 font-semibold">Élève</th>
                  <th className="px-3 py-2 font-semibold">Classe</th>
                  <th className="px-3 py-2 font-semibold">Statut</th>
                  <th className="px-3 py-2 font-semibold">Heure d’arrivée</th>
                  <th className="px-3 py-2 font-semibold">Enregistré par</th>
                  <th className="px-3 py-2 text-right font-semibold">Détail</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {presences.map((presence, index) => (
                  <tr
                    key={presence.id}
                    className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                    style={{ animationDelay: `${Math.min(index, 10) * 25}ms` }}
                  >
                    <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                      {dateLocale(presence.datePresence)}
                    </td>

                    <td className="px-3 py-2">
                      <p className="font-semibold text-gray-900">
                        {presence.inscription.eleve.prenom}{" "}
                        {presence.inscription.eleve.nom}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {presence.inscription.eleve.matricule}
                      </p>
                    </td>

                    <td className="px-3 py-2">
                      <p className="font-medium text-gray-700">
                        {presence.inscription.classe.nom}
                      </p>
                      <p className="text-[10px] text-gray-400">
                        {presence.inscription.classe.niveau}
                      </p>
                    </td>

                    <td className="px-3 py-2">
                      <BadgeStatut statut={presence.statut} />
                    </td>

                    <td className="whitespace-nowrap px-3 py-2 text-gray-600">
                      {presence.statut === "RETARD"
                        ? heureLocale(presence.heureArrivee)
                        : "—"}
                    </td>

                    <td className="px-3 py-2 text-gray-600">
                      {presence.marquePar
                        ? `${presence.marquePar.prenom} ${presence.marquePar.nom}`
                        : "Non renseigné"}
                    </td>

                    <td className="px-3 py-2 text-right">
                      <BoutonEau
                        delai={250}
                        onClick={() => setPresenceSelectionnee(presence)}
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

      {/* ---------------------------- Modal de détail ---------------------------- */}
      {presenceSelectionnee && (
        <Modal
          titre="Détail du signalement"
          sousTitre="Informations enregistrées par le surveillant"
          onFermer={() => setPresenceSelectionnee(null)}
          pied={
            <BoutonEau
              variante="principal"
              onClick={() => setPresenceSelectionnee(null)}
            >
              Fermer
            </BoutonEau>
          }
        >
          <div className="space-y-3">
            <div className="rounded-lg bg-[#FFF6BF] p-3">
              <p className="text-[11px] font-semibold text-gray-600">
                Élève concerné
              </p>
              <p className="mt-1 text-sm font-bold text-gray-900">
                {presenceSelectionnee.inscription.eleve.prenom}{" "}
                {presenceSelectionnee.inscription.eleve.nom}
              </p>
              <p className="text-[11px] text-gray-600">
                Matricule : {presenceSelectionnee.inscription.eleve.matricule}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Fait
                label="Classe"
                valeur={`${presenceSelectionnee.inscription.classe.nom} (${presenceSelectionnee.inscription.classe.niveau})`}
              />
              <Fait
                label="Date"
                valeur={dateLocale(presenceSelectionnee.datePresence)}
              />

              <div className="rounded-lg bg-gray-50 px-3 py-2">
                <p className="text-[10px] text-gray-500">Statut</p>
                <div className="mt-1">
                  <BadgeStatut statut={presenceSelectionnee.statut} />
                </div>
              </div>

              <Fait
                label="Heure d’arrivée"
                valeur={
                  presenceSelectionnee.statut === "RETARD"
                    ? heureLocale(presenceSelectionnee.heureArrivee)
                    : "Non applicable"
                }
              />
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-gray-600">
                Motif / justification
              </p>
              <div className="rounded-lg border border-gray-200 p-3 text-xs leading-6 text-gray-700">
                {presenceSelectionnee.justification ||
                  "Aucune justification renseignée."}
              </div>
            </div>

            <div className="border-t border-gray-100 pt-3">
              <p className="text-[10px] text-gray-500">
                Signalement enregistré par
              </p>
              <p className="mt-0.5 text-xs font-semibold text-gray-900">
                {presenceSelectionnee.marquePar
                  ? `${presenceSelectionnee.marquePar.prenom} ${presenceSelectionnee.marquePar.nom}`
                  : "Utilisateur non renseigné"}
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Petits composants                                                         */
/* -------------------------------------------------------------------------- */

function BadgeStatut({ statut }: { statut: string }) {
  return statut === "ABSENT" ? (
    <span className="rounded-full bg-gray-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
      Absent
    </span>
  ) : (
    <span className="rounded-full bg-[#FFE55C] px-2.5 py-0.5 text-[10px] font-semibold text-gray-900">
      Retard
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