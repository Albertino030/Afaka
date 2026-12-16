
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  Search,
  X,
  ExternalLink,
  Inbox,
  CalendarDays,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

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

type BoutonProps = {
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "jaune" | "gris";
  className?: string;
};

function BoutonAnime({
  children,
  onClick,
  disabled = false,
  variant = "jaune",
  className = "",
}: BoutonProps) {
  const [animation, setAnimation] = useState(false);

  function cliquer() {
    if (disabled || animation) return;

    setAnimation(true);

    window.setTimeout(() => {
      setAnimation(false);
      onClick?.();
    }, 420);
  }

  return (
    <button
      type="button"
      disabled={disabled || animation}
      onClick={cliquer}
      className={`relative isolate inline-flex items-center justify-center gap-1.5 overflow-hidden rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 ${
        variant === "jaune"
          ? "border-[#F2C94C] bg-[#F2C94C] text-[#404040]"
          : "border-[#D1D5DB] bg-white text-[#555555]"
      } ${className}`}
    >
      <span
        className={`absolute inset-0 z-0 origin-bottom bg-[#F2C94C] transition-transform duration-[420ms] ease-out ${
          animation ? "scale-y-100" : "scale-y-0"
        }`}
      />
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {children}
      </span>
    </button>
  );
}

function Modal({
  titre,
  children,
  fermer,
  largeur = "max-w-md",
}: {
  titre: string;
  children: React.ReactNode;
  fermer: () => void;
  largeur?: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-3 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) fermer();
      }}
    >
      <div className={`w-full ${largeur} animate-[apparition_180ms_ease-out] overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <h2 className="text-sm font-bold text-[#404040]">{titre}</h2>
          <button
            onClick={fermer}
            className="rounded-md p-1.5 text-[#777777] transition hover:bg-[#F1F2F4]"
            aria-label="Fermer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [total, setTotal] = useState(0);

  const [filtre, setFiltre] = useState<Filtre>("TOUTES");
  const [recherche, setRecherche] = useState("");

  const [chargement, setChargement] = useState(true);
  const [actionEnCours, setActionEnCours] = useState(false);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [notificationSelectionnee, setNotificationSelectionnee] =
    useState<Notification | null>(null);

  const [confirmationToutes, setConfirmationToutes] = useState(false);

  const chargerNotifications = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const response = await fetch("/api/admin/notifications", {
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
    chargerNotifications();
  }, [chargerNotifications]);

  const marquerCommeLue = async (
    notification: Notification
  ): Promise<boolean> => {
    if (notification.lue) return true;

    try {
      const response = await fetch(
        `/api/admin/notifications/${notification.id}`,
        { method: "PATCH" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Impossible de marquer comme lue.");
      }

      const maintenant = new Date().toISOString();

      setNotifications((liste) =>
        liste.map((n) =>
          n.id === notification.id
            ? { ...n, lue: true, lueLe: maintenant }
            : n
        )
      );

      setNonLues((nombre) => Math.max(0, nombre - 1));

      setNotificationSelectionnee((selection) =>
        selection?.id === notification.id
          ? { ...selection, lue: true, lueLe: maintenant }
          : selection
      );

      return true;
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
      return false;
    }
  };

  const marquerToutesCommeLues = async () => {
    if (nonLues === 0) return;

    setActionEnCours(true);
    setErreur("");
    setSucces("");

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Impossible de mettre à jour les notifications."
        );
      }

      const maintenant = new Date().toISOString();

      setNotifications((liste) =>
        liste.map((n) =>
          n.lue ? n : { ...n, lue: true, lueLe: maintenant }
        )
      );

      setNotificationSelectionnee((selection) =>
        selection ? { ...selection, lue: true, lueLe: maintenant } : null
      );

      setNonLues(0);
      setConfirmationToutes(false);
      setSucces(
        data.message || "Toutes les notifications sont marquées comme lues."
      );
    } catch (error) {
      setErreur(
        error instanceof Error ? error.message : "Une erreur est survenue."
      );
    } finally {
      setActionEnCours(false);
    }
  };

  const ouvrirNotification = async (notification: Notification) => {
    setErreur("");

    if (!notification.lue) {
      const succesLecture = await marquerCommeLue(notification);
      if (!succesLecture) return;
    }

    setNotificationSelectionnee({
      ...notification,
      lue: true,
      lueLe: notification.lueLe || new Date().toISOString(),
    });
  };

  const ouvrirLien = (lien: string | null) => {
    if (!lien || !lien.startsWith("/") || lien.startsWith("//")) {
      setErreur("Le lien de cette notification n'est pas valide.");
      return;
    }

    window.location.href = lien;
  };

  const notificationsFiltrees = notifications.filter((notification) => {
    const texte = recherche.toLowerCase();

    const correspondRecherche =
      notification.titre.toLowerCase().includes(texte) ||
      notification.message.toLowerCase().includes(texte);

    const correspondFiltre =
      filtre === "TOUTES" ||
      (filtre === "NON_LUES" && !notification.lue) ||
      (filtre === "LUES" && notification.lue);

    return correspondRecherche && correspondFiltre;
  });

  const formatDate = (date: string) => {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date));
  };

  return (
    <main className="min-h-screen bg-[#F1F2F4] px-3 py-4 text-[#404040] sm:px-5">
      <div className="mx-auto max-w-6xl space-y-4">

        {/* EN-TÊTE */}
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-[#888888]">
              <Bell size={13} />
              Administration
              <span>/</span>
              Notifications
            </div>

            <h1 className="text-lg font-bold tracking-tight text-[#404040]">
              Notifications
            </h1>

            <p className="mt-0.5 text-[11px] text-[#888888]">
              Consultez et gérez vos notifications.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <BoutonAnime
              variant="gris"
              onClick={chargerNotifications}
              disabled={chargement}
            >
              <RefreshCw
                size={14}
                className={chargement ? "animate-spin" : ""}
              />
              Actualiser
            </BoutonAnime>

            <BoutonAnime
              onClick={() => setConfirmationToutes(true)}
              disabled={actionEnCours || nonLues === 0}
            >
              <CheckCheck size={14} />
              Tout marquer comme lu
            </BoutonAnime>
          </div>
        </header>

        {/* MESSAGES */}
        {erreur && (
          <div className="flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-3 py-2 text-xs text-[#555555]">
            <AlertCircle size={14} className="shrink-0 text-[#777777]" />
            {erreur}
            <button onClick={() => setErreur("")} className="ml-auto">
              <X size={14} />
            </button>
          </div>
        )}

        {succes && (
          <div className="flex items-center gap-2 rounded-lg border border-[#E5D69E] bg-[#FFF9E8] px-3 py-2 text-xs text-[#705A19]">
            <CheckCircle2 size={14} />
            {succes}
            <button onClick={() => setSucces("")} className="ml-auto">
              <X size={14} />
            </button>
          </div>
        )}

        {/* STATISTIQUES */}
        <section className="grid grid-cols-3 gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2.5 sm:px-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FFF1BF] text-[#806719]">
              <Bell size={16} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-[#888888]">Total</p>
              <p className="text-lg font-bold leading-tight tabular-nums">{total}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2.5 sm:px-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F2C94C] text-[#555555]">
              <Inbox size={16} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-[#888888]">Non lues</p>
              <p className="text-lg font-bold leading-tight tabular-nums">{nonLues}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-2.5 sm:px-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F1F2F4] text-[#777777]">
              <CheckCheck size={16} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[10px] text-[#888888]">Lues</p>
              <p className="text-lg font-bold leading-tight tabular-nums">
                {Math.max(0, total - nonLues)}
              </p>
            </div>
          </div>
        </section>

        {/* RECHERCHE ET FILTRES */}
        <section className="rounded-lg border border-[#D1D5DB] bg-white p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#AAAAAA]"
                size={14}
              />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher une notification..."
                className="h-8 w-full rounded-md border border-[#D1D5DB] bg-white pl-8 pr-3 text-xs outline-none transition placeholder:text-[#AAAAAA] focus:border-[#D6AA26]"
              />
            </div>

            <div className="flex gap-1.5">
              {(
                [
                  ["TOUTES", "Toutes"],
                  ["NON_LUES", "Non lues"],
                  ["LUES", "Lues"],
                ] as [Filtre, string][]
              ).map(([valeur, label]) => (
                <button
                  key={valeur}
                  onClick={() => setFiltre(valeur)}
                  className={`rounded-md px-3 py-2 text-[10px] font-semibold transition ${
                    filtre === valeur
                      ? "bg-[#F2C94C] text-[#404040]"
                      : "border border-[#D1D5DB] bg-white text-[#666666] hover:bg-[#F1F2F4]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* LISTE */}
        <section className="overflow-hidden rounded-lg border border-[#D1D5DB] bg-white">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3 py-2.5">
            <div>
              <h2 className="text-xs font-bold text-[#404040]">
                Liste des notifications
              </h2>
              <p className="mt-0.5 text-[10px] text-[#999999]">
                {notificationsFiltrees.length} résultat(s)
              </p>
            </div>
            <Bell size={16} className="text-[#B18A16]" />
          </div>

          {chargement ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#888888]">
              <RefreshCw size={15} className="animate-spin" />
              Chargement...
            </div>
          ) : notificationsFiltrees.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFF1BF] text-[#806719]">
                <Inbox size={17} />
              </div>
              <p className="text-xs font-semibold text-[#404040]">
                Aucune notification
              </p>
              <p className="mt-1 text-[10px] text-[#999999]">
                Aucune notification ne correspond à votre recherche.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEEEEE]">
              {notificationsFiltrees.map((notification) => (
                <article
                  key={notification.id}
                  className={`flex flex-col gap-2.5 px-3 py-3 transition sm:flex-row sm:items-center sm:justify-between ${
                    notification.lue
                      ? "bg-white hover:bg-[#F8F8F8]"
                      : "bg-[#FFF9E8] hover:bg-[#FFF1BF]"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                        notification.lue
                          ? "bg-[#F1F2F4] text-[#777777]"
                          : "bg-[#F2C94C] text-[#555555]"
                      }`}
                    >
                      <Bell size={15} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-xs font-bold text-[#404040]">
                          {notification.titre}
                        </h3>

                        {!notification.lue && (
                          <span className="rounded-full bg-[#F2C94C] px-1.5 py-0.5 text-[9px] font-bold text-[#555555]">
                            Nouveau
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 line-clamp-1 text-[11px] leading-relaxed text-[#777777]">
                        {notification.message}
                      </p>

                      <p className="mt-1 flex items-center gap-1 text-[10px] text-[#999999]">
                        <CalendarDays size={11} />
                        {formatDate(notification.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-1.5">
                    {!notification.lue && (
                      <button
                        onClick={() => marquerCommeLue(notification)}
                        disabled={actionEnCours}
                        className="rounded-md border border-[#D1D5DB] bg-white p-1.5 text-[#666666] transition hover:bg-[#F2C94C] disabled:opacity-50"
                        title="Marquer comme lue"
                      >
                        <Check size={14} />
                      </button>
                    )}

                    <BoutonAnime
                      onClick={() => ouvrirNotification(notification)}
                    >
                      Voir
                      <ChevronRight size={13} />
                    </BoutonAnime>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <p className="text-right text-[10px] text-[#999999]">
          AFAKA · Notifications
        </p>
      </div>

      {/* MODALE DETAIL */}
      {notificationSelectionnee && (
        <Modal
          titre="Détail de la notification"
          fermer={() => setNotificationSelectionnee(null)}
        >
          <div className="space-y-3">
            <div>
              <h3 className="text-base font-bold text-[#404040]">
                {notificationSelectionnee.titre}
              </h3>

              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                    notificationSelectionnee.lue
                      ? "bg-[#F1F2F4] text-[#666666]"
                      : "bg-[#F2C94C] text-[#555555]"
                  }`}
                >
                  {notificationSelectionnee.lue ? "Lue" : "Non lue"}
                </span>

                <span className="text-[10px] text-[#999999]">
                  {formatDate(notificationSelectionnee.createdAt)}
                </span>
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto rounded-lg border border-[#D1D5DB] bg-[#F8F8F8] p-3">
              <p className="whitespace-pre-wrap text-xs leading-6 text-[#666666]">
                {notificationSelectionnee.message}
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-3">
              <BoutonAnime
                variant="gris"
                onClick={() => setNotificationSelectionnee(null)}
              >
                Fermer
              </BoutonAnime>

              {notificationSelectionnee.lien && (
                <BoutonAnime
                  onClick={() => ouvrirLien(notificationSelectionnee.lien)}
                >
                  Ouvrir la page
                  <ExternalLink size={13} />
                </BoutonAnime>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* MODALE CONFIRMATION TOUT MARQUER COMME LU */}
      {confirmationToutes && (
        <Modal
          titre="Tout marquer comme lu"
          fermer={() => {
            if (!actionEnCours) setConfirmationToutes(false);
          }}
          largeur="max-w-sm"
        >
          <div className="space-y-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFF1BF] text-[#806719]">
              <CheckCheck size={18} />
            </div>

            <p className="text-xs leading-relaxed text-[#666666]">
              Voulez-vous vraiment marquer les{" "}
              <strong className="text-[#404040]">{nonLues}</strong>{" "}
              notifications non lues comme lues ?
            </p>

            <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-3">
              <BoutonAnime
                variant="gris"
                onClick={() => setConfirmationToutes(false)}
                disabled={actionEnCours}
              >
                Annuler
              </BoutonAnime>

              <BoutonAnime
                onClick={marquerToutesCommeLues}
                disabled={actionEnCours}
              >
                {actionEnCours ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <CheckCheck size={13} />
                )}
                Confirmer
              </BoutonAnime>
            </div>
          </div>
        </Modal>
      )}

      <style jsx global>{`
        @keyframes apparition {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.99);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </main>
  );
}
