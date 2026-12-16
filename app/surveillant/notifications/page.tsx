"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  RefreshCw,
  Inbox,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type Notification = {
  id: string;
  titre: string;
  message: string;
  lue: boolean;
  lueLe: string | null;
  lien: string | null;
  createdAt: string;
};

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
/*  CarteStat                                                                 */
/* -------------------------------------------------------------------------- */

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

export default function NotificationsSurveillantPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [chargement, setChargement] = useState(true);
  const [actualisation, setActualisation] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [selection, setSelection] = useState<Notification | null>(null);

  const chargerNotifications = useCallback(async (silencieux = false) => {
    try {
      if (!silencieux) setChargement(true);
      setErreur("");
      const response = await fetch("/api/surveillant/notifications", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de chargement.");
      }
      setNotifications(data.notifications || []);
      setNonLues(data.nonLues || 0);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les notifications."
      );
    } finally {
      setChargement(false);
      setActualisation(false);
    }
  }, []);

  useEffect(() => {
    void chargerNotifications();
  }, [chargerNotifications]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelection(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function marquerCommeLue(notification: Notification) {
    if (notification.lue) return true;
    try {
      setEnvoi(true);
      setErreur("");
      const response = await fetch(
        `/api/surveillant/notifications/${notification.id}`,
        { method: "PATCH" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de mise à jour.");
      }
      const dateLecture = data.notification?.lueLe ?? new Date().toISOString();
      setNotifications((ancien) =>
        ancien.map((item) =>
          item.id === notification.id
            ? { ...item, lue: true, lueLe: dateLecture }
            : item
        )
      );
      setNonLues((n) => Math.max(0, n - 1));
      setSelection((ancien) =>
        ancien?.id === notification.id
          ? { ...ancien, lue: true, lueLe: dateLecture }
          : ancien
      );
      return true;
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de modifier cette notification."
      );
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  async function toutMarquerCommeLu() {
    if (nonLues === 0 || envoi) return;
    try {
      setEnvoi(true);
      setErreur("");
      const response = await fetch("/api/surveillant/notifications", {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de mise à jour.");
      }
      const dateLecture = new Date().toISOString();
      setNotifications((ancien) =>
        ancien.map((item) => ({
          ...item,
          lue: true,
          lueLe: item.lueLe || dateLecture,
        }))
      );
      setNonLues(0);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de modifier les notifications."
      );
    } finally {
      setEnvoi(false);
    }
  }

  function formaterDate(date: string) {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3 text-gray-800 sm:p-5 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* ------------------------------ En-tête ------------------------------ */}
        <header className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/70 text-gray-900">
              <Bell size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold">Notifications</h1>
                {nonLues > 0 && (
                  <span className="rounded-full bg-gray-900 px-2.5 py-0.5 text-xs font-bold text-[#FFE55C]">
                    {nonLues} non lue(s)
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-gray-700">
                {notifications.length} notification(s) · {nonLues} non lue(s)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <BoutonEau
              onClick={() => {
                setActualisation(true);
                void chargerNotifications(true);
              }}
              disabled={actualisation}
              delai={250}
            >
              <RefreshCw
                size={14}
                className={actualisation ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonEau>
            {nonLues > 0 && (
              <BoutonEau
                variante="principal"
                onClick={() => void toutMarquerCommeLu()}
                disabled={envoi}
              >
                {envoi ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <CheckCheck size={14} />
                )}
                Tout marquer comme lu
              </BoutonEau>
            )}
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

        {/* ------------------------------ Chiffres ------------------------------ */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <CarteStat
            titre="Total notifications"
            valeur={String(notifications.length)}
            icone={<Bell size={15} />}
            variante="sombre"
          />
          <CarteStat
            titre="Non lues"
            valeur={String(nonLues)}
            icone={<BellRing size={15} />}
            variante="jaune"
          />
          <CarteStat
            titre="Lues"
            valeur={String(Math.max(0, notifications.length - nonLues))}
            icone={<CheckCircle2 size={15} />}
          />
        </section>

        {/* ------------------------------ Liste ------------------------------ */}
        <section className="anim-apparition overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 p-3">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Toutes les notifications
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                Les plus récentes en premier
              </p>
            </div>
          </div>

          {chargement ? (
            <div className="flex flex-col items-center justify-center py-10">
              <Loader2 size={26} className="animate-spin text-[#F2C800]" />
              <p className="mt-2 text-xs text-gray-500">
                Chargement des notifications...
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <div className="rounded-full bg-[#FFE55C] p-3 text-gray-900">
                <Inbox size={24} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-gray-900">
                Aucune notification
              </h3>
              <p className="mt-1 max-w-sm text-xs text-gray-500">
                Vous n'avez pas encore reçu de notification. Les prochaines
                annonces apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {notifications.map((notification, index) => (
                <article
                  key={notification.id}
                  className={`anim-apparition p-3 transition-colors hover:bg-[#FFFBE0] ${
                    !notification.lue ? "bg-[#FFF6BF]" : "bg-white"
                  }`}
                  style={{
                    animationDelay: `${Math.min(index, 10) * 30}ms`,
                  }}
                >
                  <div className="flex gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        notification.lue
                          ? "bg-gray-100 text-gray-500"
                          : "bg-[#FFE55C] text-gray-900"
                      }`}
                    >
                      {notification.lue ? (
                        <Bell size={15} />
                      ) : (
                        <BellRing size={15} />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-gray-900">
                          {notification.titre}
                        </h3>
                        {!notification.lue && (
                          <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-[#FFE55C]">
                            NOUVEAU
                          </span>
                        )}
                      </div>

                      <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-gray-600">
                        {notification.message}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-[10px] text-gray-400">
                          <Clock size={11} />
                          {formaterDate(notification.createdAt)}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <BoutonEau
                            variante="clair"
                            onClick={() => {
                              setSelection(notification);
                              if (!notification.lue) {
                                void marquerCommeLue(notification);
                              }
                            }}
                            delai={250}
                          >
                            Voir
                          </BoutonEau>

                          {!notification.lue && (
                            <BoutonEau
                              variante="principal"
                              onClick={() =>
                                void marquerCommeLue(notification)
                              }
                              disabled={envoi}
                              delai={250}
                            >
                              {envoi ? (
                                <Loader2
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : (
                                <Check size={12} />
                              )}
                              Marquer comme lu
                            </BoutonEau>
                          )}

                          {notification.lue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                              <CheckCircle2 size={11} /> Lu
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ---------------------- MODALE DÉTAIL ---------------------- */}
      {selection && (
        <div
          className="anim-fondu fixed inset-0 z-50 flex items-center justify-center bg-gray-900/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelection(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-notification"
            className="anim-pop my-auto w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
                  <Bell size={16} />
                </span>
                <div>
                  <h2
                    id="titre-notification"
                    className="text-base font-bold text-gray-900"
                  >
                    Détail de la notification
                  </h2>
                  <p className="text-xs text-gray-500">
                    {selection.lue
                      ? "Notification lue"
                      : "Notification non lue"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelection(null)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-gray-900">
                {selection.titre}
              </h3>
              <p className="whitespace-pre-wrap text-sm leading-6 text-gray-700">
                {selection.message}
              </p>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-500">
                Reçue le : {formaterDate(selection.createdAt)}
                {selection.lueLe && (
                  <>
                    <br />
                    Lue le : {formaterDate(selection.lueLe)}
                  </>
                )}
              </div>

              {selection.lien && (
                <div className="border-t border-gray-100 pt-3">
                  <Link
                    href={selection.lien}
                    onClick={() => {
                      if (!selection.lue) {
                        void marquerCommeLue(selection);
                      }
                      setSelection(null);
                    }}
                    className="btn-eau relative inline-flex w-full items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-gray-900 bg-white px-3 py-1.5 text-xs font-bold text-gray-900 transition hover:border-[#F2C800]"
                  >
                    <span aria-hidden className="eau" />
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      Ouvrir la page concernée
                      <ArrowRight size={13} />
                    </span>
                  </Link>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                <BoutonEau onClick={() => setSelection(null)} delai={250}>
                  Fermer
                </BoutonEau>
              </div>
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