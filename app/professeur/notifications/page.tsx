"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Mail,
  MailOpen,
  RefreshCw,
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

type Filtre = "TOUTES" | "NON_LUES" | "LUES";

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

export default function NotificationsProfesseurPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [total, setTotal] = useState(0);

  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [filtre, setFiltre] = useState<Filtre>("TOUTES");
  const [selection, setSelection] = useState<Notification | null>(null);

  const chargerNotifications = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const response = await fetch("/api/professeur/notifications", {
        method: "GET",
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de charger les notifications."
        );
      }
      setNotifications(data.notifications || []);
      setNonLues(data.nonLues || 0);
      setTotal(data.total || 0);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerNotifications();
  }, [chargerNotifications]);

  /* Fermer modal avec Échap */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelection(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function marquerCommeLue(notification: Notification) {
    if (notification.lue) return true;
    setEnvoi(true);
    setErreur("");
    try {
      const response = await fetch(
        `/api/professeur/notifications/${notification.id}`,
        { method: "PATCH" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de modifier la notification."
        );
      }
      const dateLecture = data.notification.lueLe;
      setNotifications((anciennes) =>
        anciennes.map((item) =>
          item.id === notification.id
            ? { ...item, lue: true, lueLe: dateLecture }
            : item
        )
      );
      setNonLues((n) => Math.max(0, n - 1));
      setSelection((ancienne) =>
        ancienne?.id === notification.id
          ? { ...ancienne, lue: true, lueLe: dateLecture }
          : ancienne
      );
      return true;
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      return false;
    } finally {
      setEnvoi(false);
    }
  }

  async function toutMarquerCommeLu() {
    if (nonLues === 0 || envoi) return;
    setEnvoi(true);
    setErreur("");
    setMessage("");
    try {
      const response = await fetch("/api/professeur/notifications", {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de modifier les notifications."
        );
      }
      const dateLecture = new Date().toISOString();
      setNotifications((anciennes) =>
        anciennes.map((item) => ({
          ...item,
          lue: true,
          lueLe: item.lueLe || dateLecture,
        }))
      );
      setSelection((ancienne) =>
        ancienne
          ? { ...ancienne, lue: true, lueLe: ancienne.lueLe || dateLecture }
          : null
      );
      setNonLues(0);
      setMessage(data.message);
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setEnvoi(false);
    }
  }

  async function ouvrirNotification(notification: Notification) {
    if (!notification.lue) {
      const succes = await marquerCommeLue(notification);
      if (!succes) return;
    }
    setSelection({ ...notification, lue: true });
  }

  function ouvrirLien(notification: Notification) {
    const lien = notification.lien;
    if (!lien) return;
    if (!lien.startsWith("/") || lien.startsWith("//")) {
      setErreur("Le lien de cette notification n'est pas valide.");
      return;
    }
    window.location.href = lien;
  }

  const notificationsFiltrees = notifications.filter((notification) => {
    if (filtre === "NON_LUES") return !notification.lue;
    if (filtre === "LUES") return notification.lue;
    return true;
  });

  function formaterDate(date: string) {
    return new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (chargement) {
    return (
      <main className="flex min-h-[300px] items-center justify-center bg-gray-50 p-3 sm:p-5">
        <p className="text-sm text-gray-500">
          Chargement des notifications...
        </p>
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
                Consultez les informations et communications de l'établissement.
              </p>
            </div>
          </div>

          <BoutonEau
            variante="principal"
            onClick={() => {
              setMessage("");
              void chargerNotifications();
            }}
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

        {/* STATISTIQUES */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <CarteStat
            titre="Total notifications"
            valeur={String(total)}
            icone={<Bell size={15} />}
            variante="sombre"
          />
          <CarteStat
            titre="Non lues"
            valeur={String(nonLues)}
            icone={<Mail size={15} />}
            variante="jaune"
          />
          <CarteStat
            titre="Lues"
            valeur={String(Math.max(0, total - nonLues))}
            icone={<MailOpen size={15} />}
          />
        </section>

        {/* FILTRES + ACTION */}
        <section className="anim-apparition rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Boîte de réception
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                {notificationsFiltrees.length} notification(s) affichée(s)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtre}
                onChange={(e) => setFiltre(e.target.value as Filtre)}
                aria-label="Filtrer les notifications"
                className="champ rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs"
              >
                <option value="TOUTES">Toutes les notifications</option>
                <option value="NON_LUES">Non lues</option>
                <option value="LUES">Lues</option>
              </select>

              <BoutonEau
                variante="principal"
                onClick={() => void toutMarquerCommeLu()}
                disabled={envoi || nonLues === 0}
                delai={250}
              >
                <CheckCircle2 size={14} />
                {envoi ? "Traitement..." : "Tout marquer comme lu"}
              </BoutonEau>
            </div>
          </div>
        </section>

        {/* LISTE */}
        <section className="space-y-2">
          {notificationsFiltrees.length === 0 ? (
            <div className="anim-apparition rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <Bell size={22} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-gray-900">
                Aucune notification
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Vous n'avez aucune notification dans cette catégorie.
              </p>
            </div>
          ) : (
            notificationsFiltrees.map((notification, index) => (
              <article
                key={notification.id}
                className={`anim-apparition flex flex-col justify-between gap-3 rounded-xl border p-3 shadow-sm transition sm:flex-row sm:items-center ${
                  notification.lue
                    ? "border-gray-200 bg-white"
                    : "border-[#F2C800] bg-[#FFF6BF]"
                }`}
                style={{
                  animationDelay: `${Math.min(index, 10) * 30}ms`,
                }}
              >
                <button
                  type="button"
                  onClick={() => void ouvrirNotification(notification)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      notification.lue
                        ? "bg-gray-100 text-gray-600"
                        : "bg-[#FFE55C] text-gray-900"
                    }`}
                  >
                    {notification.lue ? (
                      <MailOpen size={16} />
                    ) : (
                      <Mail size={16} />
                    )}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-bold text-gray-900">
                        {notification.titre}
                      </h3>
                      {!notification.lue && (
                        <span className="rounded-full bg-gray-900 px-2 py-0.5 text-[10px] font-bold text-[#FFE55C]">
                          Non lue
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-xs text-gray-600">
                      {notification.message}
                    </p>
                    <p className="mt-1 text-[10px] text-gray-400">
                      {formaterDate(notification.createdAt)}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <BoutonEau
                    variante="clair"
                    onClick={() => void ouvrirNotification(notification)}
                    disabled={envoi}
                    delai={250}
                  >
                    Voir
                  </BoutonEau>

                  {!notification.lue && (
                    <BoutonEau
                      variante="principal"
                      onClick={() => void marquerCommeLue(notification)}
                      disabled={envoi}
                      delai={250}
                    >
                      <CheckCircle2 size={13} />
                      Marquer comme lue
                    </BoutonEau>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      {/* MODAL DE DÉTAIL */}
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
                    {selection.lue ? "Notification lue" : "Notification non lue"}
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
                  <BoutonEau
                    variante="principal"
                    onClick={() => ouvrirLien(selection)}
                    delai={250}
                    className="w-full justify-center"
                  >
                    Ouvrir la page concernée
                  </BoutonEau>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                <BoutonEau
                  onClick={() => setSelection(null)}
                  delai={250}
                >
                  Fermer
                </BoutonEau>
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
          .btn-eau,
          .carte-anim {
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