
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  RefreshCw,
  Eye,
  CalendarDays,
  UserRound,
  BookOpen,
  GraduationCap,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  MessageSquare,
  Loader2,
} from "lucide-react";

type Decision =
  | "EN_ATTENTE"
  | "JUSTIFIEE"
  | "NON_JUSTIFIEE"
  | "NON_CLASSE";

type Absence = {
  id: string;
  motif: string;
  decision: Decision;
  commentaireDecision: string | null;
  decideLe: string | null;
  createdAt: string;

  inscription: {
    eleve: {
      id: string;
      matricule?: string | null;
      nom: string;
      prenom: string;
    };
    classe: {
      id: string;
      nom: string;
      niveau?: string | null;
    };
  };

  evaluation: {
    examen: {
      id: string;
      nom: string;
      dateDebut?: string | null;
      dateFin?: string | null;
    };

    enseignement: {
      matiere: {
        id: string;
        nom: string;
      };
      classe: {
        id: string;
        nom: string;
      };
      professeur: {
        user: {
          nom: string;
          prenom: string;
        };
      };
    };
  };

  signalePar: {
    nom: string;
    prenom: string;
  };

  decidePar: {
    nom: string;
    prenom: string;
  } | null;
};

type AnneeScolaire = {
  id: string;
  libelle: string;
  active: boolean;
  cloturee: boolean;
};

const DECISIONS: Record<
  Decision,
  { label: string; color: string }
> = {
  EN_ATTENTE: {
    label: "En attente",
    color: "bg-amber-100 text-amber-800",
  },
  JUSTIFIEE: {
    label: "Justifiée",
    color: "bg-green-100 text-green-800",
  },
  NON_JUSTIFIEE: {
    label: "Non justifiée",
    color: "bg-red-100 text-red-800",
  },
  NON_CLASSE: {
    label: "Non classé",
    color: "bg-purple-100 text-purple-800",
  },
};

