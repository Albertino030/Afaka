
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Plus,
  Pencil,
  RefreshCw,
  CheckCircle2,
  CircleX,
  LockKeyhole,
  X,
  AlertCircle,
  LoaderCircle,
  CalendarCheck,
  Archive,
  Search,
} from "lucide-react";

type AnneeScolaire = {
  id: string;
  libelle: string;
  dateDebut: string;
  dateFin: string;
  active: boolean;
  cloturee: boolean;
  createdAt?: string;
};

type FormulaireAnnee = {
  libelle: string;
  dateDebut: string;
  dateFin: string;
};

const formulaireVide: FormulaireAnnee = {
  libelle: "",
  dateDebut: "",
  dateFin: "",
};

function dateInput(value?: string | null): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function dateFr(value?: string | null): string {
  if (!value) return "—";

  const date = dateInput(value);
  const morceaux = date.split("-");

  if (morceaux.length !== 3) return value;

  return `${morceaux[2]}/${morceaux[1]}/${morceaux[0]}`;
}

function datesParDefaut(libelle: string) {
  const resultat = /^(\d{4})-(\d{4})$/.exec(libelle);

  if (!resultat) {
    return { dateDebut: "", dateFin: "" };
  }

  const debut = Number(resultat[1]);
  const fin = Number(resultat[2]);

  if (fin !== debut + 1) {
    return { dateDebut: "", dateFin: "" };
  }

  return {
    dateDebut: `${resultat[1]}-09-01`,
    dateFin: `${resultat[2]}-06-30`,
  };
}

