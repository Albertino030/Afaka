"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
} from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Presence = {
  id: string;
  datePresence: string;
  statut: string;
  heureArrivee: string | null;
  heureDepart: string | null;
  latitude: number | null;
  longitude: number | null;
  precisionLocalisation: number | null;
  latitudeDepart: number | null;
  longitudeDepart: number | null;
  precisionDepart: number | null;
};

type Donnees = {
  presencesDuJour: Presence[];
  presenceEnCours: Presence | null;
  historique: Presence[];
};

type Coordonnees = {
  latitude: number;
  longitude: number;
  precisionLocalisation: number;
};

const PRECISION_CIBLE = 20;
const PRECISION_MAXIMALE = 50;
const DELAI_LOCALISATION = 30000;

function heure(date: string | null) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Indian/Antananarivo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

function dateTexte(date: string) {
  const valeur = date.slice(0, 10);
  const [annee, mois, jour] = valeur.split("-");
  return `${jour}/${mois}/${annee}`;
}

function positionTexte(lat: number | null, lon: number | null) {
  if (lat === null || lon === null) return "Non disponible";
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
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
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function PresencesProfesseurPage() {
  const [donnees, setDonnees] = useState<Donnees>({
    presencesDuJour: [],
    presenceEnCours: null,
    historique: [],
  });
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [etatLocalisation, setEtatLocalisation] = useState("");
  const [detailPosition, setDetailPosition] = useState<Presence | null>(null);

  const chargerPresences = useCallback(async () => {
    try {
      const response = await fetch("/api/professeur/presences", {
        method: "GET",
        cache: "no-store",
      });
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(
          resultat.message || "Impossible de charger les présences."
        );
      }
      const liste: Presence[] =
        resultat.presencesDuJour ??
        (resultat.presenceDuJour ? [resultat.presenceDuJour] : []);
      const presenceActive: Presence | null =
        resultat.presenceEnCours ??
        liste.find((p) => p.heureArrivee && !p.heureDepart) ??
        null;
      setDonnees({
        presencesDuJour: liste,
        presenceEnCours: presenceActive,
        historique: resultat.historique ?? [],
      });
      setErreur("");
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerPresences();
  }, [chargerPresences]);

  async function obtenirGPS(): Promise<Coordonnees> {
    if (!navigator.geolocation) {
      throw new Error(
        "La localisation GPS n'est pas disponible dans ce navigateur."
      );
    }
    if (!window.isSecureContext) {
      throw new Error(
        "La localisation nécessite une connexion sécurisée HTTPS."
      );
    }
    setEtatLocalisation(
      "Recherche de votre position GPS... Veuillez patienter."
    );

    return new Promise((resolve, reject) => {
      let meilleurePosition: GeolocationPosition | null = null;
      let watchId: number | null = null;
      let timer: number | null = null;
      let termine = false;

      const nettoyer = () => {
        if (watchId !== null) {
          navigator.geolocation.clearWatch(watchId);
          watchId = null;
        }
        if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
      };

      const terminerAvecSucces = (position: GeolocationPosition) => {
        if (termine) return;
        termine = true;
        nettoyer();
        setEtatLocalisation("");
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          precisionLocalisation: position.coords.accuracy,
        });
      };

      const terminerAvecErreur = (texte: string) => {
        if (termine) return;
        termine = true;
        nettoyer();
        setEtatLocalisation("");
        reject(new Error(texte));
      };

      timer = window.setTimeout(() => {
        if (!meilleurePosition) {
          terminerAvecErreur(
            "Le navigateur n'a pas réussi à déterminer votre position."
          );
          return;
        }
        const precision = meilleurePosition.coords.accuracy;
        if (precision <= PRECISION_MAXIMALE) {
          terminerAvecSucces(meilleurePosition);
          return;
        }
        terminerAvecErreur(
          `Position trop imprécise : ± ${Math.round(precision)} mètres.`
        );
      }, DELAI_LOCALISATION);

      watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (termine) return;
          const precision = position.coords.accuracy;
          if (
            !meilleurePosition ||
            precision < meilleurePosition.coords.accuracy
          ) {
            meilleurePosition = position;
          }
          setEtatLocalisation(
            `Position détectée : précision ± ${Math.round(
              precision
            )} mètres.`
          );
          if (precision <= PRECISION_CIBLE) {
            terminerAvecSucces(position);
          }
        },
        (error) => {
          if (termine) return;
          if (error.code === error.PERMISSION_DENIED) {
            terminerAvecErreur("Accès à la localisation refusé.");
            return;
          }
          if (error.code === error.POSITION_UNAVAILABLE) {
            setEtatLocalisation(
              "Position momentanément indisponible. Recherche d'un autre signal GPS..."
            );
            return;
          }
          if (error.code === error.TIMEOUT) {
            setEtatLocalisation(
              "La recherche GPS prend du temps. Attente de la meilleure position..."
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: DELAI_LOCALISATION,
          maximumAge: 0,
        }
      );
    });
  }

  async function enregistrer(action: "ARRIVEE" | "DEPART") {
    if (enregistrement) return;
    if (action === "DEPART" && !donnees.presenceEnCours) {
      setErreur("Aucune période de présence n'est ouverte.");
      return;
    }
    setEnregistrement(true);
    setErreur("");
    setMessage("");
    setEtatLocalisation("");

    try {
      const gps = await obtenirGPS();
      if (gps.precisionLocalisation > PRECISION_MAXIMALE) {
        throw new Error(
          `Position trop imprécise : ± ${Math.round(
            gps.precisionLocalisation
          )} mètres.`
        );
      }
      setEtatLocalisation(
        `Position validée : ± ${Math.round(
          gps.precisionLocalisation
        )} mètres.`
      );
      const response = await fetch("/api/professeur/presences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          presenceId:
            action === "DEPART" ? donnees.presenceEnCours?.id : undefined,
          ...gps,
        }),
      });
      const resultat = await response.json();
      if (!response.ok) {
        throw new Error(resultat.message || "Enregistrement impossible.");
      }
      setMessage(
        `${resultat.message || "Enregistrement effectué."} Précision GPS : ± ${Math.round(
          gps.precisionLocalisation
        )} mètres.`
      );
      setEtatLocalisation("");
      await chargerPresences();
    } catch (error) {
      setEtatLocalisation("");
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  if (chargement) {
    return (
      <main className="flex min-h-[220px] items-center justify-center bg-gray-50 p-3 sm:p-5">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FFE55C] border-t-gray-900" />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* EN-TÊTE */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <Clock size={18} />
            </span>
            <div>
              <h1 className="text-lg font-extrabold">Ma présence</h1>
              <p className="mt-0.5 text-xs text-gray-700">
                Gestion de mes arrivées et départs à l'établissement.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-bold text-gray-900">
              {donnees.presencesDuJour.length} période(s) aujourd'hui
            </span>

            <BoutonEau
              variante="principal"
              onClick={() => void chargerPresences()}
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

        {/* MESSAGES */}
        {erreur && (
          <div
            role="alert"
            className="anim-glisse flex items-start justify-between gap-3 rounded-xl border border-gray-300 bg-white p-3 text-sm text-gray-800"
          >
            <span className="flex items-start gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertCircle size={14} />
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

        {etatLocalisation && (
          <div className="anim-glisse rounded-xl border border-[#F2C800] bg-[#FFE55C]/40 p-3 text-xs font-semibold text-gray-800">
            {etatLocalisation}
          </div>
        )}

        {/* PÉRIODE ACTUELLE */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                <Clock size={16} />
              </span>
              <h2 className="text-sm font-bold text-gray-900">
                Ma période actuelle
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                donnees.presenceEnCours
                  ? "bg-[#FFE55C] text-gray-900"
                  : "bg-gray-100 text-gray-600"
              }`}
            >
              {donnees.presenceEnCours ? "Présence ouverte" : "Non présent"}
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {donnees.presenceEnCours ? (
                <>
                  <p className="text-xs text-gray-500">
                    Heure de la dernière arrivée
                  </p>
                  <p className="text-3xl font-extrabold text-gray-900">
                    {heure(donnees.presenceEnCours.heureArrivee)}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Votre période de présence est en cours.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-gray-900">
                    Aucune période ouverte.
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Enregistrez votre arrivée lorsque vous entrez dans
                    l'établissement.
                  </p>
                </>
              )}
            </div>

            {donnees.presenceEnCours ? (
              <BoutonEau
                variante="principal"
                onClick={() => void enregistrer("DEPART")}
                disabled={enregistrement}
                delai={250}
                className="min-w-[180px] justify-center"
              >
                <LogOut size={14} />
                {enregistrement
                  ? "Recherche de position..."
                  : "Enregistrer le départ"}
              </BoutonEau>
            ) : (
              <BoutonEau
                variante="principal"
                onClick={() => void enregistrer("ARRIVEE")}
                disabled={enregistrement}
                delai={250}
                className="min-w-[180px] justify-center"
              >
                <LogIn size={14} />
                {enregistrement
                  ? "Recherche de position..."
                  : "+ Nouvelle arrivée"}
              </BoutonEau>
            )}
          </div>
        </section>

        {/* PÉRIODES D'AUJOURD'HUI */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 p-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                <CalendarDays size={14} />
              </span>
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  Périodes d'aujourd'hui
                </h2>
                <p className="text-xs text-gray-500">
                  Détail des arrivées et des départs.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-bold text-gray-700">
              {donnees.presencesDuJour.length}
            </span>
          </div>

          {donnees.presencesDuJour.length === 0 ? (
            <p className="p-6 text-center text-xs text-gray-500">
              Aucune présence enregistrée aujourd'hui.
            </p>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Période</th>
                    <th className="px-4 py-2.5 font-semibold">Arrivée</th>
                    <th className="px-4 py-2.5 font-semibold">Départ</th>
                    <th className="px-4 py-2.5 font-semibold">État</th>
                    <th className="px-4 py-2.5 text-right font-semibold">
                      Localisation
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {donnees.presencesDuJour.map((presence, index) => (
                    <tr
                      key={presence.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5 font-semibold text-gray-900">
                        {index + 1}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-gray-900">
                        {heure(presence.heureArrivee)}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {heure(presence.heureDepart)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            presence.heureDepart
                              ? "bg-gray-100 text-gray-700"
                              : "bg-[#FFE55C] text-gray-900"
                          }`}
                        >
                          {presence.heureDepart ? "Terminée" : "En cours"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <BoutonEau
                          variante="icone"
                          title="Voir la position"
                          aria-label="Voir la position"
                          onClick={() => setDetailPosition(presence)}
                          delai={250}
                        >
                          <MapPin size={14} />
                        </BoutonEau>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* HISTORIQUE */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-2.5 border-b border-gray-100 p-3">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-100 text-gray-700">
              <Clock size={14} />
            </span>
            <h2 className="text-sm font-bold text-gray-900">
              Historique de mes présences
            </h2>
          </div>

          {donnees.historique.length === 0 ? (
            <p className="p-6 text-center text-xs text-gray-500">
              Aucun historique disponible.
            </p>
          ) : (
            <div className="scrollbar-hover overflow-x-auto">
              <table className="w-full min-w-[500px] text-left text-sm">
                <thead className="bg-gray-50 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-4 py-2.5 font-semibold">Arrivée</th>
                    <th className="px-4 py-2.5 font-semibold">Départ</th>
                    <th className="px-4 py-2.5 font-semibold">État</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {donnees.historique.map((presence, index) => (
                    <tr
                      key={presence.id}
                      className="anim-apparition transition-colors hover:bg-[#FFFBE0]"
                      style={{
                        animationDelay: `${Math.min(index, 10) * 30}ms`,
                      }}
                    >
                      <td className="px-4 py-2.5 text-gray-700">
                        {dateTexte(presence.datePresence)}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {heure(presence.heureArrivee)}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700">
                        {heure(presence.heureDepart)}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-xs font-semibold text-gray-900">
                          {presence.heureDepart ? "Terminée" : "En cours"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* MODAL POSITION */}
      {detailPosition && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailPosition(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-position"
            className="anim-pop my-auto w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                  <MapPin size={16} />
                </span>
                <div>
                  <h2
                    id="titre-position"
                    className="text-base font-bold text-gray-900"
                  >
                    Position enregistrée
                  </h2>
                  <p className="text-xs text-gray-500">
                    Détail de la localisation GPS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailPosition(null)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2">
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Arrivée
                </p>
                <p className="mt-1 text-xs font-semibold text-gray-800">
                  {positionTexte(
                    detailPosition.latitude,
                    detailPosition.longitude
                  )}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Précision :{" "}
                  {detailPosition.precisionLocalisation !== null
                    ? `± ${Math.round(
                        detailPosition.precisionLocalisation
                      )} m`
                    : "Non disponible"}
                </p>
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                <p className="text-[10px] font-bold uppercase text-gray-400">
                  Départ
                </p>
                <p className="mt-1 text-xs font-semibold text-gray-800">
                  {positionTexte(
                    detailPosition.latitudeDepart,
                    detailPosition.longitudeDepart
                  )}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  Précision :{" "}
                  {detailPosition.precisionDepart !== null
                    ? `± ${Math.round(detailPosition.precisionDepart)} m`
                    : "Non disponible"}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* STYLES */}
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