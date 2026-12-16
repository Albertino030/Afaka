"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Menu,
  Check,
  CheckCheck,
  ExternalLink,
  Power,
  PowerOff,
  GraduationCap,
  AlertTriangle,
  CheckCircle2,
  X,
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

type NotificationAdmin = {
  id: string;
  titre: string;
  message: string;
  lue: boolean;
  lien: string | null;
  createdAt: string;
};

type NavbarProps = {
  titre: string;
  onOuvrirMenu: () => void;
};

type ConfirmationAnnee = {
  annee: AnneeScolaire;
  action: "activer" | "desactiver";
};

type MessageInfo = {
  type: "succes" | "erreur";
  texte: string;
};

/* -------------------------------------------------------------------------- */
/*  Composant                                                                 */
/* -------------------------------------------------------------------------- */

export default function Navbar({ titre, onOuvrirMenu }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const [annees, setAnnees] = useState<AnneeScolaire[]>([]);
  const [anneeSelectionnee, setAnneeSelectionnee] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [actionAnneeEnCours, setActionAnneeEnCours] = useState("");

  const [notifications, setNotifications] = useState<NotificationAdmin[]>([]);
  const [nonLues, setNonLues] = useState(0);
  const [notificationsOuvert, setNotificationsOuvert] = useState(false);
  const [chargementNotifications, setChargementNotifications] =
    useState(false);
  const [erreurNotifications, setErreurNotifications] = useState("");
  const [notificationEnCours, setNotificationEnCours] = useState("");
  const [toutesEnCours, setToutesEnCours] = useState(false);

  const [confirmationAnnee, setConfirmationAnnee] =
    useState<ConfirmationAnnee | null>(null);
  const [messageInfo, setMessageInfo] = useState<MessageInfo | null>(null);

  /* ---------------------------------------------------------------------- */
  /*  Chargement des années                                                 */
  /* ---------------------------------------------------------------------- */

  const chargerAnnees = useCallback(async () => {
    try {
      setChargement(true);
      setErreur("");

      const reponse = await fetch("/api/admin/parametre", {
        method: "GET",
        cache: "no-store",
      });

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message ?? "Impossible de charger les années scolaires."
        );
      }

      const liste: AnneeScolaire[] = Array.isArray(donnees.annees)
        ? donnees.annees
        : [];

      setAnnees(liste);

      const parametres = new URLSearchParams(window.location.search);
      const idDansUrl = parametres.get("anneeScolaireId");

      const anneeValide = liste.find(
        (annee) => annee.id === idDansUrl && !annee.cloturee
      );
      const anneeActive = liste.find(
        (annee) => annee.active && !annee.cloturee
      );
      const premiereAnneeDisponible = liste.find((annee) => !annee.cloturee);

      setAnneeSelectionnee(
        anneeValide?.id ??
          anneeActive?.id ??
          premiereAnneeDisponible?.id ??
          ""
      );
    } catch (cause) {
      setErreur(
        cause instanceof Error ? cause.message : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void chargerAnnees();
  }, [chargerAnnees]);

  /* ---------------------------------------------------------------------- */
  /*  Fermer avec Échap                                                     */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (actionAnneeEnCours) return;
      if (confirmationAnnee) setConfirmationAnnee(null);
      else if (messageInfo) setMessageInfo(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmationAnnee, messageInfo, actionAnneeEnCours]);

  /* ---------------------------------------------------------------------- */
  /*  Activer / désactiver une année (ouvre la modale de confirmation)       */
  /* ---------------------------------------------------------------------- */

  function demanderChangementEtatAnnee(
    annee: AnneeScolaire,
    action: "activer" | "desactiver"
  ) {
    if (actionAnneeEnCours) return;
    setConfirmationAnnee({ annee, action });
  }

  async function confirmerChangementEtatAnnee() {
    if (!confirmationAnnee || actionAnneeEnCours) return;
    const { annee, action } = confirmationAnnee;

    try {
      setActionAnneeEnCours(annee.id);
      setErreur("");

      const reponse = await fetch(
        `/api/admin/parametre/${encodeURIComponent(annee.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        }
      );

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message ?? "Impossible de modifier l'état de cette année."
        );
      }

      await chargerAnnees();

      if (action === "activer") {
        setAnneeSelectionnee(annee.id);

        const parametres = new URLSearchParams(window.location.search);
        parametres.set("anneeScolaireId", annee.id);
        const query = parametres.toString();
        router.replace(query ? `${pathname}?${query}` : pathname);
      }

      setConfirmationAnnee(null);
      setMessageInfo({
        type: "succes",
        texte: donnees.message ?? "Opération effectuée avec succès.",
      });
    } catch (cause) {
      setConfirmationAnnee(null);
      setMessageInfo({
        type: "erreur",
        texte:
          cause instanceof Error
            ? cause.message
            : "Une erreur est survenue.",
      });
    } finally {
      setActionAnneeEnCours("");
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Sélection d'une année                                                 */
  /* ---------------------------------------------------------------------- */

  function selectionnerAnnee(id: string) {
    setAnneeSelectionnee(id);
    setOuvert(false);

    const parametres = new URLSearchParams(window.location.search);
    if (id) parametres.set("anneeScolaireId", id);
    else parametres.delete("anneeScolaireId");

    const query = parametres.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  /* ---------------------------------------------------------------------- */
  /*  Notifications                                                         */
  /* ---------------------------------------------------------------------- */

  const chargerNotifications = useCallback(async () => {
    try {
      setChargementNotifications(true);
      setErreurNotifications("");

      const reponse = await fetch("/api/admin/notifications", {
        method: "GET",
        cache: "no-store",
      });

      const donnees = await reponse.json();

      if (!reponse.ok) {
        throw new Error(
          donnees.message ?? "Impossible de charger les notifications."
        );
      }

      setNotifications(
        Array.isArray(donnees.notifications) ? donnees.notifications : []
      );
      setNonLues(typeof donnees.nonLues === "number" ? donnees.nonLues : 0);
    } catch (cause) {
      setErreurNotifications(
        cause instanceof Error ? cause.message : "Une erreur est survenue."
      );
    } finally {
      setChargementNotifications(false);
    }
  }, []);

  useEffect(() => {
    void chargerNotifications();
  }, [chargerNotifications]);

  function basculerNotifications() {
    const nouvelEtat = !notificationsOuvert;
    setNotificationsOuvert(nouvelEtat);
    setOuvert(false);
    if (nouvelEtat) void chargerNotifications();
  }

  async function marquerCommeLue(notification: NotificationAdmin) {
    if (notificationEnCours) return;
    setNotificationEnCours(notification.id);
    setErreurNotifications("");

    try {
      if (!notification.lue) {
        const reponse = await fetch(
          `/api/admin/notifications/${encodeURIComponent(notification.id)}`,
          { method: "PATCH" }
        );
        const donnees = await reponse.json();
        if (!reponse.ok) {
          throw new Error(
            donnees.message ??
              "Impossible de marquer cette notification comme lue."
          );
        }
        setNotifications((anciennes) =>
          anciennes.map((item) =>
            item.id === notification.id ? { ...item, lue: true } : item
          )
        );
        setNonLues((nombre) => Math.max(0, nombre - 1));
      }

      setNotificationsOuvert(false);

      if (
        notification.lien &&
        notification.lien.startsWith("/") &&
        !notification.lien.startsWith("//")
      ) {
        router.push(notification.lien);
      }
    } catch (cause) {
      setErreurNotifications(
        cause instanceof Error ? cause.message : "Une erreur est survenue."
      );
    } finally {
      setNotificationEnCours("");
    }
  }

  async function marquerToutesCommeLues() {
    if (toutesEnCours || nonLues === 0) return;
    setToutesEnCours(true);
    setErreurNotifications("");

    try {
      const reponse = await fetch("/api/admin/notifications", {
        method: "PATCH",
      });
      const donnees = await reponse.json();
      if (!reponse.ok) {
        throw new Error(
          donnees.message ??
            "Impossible de marquer toutes les notifications comme lues."
        );
      }

      setNotifications((anciennes) =>
        anciennes.map((item) => ({ ...item, lue: true }))
      );
      setNonLues(0);
    } catch (cause) {
      setErreurNotifications(
        cause instanceof Error ? cause.message : "Une erreur est survenue."
      );
    } finally {
      setToutesEnCours(false);
    }
  }

  function formaterDate(date: string) {
    const dateNotification = new Date(date);
    if (Number.isNaN(dateNotification.getTime())) return "";
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dateNotification);
  }

  const anneeCourante = annees.find((annee) => annee.id === anneeSelectionnee);

  /* ---------------------------------------------------------------------- */
  /*  Rendu                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[#D1D5DB] bg-white/95 px-3 backdrop-blur-md sm:px-5">
        {/* Titre et menu mobile */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Ouvrir le menu"
            onClick={onOuvrirMenu}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#777777] transition hover:bg-[#FFF1BF] hover:text-[#404040] md:hidden"
          >
            <Menu size={20} />
          </button>

          <h2 className="truncate text-base font-bold text-[#404040] sm:text-lg">
            {titre}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Sélecteur d'années */}
          <div className="relative">
            <button
              type="button"
              aria-label="Gestion des années scolaires"
              aria-expanded={ouvert}
              onClick={() => {
                setOuvert((v) => !v);
                setNotificationsOuvert(false);
              }}
              title="Gestion des années scolaires"
              className={`group flex h-9 max-w-[190px] items-center gap-2 rounded-lg border px-2.5 transition-all duration-200 sm:max-w-[230px] ${
                ouvert
                  ? "border-[#F2C94C] bg-[#FFF1BF]"
                  : "border-[#E5E7EB] bg-white hover:border-[#F2C94C] hover:bg-[#FFF9E6]"
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFF1BF] text-[#806500]">
                <CalendarDays size={14} />
              </span>

              <span className="min-w-0 text-left">
                <span className="block text-[9px] font-semibold uppercase tracking-wider text-[#777777]">
                  Année scolaire
                </span>
                <span className="block truncate text-[11px] font-bold text-[#404040] sm:text-xs">
                  {chargement
                    ? "Chargement..."
                    : anneeCourante?.libelle ?? "Non sélectionnée"}
                </span>
              </span>

              <ChevronDown
                size={14}
                className={`shrink-0 text-[#777777] transition-transform duration-200 ${
                  ouvert ? "rotate-180" : ""
                }`}
              />
            </button>

            {ouvert && (
              <>
                <button
                  type="button"
                  aria-label="Fermer la liste des années"
                  className="fixed inset-0 z-40 cursor-default"
                  onClick={() => setOuvert(false)}
                />
                <div className="anim-pop absolute right-0 top-11 z-50 w-[min(320px,calc(100vw-20px))] overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1BF] text-[#806500]">
                        <GraduationCap size={16} />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#404040]">
                          Années scolaires
                        </p>
                        <p className="text-[10px] text-[#777777]">
                          Sélection et activation
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/admin/parametres"
                      onClick={() => setOuvert(false)}
                      className="rounded-md px-2 py-1 text-[11px] font-semibold text-[#806500] transition hover:bg-[#FFF1BF]"
                    >
                      Gérer
                    </Link>
                  </div>

                  <div className="max-h-[350px] overflow-y-auto p-2">
                    {chargement ? (
                      <p className="px-3 py-6 text-center text-xs text-[#777777]">
                        Chargement des années...
                      </p>
                    ) : erreur ? (
                      <div className="px-3 py-4">
                        <p className="text-xs text-[#777777]">{erreur}</p>
                        <button
                          type="button"
                          onClick={() => void chargerAnnees()}
                          className="mt-2 rounded-md bg-[#FFF1BF] px-2.5 py-1.5 text-[11px] font-semibold text-[#806500] transition hover:bg-[#F2C94C]"
                        >
                          Réessayer
                        </button>
                      </div>
                    ) : annees.length === 0 ? (
                      <p className="px-3 py-6 text-center text-xs text-[#777777]">
                        Aucune année scolaire disponible.
                      </p>
                    ) : (
                      annees.map((annee) => {
                        const selectionnee = annee.id === anneeSelectionnee;
                        const enCours = actionAnneeEnCours === annee.id;

                        return (
                          <div
                            key={annee.id}
                            className={`mb-1.5 rounded-lg border p-2.5 transition ${
                              selectionnee
                                ? "border-[#F2C94C] bg-[#FFF9E6]"
                                : "border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={annee.cloturee}
                                onClick={() => selectionnerAnnee(annee.id)}
                                className="min-w-0 text-left disabled:cursor-not-allowed"
                              >
                                <span className="block truncate text-xs font-bold text-[#404040]">
                                  {annee.libelle}
                                </span>
                                {selectionnee && (
                                  <span className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-[#806500]">
                                    <Check size={11} />
                                    Sélectionnée
                                  </span>
                                )}
                              </button>

                              {annee.active ? (
                                <span className="shrink-0 rounded-md border border-[#F2C94C] bg-[#FFF1BF] px-2 py-1 text-[9px] font-bold text-[#806500]">
                                  ACTIVE
                                </span>
                              ) : annee.cloturee ? (
                                <span className="shrink-0 rounded-md bg-[#E5E7EB] px-2 py-1 text-[9px] font-bold text-[#777777]">
                                  CLÔTURÉE
                                </span>
                              ) : (
                                <span className="shrink-0 rounded-md bg-[#F1F2F4] px-2 py-1 text-[9px] font-bold text-[#777777]">
                                  INACTIVE
                                </span>
                              )}
                            </div>

                            <div className="mt-2 flex items-center gap-2">
                              <button
                                type="button"
                                disabled={
                                  enCours || annee.cloturee || annee.active
                                }
                                onClick={() =>
                                  demanderChangementEtatAnnee(
                                    annee,
                                    "activer"
                                  )
                                }
                                className="flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-[#FFF1BF] px-2 text-[10px] font-bold text-[#806500] transition hover:bg-[#F2C94C] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Power size={12} />
                                {enCours ? "Traitement..." : "Activer"}
                              </button>

                              <button
                                type="button"
                                disabled={enCours || !annee.active}
                                onClick={() =>
                                  demanderChangementEtatAnnee(
                                    annee,
                                    "desactiver"
                                  )
                                }
                                className="flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-[#D1D5DB] bg-white px-2 text-[10px] font-semibold text-[#777777] transition hover:bg-[#F1F2F4] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <PowerOff size={12} />
                                Désactiver
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2">
                    <p className="text-[10px] leading-4 text-[#777777]">
                      L'activation d'une année désactive automatiquement les
                      autres années actives.
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={basculerNotifications}
              aria-label="Afficher les notifications"
              aria-expanded={notificationsOuvert}
              title="Notifications"
              className={`relative flex h-9 w-9 items-center justify-center rounded-lg transition ${
                notificationsOuvert
                  ? "bg-[#FFF1BF] text-[#806500]"
                  : "text-[#777777] hover:bg-[#FFF1BF] hover:text-[#404040]"
              }`}
            >
              <Bell size={18} />
              {nonLues > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-white bg-[#F2C94C] px-1 text-[9px] font-bold text-[#404040]">
                  {nonLues > 99 ? "99+" : nonLues}
                </span>
              )}
            </button>

            {notificationsOuvert && (
              <>
                <button
                  type="button"
                  aria-label="Fermer les notifications"
                  onClick={() => setNotificationsOuvert(false)}
                  className="fixed inset-0 z-40 cursor-default"
                />
                <div className="anim-pop absolute right-0 top-11 z-50 w-[min(350px,calc(100vw-20px))] overflow-hidden rounded-xl border border-[#D1D5DB] bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2.5">
                    <div>
                      <h3 className="text-xs font-bold text-[#404040]">
                        Notifications
                      </h3>
                      <p className="mt-0.5 text-[10px] text-[#777777]">
                        {nonLues} notification(s) non lue(s)
                      </p>
                    </div>
                    {nonLues > 0 && (
                      <button
                        type="button"
                        onClick={marquerToutesCommeLues}
                        disabled={toutesEnCours}
                        className="flex items-center gap-1 rounded-md px-2 py-1.5 text-[10px] font-bold text-[#806500] transition hover:bg-[#FFF1BF] disabled:opacity-50"
                      >
                        <CheckCheck size={13} />
                        {toutesEnCours ? "Traitement..." : "Tout lire"}
                      </button>
                    )}
                  </div>

                  <div className="max-h-[350px] overflow-y-auto">
                    {chargementNotifications ? (
                      <div className="px-4 py-8 text-center">
                        <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-[#F2C94C] border-t-transparent" />
                        <p className="mt-2 text-xs text-[#777777]">
                          Chargement des notifications...
                        </p>
                      </div>
                    ) : erreurNotifications ? (
                      <div className="px-4 py-5 text-center">
                        <p className="text-xs text-[#777777]">
                          {erreurNotifications}
                        </p>
                        <button
                          type="button"
                          onClick={() => void chargerNotifications()}
                          className="mt-2 rounded-md bg-[#FFF1BF] px-3 py-1.5 text-[10px] font-bold text-[#806500]"
                        >
                          Réessayer
                        </button>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <Bell size={25} className="mx-auto text-[#D1D5DB]" />
                        <p className="mt-2 text-xs font-semibold text-[#404040]">
                          Aucune notification
                        </p>
                        <p className="mt-1 text-[10px] text-[#777777]">
                          Tu n'as reçu aucune notification pour le moment.
                        </p>
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          disabled={notificationEnCours === notification.id}
                          onClick={() => void marquerCommeLue(notification)}
                          className={`flex w-full gap-2.5 border-b border-[#E5E7EB] px-3 py-2.5 text-left transition hover:bg-[#FFF9E6] disabled:opacity-60 ${
                            !notification.lue ? "bg-[#FFF9E6]" : "bg-white"
                          }`}
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFF1BF] text-[#806500]">
                            <Bell size={15} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={`text-xs ${
                                  notification.lue
                                    ? "font-medium text-[#777777]"
                                    : "font-bold text-[#404040]"
                                }`}
                              >
                                {notification.titre}
                              </p>
                              {!notification.lue && (
                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#F2C94C]" />
                              )}
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#777777]">
                              {notification.message}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between">
                              <span className="text-[10px] text-[#9CA3AF]">
                                {formaterDate(notification.createdAt)}
                              </span>
                              {notification.lien && (
                                <span className="flex items-center gap-1 text-[10px] font-bold text-[#806500]">
                                  Voir <ExternalLink size={10} />
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] p-2">
                    <Link
                      href="/admin/notifications"
                      onClick={() => setNotificationsOuvert(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-md bg-[#FFF1BF] px-3 py-2 text-[11px] font-bold text-[#806500] transition hover:bg-[#F2C94C]"
                    >
                      Voir toutes les notifications
                      <ExternalLink size={13} />
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ---------------------- MODALE DE CONFIRMATION ---------------------- */}
      {confirmationAnnee && (
        <div
          className="anim-fondu fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (
              e.target === e.currentTarget &&
              !actionAnneeEnCours
            ) {
              setConfirmationAnnee(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-confirmation-annee"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE55C] text-gray-900">
                <AlertTriangle size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="titre-confirmation-annee"
                  className="text-base font-bold text-gray-900"
                >
                  {confirmationAnnee.action === "activer"
                    ? "Activer cette année ?"
                    : "Désactiver cette année ?"}
                </h2>
                <p className="mt-0.5 truncate text-xs text-gray-500">
                  {confirmationAnnee.annee.libelle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmationAnnee(null)}
                disabled={Boolean(actionAnneeEnCours)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-5 text-gray-600">
              {confirmationAnnee.action === "activer"
                ? "Les autres années actives seront automatiquement désactivées. Voulez-vous continuer ?"
                : "Cette année ne sera plus considérée comme l'année active. Voulez-vous continuer ?"}
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmationAnnee(null)}
                disabled={Boolean(actionAnneeEnCours)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 transition hover:bg-gray-50 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void confirmerChangementEtatAnnee()}
                disabled={Boolean(actionAnneeEnCours)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFE55C] px-3 py-1.5 text-xs font-bold text-gray-900 transition hover:bg-[#F2C800] disabled:opacity-50"
              >
                {actionAnneeEnCours ? (
                  <>
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-gray-900 border-t-transparent" />
                    Traitement...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    Confirmer
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ---------------------- MODALE MESSAGE INFO ---------------------- */}
      {messageInfo && (
        <div
          className="anim-fondu fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMessageInfo(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-message-info"
            className="anim-pop w-full max-w-sm rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center gap-3">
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
                <h2
                  id="titre-message-info"
                  className="text-base font-bold text-gray-900"
                >
                  {messageInfo.type === "succes"
                    ? "Opération réussie"
                    : "Une erreur est survenue"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMessageInfo(null)}
                aria-label="Fermer"
                className="text-gray-400 transition-colors hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-4 text-sm leading-5 text-gray-600">
              {messageInfo.texte}
            </p>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setMessageInfo(null)}
                className="rounded-lg bg-[#FFE55C] px-4 py-1.5 text-xs font-bold text-gray-900 transition hover:bg-[#F2C800]"
              >
                Fermer
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}