export default function ParametresPage() {
  const [annees, setAnnees] = useState<AnneeScolaire[]>([]);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [anneeModifiee, setAnneeModifiee] =
    useState<AnneeScolaire | null>(null);

  const [formulaire, setFormulaire] =
    useState<FormulaireAnnee>(formulaireVide);

  const chargerAnnees = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const reponse = await fetch("/api/admin/parametre", {
        method: "GET",
        cache: "no-store",
      });

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message ||
            donnees.error ||
            "Impossible de charger les années scolaires.",
        );
      }

      setAnnees(Array.isArray(donnees.annees) ? donnees.annees : []);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Une erreur est survenue pendant le chargement.",
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerAnnees();
  }, [chargerAnnees]);

  const anneeActive = annees.find((annee) => annee.active);

  const anneesFiltrees = annees.filter((annee) =>
    annee.libelle.toLowerCase().includes(recherche.toLowerCase()),
  );

  function ouvrirCreation() {
    setAnneeModifiee(null);
    setFormulaire(formulaireVide);
    setMessage("");
    setErreur("");
    setModalOuvert(true);
  }

  function ouvrirModification(annee: AnneeScolaire) {
    setAnneeModifiee(annee);
    setFormulaire({
      libelle: annee.libelle,
      dateDebut: dateInput(annee.dateDebut),
      dateFin: dateInput(annee.dateFin),
    });
    setMessage("");
    setErreur("");
    setModalOuvert(true);
  }

  function fermerModal() {
    if (envoi) return;

    setModalOuvert(false);
    setAnneeModifiee(null);
    setFormulaire(formulaireVide);
    setErreur("");
  }

  function modifierLibelle(libelle: string) {
    setFormulaire((ancien) => {
      const dates = datesParDefaut(libelle);

      return {
        ...ancien,
        libelle,
        ...(dates.dateDebut && dates.dateFin
          ? {
              dateDebut: dates.dateDebut,
              dateFin: dates.dateFin,
            }
          : {}),
      };
    });
  }

  async function enregistrerAnnee(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!/^\d{4}-\d{4}$/.test(formulaire.libelle)) {
      setErreur("Le format de l'année doit être 2026-2027.");
      return;
    }

    const [anneeDebut, anneeFin] = formulaire.libelle
      .split("-")
      .map(Number);

    if (anneeFin !== anneeDebut + 1) {
      setErreur("Les deux années doivent être consécutives.");
      return;
    }

    if (!formulaire.dateDebut || !formulaire.dateFin) {
      setErreur("Veuillez renseigner les dates de début et de fin.");
      return;
    }

    if (formulaire.dateFin <= formulaire.dateDebut) {
      setErreur("La date de fin doit être postérieure à la date de début.");
      return;
    }

    if (
      Number(formulaire.dateDebut.slice(0, 4)) !== anneeDebut ||
      Number(formulaire.dateFin.slice(0, 4)) !== anneeFin
    ) {
      setErreur(
        "Les dates doivent correspondre aux années indiquées dans le libellé.",
      );
      return;
    }

    setEnvoi(true);

    try {
      const modification = Boolean(anneeModifiee);

      const url = modification
        ? `/api/admin/parametre/${anneeModifiee!.id}`
        : "/api/admin/parametre";

      const corps = modification
        ? {
            action: "modifier",
            libelle: formulaire.libelle,
            dateDebut: formulaire.dateDebut,
            dateFin: formulaire.dateFin,
          }
        : {
            libelle: formulaire.libelle,
            dateDebut: formulaire.dateDebut,
            dateFin: formulaire.dateFin,
          };

      const reponse = await fetch(url, {
        method: modification ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(corps),
      });

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message ||
            donnees.error ||
            "Impossible d'enregistrer cette année scolaire.",
        );
      }

      setModalOuvert(false);
      setAnneeModifiee(null);
      setFormulaire(formulaireVide);

      setMessage(
        modification
          ? "L'année scolaire a été modifiée avec succès."
          : "La nouvelle année scolaire a été créée avec succès.",
      );

      await chargerAnnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Une erreur est survenue pendant l'enregistrement.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  async function executerAction(
    annee: AnneeScolaire,
    action: "activer" | "desactiver" | "cloturer",
  ) {
    const confirmations: Record<typeof action, string> = {
      activer: `Activer l'année scolaire ${annee.libelle} ?`,
      desactiver: `Désactiver l'année scolaire ${annee.libelle} ?`,
      cloturer: `Clôturer définitivement l'année ${annee.libelle} ? Cette opération peut être irréversible.`,
    };

    if (!window.confirm(confirmations[action])) return;

    setErreur("");
    setMessage("");
    setEnvoi(true);

    try {
      const reponse = await fetch(`/api/admin/parametre/${annee.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action }),
      });

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message || donnees.error || "L'opération a échoué.",
        );
      }

      const messages: Record<typeof action, string> = {
        activer: `L'année ${annee.libelle} est maintenant active.`,
        desactiver: `L'année ${annee.libelle} a été désactivée.`,
        cloturer: `L'année ${annee.libelle} a été clôturée.`,
      };

      setMessage(messages[action]);
      await chargerAnnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Une erreur est survenue pendant l'opération.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-slate-800">
      {/* En-tête */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
            <span>Administration</span>
            <span>/</span>
            <span className="font-medium text-yellow-800">Paramètres</span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Paramètres scolaires
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Gérez les années scolaires et leur état.
          </p>
        </div>

        <button
          type="button"
          onClick={ouvrirCreation}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow-500 px-5 py-3 text-sm font-bold text-yellow-950 shadow-sm transition hover:bg-yellow-400 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2"
        >
          <Plus size={19} />
          Nouvelle année scolaire
        </button>
      </div>

      {/* Messages */}
      {message && (
        <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
          <p className="flex-1">{message}</p>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Fermer le message"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {erreur && !modalOuvert && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={20} className="mt-0.5 shrink-0" />
          <p className="flex-1">{erreur}</p>
          <button
            type="button"
            onClick={() => setErreur("")}
            aria-label="Fermer le message"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Résumé */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Année scolaire active
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {anneeActive?.libelle ?? "Aucune"}
              </p>
            </div>

            <div className="rounded-xl bg-yellow-100 p-3 text-yellow-800">
              <CalendarCheck size={24} />
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            {anneeActive
              ? "Année actuellement sélectionnée."
              : "Aucune année n'est actuellement active."}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Total des années
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {annees.length}
              </p>
            </div>

            <div className="rounded-xl bg-slate-100 p-3 text-slate-600">
              <CalendarDays size={24} />
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Toutes les années scolaires enregistrées.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Années clôturées
              </p>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {annees.filter((annee) => annee.cloturee).length}
              </p>
            </div>

            <div className="rounded-xl bg-slate-100 p-3 text-slate-600">
              <Archive size={24} />
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Années terminées et verrouillées.
          </p>
        </div>
      </div>

      {/* Liste des années */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Gestion des années scolaires
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Créez une année, modifiez ses dates ou changez son état.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void chargerAnnees()}
            disabled={chargement}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-yellow-50 hover:text-yellow-900 disabled:opacity-50 sm:self-auto"
          >
            <RefreshCw
              size={16}
              className={chargement ? "animate-spin" : ""}
            />
            Actualiser
          </button>
        </div>

        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-sm">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher une année..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-100"
            />
          </div>
        </div>

        {chargement ? (
          <div className="flex items-center justify-center gap-3 px-5 py-16 text-sm text-slate-500">
            <LoaderCircle size={20} className="animate-spin" />
            Chargement des années scolaires...
          </div>
        ) : anneesFiltrees.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <div className="mb-4 rounded-2xl bg-yellow-100 p-4 text-yellow-800">
              <CalendarDays size={30} />
            </div>

            <h3 className="font-bold text-slate-900">
              {recherche
                ? "Aucun résultat"
                : "Aucune année scolaire enregistrée"}
            </h3>

            <p className="mt-2 max-w-md text-sm text-slate-500">
              {recherche
                ? "Essayez avec un autre libellé."
                : "Créez votre première année scolaire pour commencer à configurer la gestion annuelle."}
            </p>

            {!recherche && (
              <button
                type="button"
                onClick={ouvrirCreation}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-yellow-500 px-4 py-2.5 text-sm font-bold text-yellow-950 transition hover:bg-yellow-400"
              >
                <Plus size={18} />
                Créer une année
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Tableau pour ordinateur */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-bold">Année scolaire</th>
                    <th className="px-5 py-4 font-bold">Date de début</th>
                    <th className="px-5 py-4 font-bold">Date de fin</th>
                    <th className="px-5 py-4 font-bold">Statut</th>
                    <th className="px-5 py-4 text-right font-bold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {anneesFiltrees.map((annee) => (
                    <tr
                      key={annee.id}
                      className="transition hover:bg-yellow-50/40"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="rounded-lg bg-yellow-100 p-2 text-yellow-800">
                            <CalendarDays size={19} />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">
                              {annee.libelle}
                            </p>
                            {annee.active && (
                              <p className="mt-1 text-xs font-semibold text-green-700">
                                Année courante
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {dateFr(annee.dateDebut)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {dateFr(annee.dateFin)}
                      </td>

                      <td className="px-5 py-4">
                        {annee.cloturee ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                            <LockKeyhole size={13} />
                            Clôturée
                          </span>
                        ) : annee.active ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs font-bold text-green-700">
                            <CheckCircle2 size={13} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-50 px-3 py-1.5 text-xs font-bold text-yellow-800">
                            <CircleX size={13} />
                            Inactive
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {!annee.cloturee && (
                            <button
                              type="button"
                              title="Modifier"
                              onClick={() => ouvrirModification(annee)}
                              disabled={envoi}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-yellow-300 hover:bg-yellow-100 hover:text-yellow-900 disabled:opacity-50"
                            >
                              <Pencil size={16} />
                            </button>
                          )}

                          {!annee.active && !annee.cloturee && (
                            <button
                              type="button"
                              onClick={() =>
                                void executerAction(annee, "activer")
                              }
                              disabled={envoi}
                              className="rounded-lg bg-yellow-100 px-3 py-2 text-xs font-bold text-yellow-900 transition hover:bg-yellow-200 disabled:opacity-50"
                            >
                              Activer
                            </button>
                          )}

                          {annee.active && !annee.cloturee && (
                            <button
                              type="button"
                              onClick={() =>
                                void executerAction(annee, "desactiver")
                              }
                              disabled={envoi}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                            >
                              Désactiver
                            </button>
                          )}

                          {!annee.cloturee && (
                            <button
                              type="button"
                              onClick={() =>
                                void executerAction(annee, "cloturer")
                              }
                              disabled={envoi}
                              title="Clôturer l'année"
                              className="rounded-lg border border-red-100 p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              <LockKeyhole size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cartes pour téléphone */}
            <div className="space-y-3 p-4 md:hidden">
              {anneesFiltrees.map((annee) => (
                <div
                  key={annee.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-yellow-100 p-2 text-yellow-800">
                      <CalendarDays size={21} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900">
                        {annee.libelle}
                      </h3>

                      <p className="mt-2 text-xs text-slate-500">
                        Du {dateFr(annee.dateDebut)} au{" "}
                        {dateFr(annee.dateFin)}
                      </p>

                      <div className="mt-3">
                        {annee.cloturee ? (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            Clôturée
                          </span>
                        ) : annee.active ? (
                          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-bold text-green-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-yellow-50 px-3 py-1 text-xs font-bold text-yellow-800">
                            Inactive
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {!annee.cloturee && (
                      <button
                        type="button"
                        onClick={() => ouvrirModification(annee)}
                        disabled={envoi}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-yellow-50 disabled:opacity-50"
                      >
                        <Pencil size={14} />
                        Modifier
                      </button>
                    )}

                    {!annee.active && !annee.cloturee && (
                      <button
                        type="button"
                        onClick={() => void executerAction(annee, "activer")}
                        disabled={envoi}
                        className="rounded-lg bg-yellow-100 px-3 py-2 text-xs font-bold text-yellow-900 hover:bg-yellow-200 disabled:opacity-50"
                      >
                        Activer
                      </button>
                    )}

                    {annee.active && !annee.cloturee && (
                      <button
                        type="button"
                        onClick={() =>
                          void executerAction(annee, "desactiver")
                        }
                        disabled={envoi}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                      >
                        Désactiver
                      </button>
                    )}

                    {!annee.cloturee && (
                      <button
                        type="button"
                        onClick={() => void executerAction(annee, "cloturer")}
                        disabled={envoi}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <LockKeyhole size={14} />
                        Clôturer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!chargement && annees.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            {anneesFiltrees.length} année(s) affichée(s) sur {annees.length}.
          </div>
        )}
      </section>

      {/* Modal de création et de modification */}
      {modalOuvert && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fermerModal();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-modal-annee"
            className="my-auto w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-yellow-100 p-2.5 text-yellow-800">
                  {anneeModifiee ? (
                    <Pencil size={21} />
                  ) : (
                    <CalendarDays size={21} />
                  )}
                </div>

                <div>
                  <h2
                    id="titre-modal-annee"
                    className="text-lg font-extrabold text-slate-900"
                  >
                    {anneeModifiee
                      ? "Modifier l'année scolaire"
                      : "Nouvelle année scolaire"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Renseignez le libellé et les dates.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={fermerModal}
                disabled={envoi}
                aria-label="Fermer le formulaire"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={enregistrerAnnee}>
              <div className="space-y-5 p-5">
                {erreur && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700">
                    <AlertCircle
                      size={18}
                      className="mt-0.5 shrink-0"
                    />
                    <span>{erreur}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="libelle"
                    className="mb-2 block text-sm font-bold text-slate-700"
                  >
                    Libellé de l'année scolaire
                  </label>

                  <input
                    id="libelle"
                    type="text"
                    required
                    maxLength={9}
                    placeholder="Exemple : 2026-2027"
                    value={formulaire.libelle}
                    onChange={(e) => modifierLibelle(e.target.value)}
                    pattern="[0-9]{4}-[0-9]{4}"
                    title="Utilisez le format 2026-2027."
                    disabled={envoi}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-100 disabled:bg-slate-50"
                  />

                  <p className="mt-1.5 text-xs text-slate-500">
                    Format obligatoire : année de début-année de fin.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="dateDebut"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Date de début
                    </label>

                    <input
                      id="dateDebut"
                      type="date"
                      required
                      value={formulaire.dateDebut}
                      onChange={(e) =>
                        setFormulaire((ancien) => ({
                          ...ancien,
                          dateDebut: e.target.value,
                        }))
                      }
                      disabled={envoi}
                      className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-yellow-400 focus:ring-2 focus:ring-yellow-100 disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dateFin"
                      className="mb-2 block text-sm font-bold text-slate-700"
                    >
                      Date de fin
                    </label>

                    <input
                      id="dateFin"
                      type="date"
                      required
                      value={formulaire.dateFin}
                      min={formulaire.dateDebut || undefined}
                      onChange={(e) =>
                        setFormulaire((ancien) => ({
                          ...ancien,
                          dateFin: e.target.value,
                        }))
                      }
                      disabled={envoi}
                      className="w-full min-w-0 rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-yellow-400 focus:ring-2 focus:ring-yellow-100 disabled:bg-slate-50"
                    />
                  </div>
                </div>

                {!anneeModifiee && (
                  <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3">
                    <p className="text-sm font-bold text-yellow-950">
                      À savoir
                    </p>
                    <p className="mt-1 text-xs leading-5 text-yellow-900">
                      La nouvelle année sera créée comme inactive. Vous
                      pourrez l'activer ensuite. La création seule ne fait
                      pas progresser les élèves et ne clôture aucune autre
                      année.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={fermerModal}
                  disabled={envoi}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={envoi}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-yellow-500 px-5 py-2.5 text-sm font-extrabold text-yellow-950 transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {envoi ? (
                    <>
                      <LoaderCircle size={17} className="animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={17} />
                      {anneeModifiee ? "Enregistrer" : "Créer l'année"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}