"use client";

import { useCallback, useEffect, useState } from "react";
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
/*  Bouton « bouteille d'eau »                                                */
/* -------------------------------------------------------------------------- */

type PropsBoutonEau = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: "clair" | "sombre" | "jaune";
};

function BoutonEau({
  variante = "clair",
  className = "",
  children,
  onClick,
  ...reste
}: PropsBoutonEau) {
  const [clics, setClics] = useState(0);

  const styles = {
    clair:
      "rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800",
    sombre:
      "rounded-lg border border-gray-900 bg-white px-2.5 py-1.5 text-xs font-bold text-gray-900",
    jaune:
      "rounded-lg border border-[#F2C800] bg-[#FFE55C] px-3 py-1.5 text-xs font-bold text-gray-900",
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

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const chargerNotifications = useCallback(async () => {
    try {
      setError("");
      const response = await fetch("/api/proviseur/notifications", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de chargement.");
      }
      setNotifications(data.notifications || []);
      setNonLues(data.nonLues || 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de charger les notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    chargerNotifications();
  }, [chargerNotifications]);

  const marquerCommeLue = async (id: string) => {
    try {
      setUpdating(id);
      const response = await fetch(`/api/proviseur/notifications/${id}`, {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de mise à jour.");
      }
      setNotifications((ancien) =>
        ancien.map((notification) =>
          notification.id === id
            ? { ...notification, lue: true, lueLe: new Date().toISOString() }
            : notification
        )
      );
      setNonLues((ancien) => Math.max(0, ancien - 1));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de modifier cette notification."
      );
    } finally {
      setUpdating(null);
    }
  };

  const toutMarquerCommeLu = async () => {
    try {
      setMarkingAll(true);
      const response = await fetch("/api/proviseur/notifications", {
        method: "PATCH",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Erreur de mise à jour.");
      }
      setNotifications((ancien) =>
        ancien.map((notification) => ({
          ...notification,
          lue: true,
          lueLe: notification.lueLe || new Date().toISOString(),
        }))
      );
      setNonLues(0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Impossible de modifier les notifications."
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const formaterDate = (date: string) => {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date));
  };

  return (
    <main className="min-h-screen bg-gray-50 p-3 sm:p-4">
      <div className="mx-auto max-w-5xl space-y-3">

        {/* ============================ EN-TÊTE ============================ */}
        <section className="anim-apparition flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-1.5 text-lg font-extrabold">
              <Bell size={18} /> Notifications
            </h1>
            <p className="text-xs text-gray-700">
              {notifications.length} notification(s) · {nonLues} non lue(s)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <BoutonEau variante="sombre" onClick={chargerNotifications} disabled={loading}>
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
              Actualiser
            </BoutonEau>

            {nonLues > 0 && (
              <BoutonEau variante="jaune" onClick={toutMarquerCommeLu} disabled={markingAll}>
                {markingAll ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <CheckCheck size={12} />
                )}
                Tout marquer comme lu
              </BoutonEau>
            )}
          </div>
        </section>

        {/* ============================ ALERTE ============================ */}
        {error && (
          <div role="alert" className="anim-apparition flex items-start justify-between gap-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFE55C]">
                <AlertCircle size={13} />
              </span>
              {error}
            </span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Fermer"
              className="text-gray-500 hover:text-gray-900"
            >
              ✕
            </button>
          </div>
        )}

        {/* ============================ KPI COMPACTS ============================ */}
        <section className="grid grid-cols-2 gap-2">
          <div className="carte-anim anim-apparition rounded-lg border border-gray-900 bg-gray-900 p-2.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-medium opacity-80">Total notifications</p>
              <Bell size={14} className="opacity-70" />
            </div>
            <p className="mt-0.5 text-lg font-extrabold">{notifications.length}</p>
          </div>

          <div className="carte-anim anim-apparition rounded-lg border border-[#F2C800] bg-[#FFE55C] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-medium text-gray-700">Non lues</p>
              <BellRing size={14} className="text-gray-700" />
            </div>
            <p className="mt-0.5 text-lg font-extrabold text-gray-900">{nonLues}</p>
          </div>
        </section>

        {/* ============================ LISTE ============================ */}
        <section className="anim-apparition overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-3 py-2">
            <h2 className="text-xs font-bold text-gray-900">Toutes les notifications</h2>
            <span className="text-[10px] text-gray-500">
              Les plus récentes en premier
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 size={26} className="animate-spin text-[#F2C800]" />
              <p className="mt-2 text-xs text-gray-500">Chargement des notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-3 py-12 text-center">
              <div className="rounded-full bg-gray-100 p-4 text-gray-400">
                <Inbox size={28} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-gray-900">Aucune notification</h3>
              <p className="mt-1 max-w-sm text-xs text-gray-500">
                Vous n'avez pas encore reçu de notification. Les prochaines annonces
                apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`anim-apparition p-3 transition hover:bg-gray-50 ${
                    !notification.lue ? "bg-[#FFF6BF]" : "bg-white"
                  }`}
                >
                  <div className="flex gap-2.5">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        notification.lue
                          ? "bg-gray-100 text-gray-500"
                          : "bg-[#FFE55C] text-gray-900"
                      }`}
                    >
                      {notification.lue ? <Bell size={15} /> : <BellRing size={15} />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-gray-900">{notification.titre}</h3>
                        {!notification.lue && (
                          <span className="rounded-full bg-gray-900 px-1.5 py-0.5 text-[9px] font-bold text-white">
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

                        <div className="flex flex-wrap items-center gap-1">
                          {notification.lien && (
                            <Link
                              href={notification.lien}
                              onClick={() => {
                                if (!notification.lue) {
                                  void marquerCommeLue(notification.id);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-white px-2 py-1 text-[10px] font-bold text-gray-900 transition hover:bg-gray-900 hover:text-white"
                            >
                              Consulter <ArrowRight size={11} />
                            </Link>
                          )}

                          {!notification.lue && (
                            <BoutonEau
                              variante="jaune"
                              onClick={() => marquerCommeLue(notification.id)}
                              disabled={updating === notification.id}
                              title="Marquer comme lu"
                            >
                              {updating === notification.id ? (
                                <Loader2 size={11} className="animate-spin" />
                              ) : (
                                <Check size={11} />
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
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="pb-2 text-center text-[10px] text-gray-400">
          AFAKA · Notifications du Proviseur
        </p>
      </div>
    </main>
  );
}