function formaterDate(date?: string | null) {
  if (!date) return "Non renseignée";

  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function nomComplet(nom?: string, prenom?: string) {
  return `${prenom || ""} ${nom || ""}`.trim() || "Non renseigné";
}

export default function GestionAbsencesPage() {
  const [absences, setAbsences] = useState<Absence[]>([]);
  const [anneeScolaire, setAnneeScolaire] =
    useState<AnneeScolaire | null>(null);

  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreDecision, setFiltreDecision] =
    useState("TOUTES");

  const [absenceSelectionnee, setAbsenceSelectionnee] =
    useState<Absence | null>(null);

  const [decision, setDecision] = useState<Decision>("JUSTIFIEE");
  const [commentaire, setCommentaire] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);
  const [messageSucces, setMessageSucces] = useState("");

  const chargerAbsences = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const response = await fetch("/api/proviseur/absences", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Erreur de chargement des absences."
        );
      }

      setAbsences(data.absences || []);
      setAnneeScolaire(data.anneeScolaire || null);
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
    chargerAbsences();
  }, [chargerAbsences]);

  const statistiques = useMemo(() => {
    const enAttente = absences.filter(
      (a) => a.decision === "EN_ATTENTE"
    ).length;

    const justifiees = absences.filter(
      (a) => a.decision === "JUSTIFIEE"
    ).length;

    const nonJustifiees = absences.filter(
      (a) => a.decision === "NON_JUSTIFIEE"
    ).length;

    const nonClasses = absences.filter(
      (a) => a.decision === "NON_CLASSE"
    ).length;

    return {
      total: absences.length,
      enAttente,
      justifiees,
      nonJustifiees,
      nonClasses,
      decidees: absences.length - enAttente,
    };
  }, [absences]);

  const absencesFiltrees = useMemo(() => {
    const terme = recherche.toLowerCase().trim();

    return absences.filter((absence) => {
      const eleve = absence.inscription.eleve;
      const classe = absence.inscription.classe;
      const matiere = absence.evaluation.enseignement.matiere;
      const professeur =
        absence.evaluation.enseignement.professeur.user;

      const texte = [
        eleve.nom,
        eleve.prenom,
        eleve.matricule || "",
        classe.nom,
        matiere.nom,
        absence.evaluation.examen.nom,
        absence.motif,
        professeur.nom,
        professeur.prenom,
      ]
        .join(" ")
        .toLowerCase();

      const correspondRecherche =
        !terme || texte.includes(terme);

      const correspondDecision =
        filtreDecision === "TOUTES" ||
        absence.decision === filtreDecision;

      return correspondRecherche && correspondDecision;
    });
  }, [absences, recherche, filtreDecision]);

  function ouvrirDetails(absence: Absence) {
    setAbsenceSelectionnee(absence);

    setDecision(
      absence.decision === "EN_ATTENTE"
        ? "JUSTIFIEE"
        : absence.decision
    );

    setCommentaire(absence.commentaireDecision || "");
    setMessageSucces("");
  }

  function fermerDetails() {
    if (enregistrement) return;

    setAbsenceSelectionnee(null);
    setCommentaire("");
    setMessageSucces("");
  }

  async function enregistrerDecision() {
    if (!absenceSelectionnee) return;

    if (anneeScolaire?.cloturee) {
      setErreur("Cette année scolaire est clôturée.");
      return;
    }

    setEnregistrement(true);
    setErreur("");
    setMessageSucces("");

    try {
      const response = await fetch(
        `/api/proviseur/absences/${absenceSelectionnee.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision,
            commentaireDecision: commentaire,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible d'enregistrer la décision."
        );
      }

      setMessageSucces("Décision enregistrée avec succès.");

      await chargerAbsences();

      setAbsenceSelectionnee(null);
      setCommentaire("");
      setMessageSucces("");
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

  const peutDecider =
    !anneeScolaire?.cloturee;

  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* En-tête */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Gestion des absences
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Consultez et traitez les absences aux examens signalées
            par les professeurs.
          </p>

          {anneeScolaire && (
            <p className="mt-2 text-sm font-medium text-blue-700">
              Année scolaire : {anneeScolaire.libelle}
            </p>
          )}
        </div>

        <button
          onClick={chargerAbsences}
          disabled={chargement}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={chargement ? "animate-spin" : ""}
          />
          Actualiser
        </button>
      </div>

      {/* Année clôturée */}
      {anneeScolaire?.cloturee && (
        <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle size={20} />
          Cette année scolaire est clôturée. Les décisions ne
          peuvent plus être modifiées.
        </div>
      )}

      {/* Erreur */}
      {erreur && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <span>{erreur}</span>
          <button
            onClick={() => setErreur("")}
            aria-label="Fermer"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Total signalé"
          value={statistiques.total}
          icon={<CalendarDays size={20} />}
          color="blue"
        />

        <StatCard
          label="En attente"
          value={statistiques.enAttente}
          icon={<Clock size={20} />}
          color="amber"
        />

        <StatCard
          label="Justifiées"
          value={statistiques.justifiees}
          icon={<CheckCircle2 size={20} />}
          color="green"
        />

        <StatCard
          label="Non justifiées"
          value={statistiques.nonJustifiees}
          icon={<XCircle size={20} />}
          color="red"
        />

        <StatCard
          label="Non classés"
          value={statistiques.nonClasses}
          icon={<GraduationCap size={20} />}
          color="purple"
        />
      </div>

      {/* Filtres */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 md:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un élève, une classe, une matière..."
            className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <select
          value={filtreDecision}
          onChange={(e) => setFiltreDecision(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
        >
          <option value="TOUTES">Toutes les décisions</option>
          <option value="EN_ATTENTE">En attente</option>
          <option value="JUSTIFIEE">Justifiées</option>
          <option value="NON_JUSTIFIEE">Non justifiées</option>
          <option value="NON_CLASSE">Non classés</option>
        </select>
      </div>

      {/* Tableau */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
          <h2 className="font-semibold text-gray-900">
            Absences signalées
          </h2>

          <span className="text-sm text-gray-500">
            {absencesFiltrees.length} résultat(s)
          </span>
        </div>

        {chargement ? (
          <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 size={20} className="animate-spin" />
            Chargement des absences...
          </div>
        ) : absencesFiltrees.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-4 text-center">
            <CalendarDays
              size={38}
              className="mb-3 text-gray-300"
            />

            <p className="font-medium text-gray-700">
              Aucune absence trouvée
            </p>

            <p className="mt-1 text-sm text-gray-400">
              Les absences signalées par les professeurs
              apparaîtront ici.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Élève</th>
                  <th className="px-4 py-3">Classe</th>
                  <th className="px-4 py-3">Matière</th>
                  <th className="px-4 py-3">Examen</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Décision</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {absencesFiltrees.map((absence) => {
                  const eleve = absence.inscription.eleve;
                  const classe = absence.inscription.classe;
                  const enseignement =
                    absence.evaluation.enseignement;

                  return (
                    <tr
                      key={absence.id}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">
                          {nomComplet(eleve.nom, eleve.prenom)}
                        </div>

                        {eleve.matricule && (
                          <div className="text-xs text-gray-400">
                            {eleve.matricule}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {classe.nom}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {enseignement.matiere.nom}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {absence.evaluation.examen.nom}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {formaterDate(
                          absence.evaluation.examen.dateDebut
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                            DECISIONS[absence.decision].color
                          }`}
                        >
                          {DECISIONS[absence.decision].label}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => ouvrirDetails(absence)}
                          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50"
                        >
                          <Eye size={15} />
                          Consulter
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fenêtre de détails */}
      {absenceSelectionnee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 md:p-6">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Détails de l'absence
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Vérifiez les informations avant de prendre une décision.
                </p>
              </div>

              <button
                onClick={fermerDetails}
                disabled={enregistrement}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Fermer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="max-h-[75vh] space-y-5 overflow-y-auto p-5">
              {/* Informations élève */}
              <div className="rounded-xl bg-blue-50 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-800">
                  <UserRound size={17} />
                  Informations de l'élève
                </div>

                <p className="text-lg font-bold text-gray-900">
                  {nomComplet(
                    absenceSelectionnee.inscription.eleve.nom,
                    absenceSelectionnee.inscription.eleve.prenom
                  )}
                </p>

                <p className="mt-1 text-sm text-gray-600">
                  Classe : {absenceSelectionnee.inscription.classe.nom}
                </p>

                {absenceSelectionnee.inscription.eleve.matricule && (
                  <p className="text-sm text-gray-600">
                    Matricule : {absenceSelectionnee.inscription.eleve.matricule}
                  </p>
                )}
              </div>

              {/* Informations examen */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InfoItem
                  icon={<BookOpen size={17} />}
                  label="Matière"
                  value={
                    absenceSelectionnee.evaluation.enseignement.matiere.nom
                  }
                />

                <InfoItem
                  icon={<GraduationCap size={17} />}
                  label="Examen"
                  value={absenceSelectionnee.evaluation.examen.nom}
                />

                <InfoItem
                  icon={<CalendarDays size={17} />}
                  label="Date de l'examen"
                  value={formaterDate(
                    absenceSelectionnee.evaluation.examen.dateDebut
                  )}
                />

                <InfoItem
                  icon={<Clock size={17} />}
                  label="Signalée le"
                  value={formaterDate(absenceSelectionnee.createdAt)}
                />
              </div>

              {/* Professeur */}
              <div className="rounded-lg border border-gray-200 p-3">
                <p className="text-xs font-medium text-gray-500">
                  PROFESSEUR RESPONSABLE
                </p>

                <p className="mt-1 font-semibold text-gray-900">
                  {nomComplet(
                    absenceSelectionnee.signalePar.nom,
                    absenceSelectionnee.signalePar.prenom
                  )}
                </p>
              </div>

              {/* Motif */}
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="mb-2 flex items-center gap-2 font-semibold text-amber-900">
                  <MessageSquare size={17} />
                  Motif signalé par le professeur
                </div>

                <p className="whitespace-pre-wrap text-sm text-gray-700">
                  {absenceSelectionnee.motif}
                </p>
              </div>

              {/* Décision précédente */}
              {absenceSelectionnee.decision !== "EN_ATTENTE" && (
                <div className="rounded-lg border border-gray-200 p-3">
                  <p className="text-xs font-semibold text-gray-500">
                    DÉCISION PRÉCÉDENTE
                  </p>

                  <div className="mt-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        DECISIONS[absenceSelectionnee.decision].color
                      }`}
                    >
                      {DECISIONS[absenceSelectionnee.decision].label}
                    </span>
                  </div>

                  {absenceSelectionnee.decidePar && (
                    <p className="mt-2 text-sm text-gray-600">
                      Décidée par :{" "}
                      {nomComplet(
                        absenceSelectionnee.decidePar.nom,
                        absenceSelectionnee.decidePar.prenom
                      )}
                    </p>
                  )}

                  {absenceSelectionnee.commentaireDecision && (
                    <p className="mt-2 text-sm text-gray-600">
                      Commentaire :{" "}
                      {absenceSelectionnee.commentaireDecision}
                    </p>
                  )}
                </div>
              )}

              {/* Choix décision */}
              <div>
                <h3 className="mb-3 font-semibold text-gray-900">
                  Décision du Proviseur
                </h3>

                <div className="grid gap-2">
                  <DecisionButton
                    active={decision === "JUSTIFIEE"}
                    disabled={!peutDecider || enregistrement}
                    onClick={() => setDecision("JUSTIFIEE")}
                    title="Absence justifiée"
                    description="L'absence est acceptée. La note sera exclue du calcul de la moyenne."
                    color="green"
                  />

                  <DecisionButton
                    active={decision === "NON_JUSTIFIEE"}
                    disabled={!peutDecider || enregistrement}
                    onClick={() => setDecision("NON_JUSTIFIEE")}
                    title="Absence volontaire / non justifiée"
                    description="La note sera considérée comme zéro pour cette matière."
                    color="red"
                  />

                  <DecisionButton
                    active={decision === "NON_CLASSE"}
                    disabled={!peutDecider || enregistrement}
                    onClick={() => setDecision("NON_CLASSE")}
                    title="Élève non classé"
                    description="L'élève sera exclu du classement concerné."
                    color="purple"
                  />
                </div>
              </div>

              {/* Commentaire */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Commentaire du Proviseur (facultatif)
                </label>

                <textarea
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  disabled={!peutDecider || enregistrement}
                  placeholder="Ajouter une explication à votre décision..."
                  className="w-full resize-none rounded-lg border border-gray-200 p-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                />

                <p className="mt-1 text-right text-xs text-gray-400">
                  {commentaire.length}/1000
                </p>
              </div>

              {erreur && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {erreur}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse gap-2 border-t border-gray-100 p-4 sm:flex-row sm:justify-end">
              <button
                onClick={fermerDetails}
                disabled={enregistrement}
                className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Annuler
              </button>

              <button
                onClick={enregistrerDecision}
                disabled={!peutDecider || enregistrement}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {enregistrement ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />
                    Enregistrer la décision
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) {
  const colors: Record<string, string> = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    green: "bg-green-50 text-green-700",
    red: "bg-red-50 text-red-700",
    purple: "bg-purple-50 text-purple-700",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <div className={`rounded-lg p-2 ${colors[color]}`}>
          {icon}
        </div>
      </div>

      <p className="mt-3 text-2xl font-bold text-gray-900">
        {value}
      </p>

      <p className="mt-1 text-xs text-gray-500">
        {label}
      </p>
    </div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-gray-200 p-3">
      <div className="mb-1 flex items-center gap-2 text-xs text-gray-500">
        {icon}
        {label}
      </div>

      <p className="text-sm font-semibold text-gray-900">
        {value}
      </p>
    </div>
  );
}

function DecisionButton({
  active,
  disabled,
  onClick,
  title,
  description,
  color,
}: {
  active: boolean;
  disabled: boolean;
  onClick: () => void;
  title: string;
  description: string;
  color: string;
}) {
  const styles: Record<string, string> = {
    green: active
      ? "border-green-500 bg-green-50 ring-2 ring-green-100"
      : "border-gray-200 hover:border-green-300",
    red: active
      ? "border-red-500 bg-red-50 ring-2 ring-red-100"
      : "border-gray-200 hover:border-red-300",
    purple: active
      ? "border-purple-500 bg-purple-50 ring-2 ring-purple-100"
      : "border-gray-200 hover:border-purple-300",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`w-full rounded-xl border p-3 text-left transition ${styles[color]} disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
            active
              ? "border-blue-600 bg-blue-600"
              : "border-gray-300 bg-white"
          }`}
        >
          {active && (
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
          )}
        </span>

        <div>
          <p className="text-sm font-semibold text-gray-900">
            {title}
          </p>

          <p className="mt-1 text-xs leading-5 text-gray-500">
            {description}
          </p>
        </div>
      </div>
    </button>
  );
}
