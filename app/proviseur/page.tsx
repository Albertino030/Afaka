"use client";

import { useCallback, useEffect, useState, Suspense, type ElementType, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Users,
  GraduationCap,
  School,
  BookOpen,
  ClipboardList,
  CalendarDays,
  UserCheck,
  Clock,
  Package,
  ShoppingCart,
  AlertTriangle,
  Megaphone,
  RefreshCw,
  ArrowRight,
  FileText,
  CheckCircle2,
  Wallet,
  Activity,
  Boxes,
  CalendarCheck,
  Loader2,
  History,
  TrendingUp,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

type AnneeScolaire = {
  id: string;
  libelle: string;
  active: boolean;
  cloturee: boolean;
  dateDebut: string;
  dateFin: string;
};

type DashboardData = {
  anneeScolaire: AnneeScolaire | null;
  anneesScolaires: AnneeScolaire[];
  statistiques: {
    scolarite: { eleves: number; classes: number; professeurs: number; enseignements: number };
    presences: { total: number; presents: number; absents: number; retards: number; tauxPresence: number };
    pedagogie: { examens: number; notes: number; cours: number; coursTermines: number };
    incidents: { ouverts: number; enCours: number; resolus: number };
    fournitures: {
      demandes: number;
      demandesEnAttente: number;
      distributions: number;
      remisesClasses: number;
      mouvementsStock: number;
      quantiteDistribuee: number;
      quantiteRemiseClasse: number;
    };
    budget: { totalDepenses: number };
  } | null;
  activiteRecente: {
    id: string;
    action: string;
    entite: string;
    details: string | null;
    createdAt: string;
    utilisateur: string;
    role: string | null;
  }[];
  annoncesRecentes: {
    id: string;
    titre: string;
    contenu: string;
    publieeLe: string | null;
    createdAt: string;
    auteur: { nom: string; prenom: string };
  }[];
};

/* -------------------------------------------------------------------------- */
/*  Palette : blanc · gris · jaune poussin                                    */
/* -------------------------------------------------------------------------- */

const COULEURS = {
  jaune: "#FFE55C",
  jauneFonce: "#F2C800",
  grisFonce: "#1F2937",
  gris: "#6B7280",
  grisClair: "#D1D5DB",
  grisPale: "#E5E7EB",
};

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

const formatNombre = (v: number) => new Intl.NumberFormat("fr-FR").format(v || 0);

const formatMontant = (v: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(v || 0) + " Ar";

const formatDate = (v: string) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
};

const formatDateHeure = (v: string) => {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const pourcentage = (v: number, total: number) =>
  total > 0 ? Math.min(100, Math.round((v / total) * 100)) : 0;

/* -------------------------------------------------------------------------- */
/*  Composants d'interface                                                    */
/* -------------------------------------------------------------------------- */

function Kpi({
  titre,
  valeur,
  description,
  icone: Icone,
  variante = "clair",
}: {
  titre: string;
  valeur: string;
  description: string;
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
    <div className={`carte-anim anim-apparition rounded-xl border p-4 ${styles.carte}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs font-medium ${styles.texte}`}>{titre}</p>
        <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styles.icone}`}>
          <Icone size={15} />
        </div>
      </div>
      <p className={`mt-2 text-xl font-extrabold ${styles.valeur}`}>{valeur}</p>
      <p className={`mt-0.5 truncate text-xs ${styles.texte}`}>{description}</p>
    </div>
  );
}

function Panneau({
  titre,
  icone: Icone,
  action,
  children,
}: {
  titre: string;
  icone?: ElementType;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="anim-apparition rounded-xl border border-gray-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          {Icone && (
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#FFE55C] text-gray-900">
              <Icone size={14} />
            </span>
          )}
          {titre}
        </h2>
        {action}
      </div>
      {children}
    </div>
  );
}

function BarreProgression({
  titre,
  valeur,
  total,
  couleur,
}: {
  titre: string;
  valeur: number;
  total: number;
  couleur: string;
}) {
  const pct = pourcentage(valeur, total);

  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="font-medium text-gray-700">{titre}</span>
        <span className="text-gray-500">
          {formatNombre(valeur)} ({pct}%)
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-gray-100">
        <div className={`h-full rounded-full ${couleur}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Anneau({ segments, centre }: { segments: { label: string; valeur: number; couleur: string }[]; centre: string }) {
  const total = segments.reduce((s, seg) => s + seg.valeur, 0);

  const arcs = segments.reduce<{ segment: typeof segments[0]; pct: number; decalage: number }[]>(
    (acc, segment) => {
      const pct = total > 0 ? (segment.valeur / total) * 100 : 0;
      const decalage = acc.reduce((s, a) => s + a.pct, 0);
      acc.push({ segment, pct, decalage });
      return acc;
    },
    []
  );

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" role="img" aria-label={centre}>
          <circle cx="21" cy="21" r="15.9155" fill="none" stroke={COULEURS.grisPale} strokeWidth="5" />
          {arcs.map(({ segment, pct, decalage }) =>
            pct > 0 ? (
              <circle
                key={segment.label}
                cx="21"
                cy="21"
                r="15.9155"
                fill="none"
                stroke={segment.couleur}
                strokeWidth="5"
                className="arc-anim"
                strokeDasharray={`${pct} ${100 - pct}`}
                strokeDashoffset={-decalage}
              >
                <title>{`${segment.label} : ${formatNombre(segment.valeur)}`}</title>
              </circle>
            ) : null
          )}
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold text-gray-900">
          {centre}
        </span>
      </div>
      <ul className="w-full space-y-1">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-gray-600">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: segment.couleur }} />
              {segment.label}
            </span>
            <span className="font-bold text-gray-900">{formatNombre(segment.valeur)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Contenu principal                                                         */
/* -------------------------------------------------------------------------- */

function DashboardProviseurContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const anneeDepuisUrl = searchParams.get("anneeScolaireId") || "";

  const [data, setData] = useState<DashboardData | null>(null);
  const [anneeId, setAnneeId] = useState("");
  const [chargement, setChargement] = useState(true);
  const [actualisation, setActualisation] = useState(false);
  const [erreur, setErreur] = useState("");

  const chargerDashboard = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setErreur("");
        const query = anneeDepuisUrl ? `?anneeScolaireId=${encodeURIComponent(anneeDepuisUrl)}` : "";
        const response = await fetch(`/api/proviseur/dashboard${query}`, {
          method: "GET",
          cache: "no-store",
          signal,
        });
        const resultat = await response.json();
        if (!response.ok) throw new Error(resultat.message || "Erreur lors du chargement.");
        setData(resultat);
        setAnneeId(resultat.anneeScolaire?.id ?? "");
        if (!anneeDepuisUrl && resultat.anneeScolaire?.id) {
          router.replace(`/proviseur?anneeScolaireId=${encodeURIComponent(resultat.anneeScolaire.id)}`);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setErreur(error instanceof Error ? error.message : "Impossible de charger le tableau de bord.");
      } finally {
        if (!signal?.aborted) {
          setChargement(false);
          setActualisation(false);
        }
      }
    },
    [anneeDepuisUrl, router]
  );

  useEffect(() => {
    const controleur = new AbortController();
    setChargement(true);
    chargerDashboard(controleur.signal);
    return () => controleur.abort();
  }, [chargerDashboard]);

  function changerAnnee(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (id) params.set("anneeScolaireId", id);
    else params.delete("anneeScolaireId");
    const query = params.toString();
    router.replace(query ? `/proviseur?${query}` : "/proviseur");
  }

  function actualiser() {
    setActualisation(true);
    chargerDashboard();
  }

  /* ----------------------------- États de page ----------------------------- */

  if (chargement && !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="animate-spin text-[#F2C800]" size={30} />
      </div>
    );
  }

  if (erreur && !data) {
    return (
      <div className="rounded-xl border border-gray-300 bg-white p-5">
        <div className="flex items-center gap-2 font-bold text-gray-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C]">
            <AlertTriangle size={18} />
          </span>
          Impossible de charger le tableau de bord
        </div>
        <p className="mt-2 text-sm text-gray-600">{erreur}</p>
        <button
          onClick={actualiser}
          className="mt-3 rounded-lg border border-gray-900 bg-white px-3 py-2 text-xs font-bold text-gray-900"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (!data?.anneeScolaire || !data.statistiques) {
    return (
      <div className="rounded-xl border border-gray-300 bg-white p-8 text-center">
        <CalendarDays className="mx-auto text-gray-900" size={32} />
        <h2 className="mt-3 text-base font-bold text-gray-900">Aucune année scolaire disponible</h2>
        <p className="mt-1 text-sm text-gray-500">Veuillez créer une année scolaire et l'activer pour commencer.</p>
        <button
          onClick={() => router.push("/proviseur/annee-scolaire")}
          className="mt-4 rounded-lg bg-[#FFE55C] px-4 py-2 text-xs font-bold text-gray-900"
        >
          Voir les années scolaires
        </button>
      </div>
    );
  }

  const s = data.statistiques;
  const annee = data.anneeScolaire;
  const taux = s.presences.tauxPresence;
  const elevesInactifs = Math.max(0, 0); // non dispo côté proviseur, gardé pour cohérence

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* ------------------------------ En-tête ------------------------------ */}
      <section className="flex flex-col justify-between gap-3 rounded-xl bg-[#FFE55C] px-4 py-3 text-gray-900 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-extrabold">Tableau de bord</h1>
          <p className="text-xs text-gray-700">
            Du {formatDate(annee.dateDebut)} au {formatDate(annee.dateFin)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Année scolaire affichée"
            value={anneeDepuisUrl || anneeId}
            onChange={(e) => changerAnnee(e.target.value)}
            className="min-w-40 rounded-lg border border-transparent bg-white px-3 py-2 text-sm font-semibold text-gray-900 outline-none focus:border-gray-900"
          >
            {data.anneesScolaires.map((item) => (
              <option key={item.id} value={item.id}>
                {item.libelle}
                {item.active ? " (active)" : ""}
                {item.cloturee ? " (clôturée)" : ""}
              </option>
            ))}
          </select>

          <button
            onClick={actualiser}
            disabled={actualisation}
            aria-label="Actualiser"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-transparent bg-white text-gray-900 transition hover:border-gray-900 disabled:opacity-50"
          >
            <RefreshCw size={16} className={actualisation ? "animate-spin" : ""} />
          </button>
        </div>
      </section>

      {erreur && (
        <div role="alert" className="rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-700">
          {erreur}
        </div>
      )}

      {/* ------------------------------ Statut année ------------------------------ */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
            <CalendarCheck size={16} />
          </span>
          <div>
            <p className="text-sm font-bold text-gray-900">Année {annee.libelle}</p>
            <p className="text-xs text-gray-500">
              {annee.active ? "En cours" : annee.cloturee ? "Clôturée" : "Archivée"}
            </p>
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            annee.active ? "bg-[#FFE55C] text-gray-900" : "bg-gray-200 text-gray-700"
          }`}
        >
          {annee.active ? "Année active" : annee.cloturee ? "Année clôturée" : "Année archivée"}
        </span>
      </div>

      {/* -------------------------------- KPI -------------------------------- */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          titre="Élèves inscrits"
          valeur={formatNombre(s.scolarite.eleves)}
          description="Élèves actifs cette année"
          icone={Users}
          variante="sombre"
        />
        <Kpi
          titre="Classes"
          valeur={formatNombre(s.scolarite.classes)}
          description="Classes de l'année"
          icone={School}
        />
        <Kpi
          titre="Professeurs"
          valeur={formatNombre(s.scolarite.professeurs)}
          description={`${formatNombre(s.scolarite.enseignements)} affectations`}
          icone={GraduationCap}
          variante="jaune"
        />
        <Kpi
          titre="Dépenses AFAKA"
          valeur={formatMontant(s.budget.totalDepenses)}
          description="Total de l'année"
          icone={Wallet}
        />
      </section>

      {/* ------------------------------ Présences ------------------------------ */}
      <section className="grid gap-3 md:grid-cols-2">
        <Panneau titre="Taux de présence" icone={UserCheck}>
          <div className="flex items-center gap-5">
            <div
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(${COULEURS.jaune} ${taux}%, ${COULEURS.grisPale} ${taux}% 100%)`,
              }}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white">
                <span className="text-base font-extrabold text-gray-900">{taux}%</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Présents</span>
                <strong className="text-gray-900">{formatNombre(s.presences.presents)}</strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Absents</span>
                <strong className="text-gray-700">{formatNombre(s.presences.absents)}</strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Retards</span>
                <strong className="text-gray-700">{formatNombre(s.presences.retards)}</strong>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-400">
            Total enregistrements : {formatNombre(s.presences.total)}
          </p>
        </Panneau>

        <Panneau titre="Répartition des présences" icone={Activity}>
          <div className="space-y-3">
            <BarreProgression titre="Présents" valeur={s.presences.presents} total={s.presences.total} couleur="bg-[#FFE55C]" />
            <BarreProgression titre="Absents" valeur={s.presences.absents} total={s.presences.total} couleur="bg-gray-900" />
            <BarreProgression titre="Retards" valeur={s.presences.retards} total={s.presences.total} couleur="bg-gray-400" />
          </div>
        </Panneau>
      </section>

      {/* ------------------------------ Pédagogie ------------------------------ */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi titre="Examens" valeur={formatNombre(s.pedagogie.examens)} description="Examens créés" icone={ClipboardList} />
        <Kpi titre="Notes saisies" valeur={formatNombre(s.pedagogie.notes)} description="Notes enregistrées" icone={FileText} />
        <Kpi titre="Cours enregistrés" valeur={formatNombre(s.pedagogie.cours)} description="Présences aux cours" icone={CalendarDays} />
        <Kpi titre="Cours terminés" valeur={formatNombre(s.pedagogie.coursTermines)} description="Marqués terminés" icone={CheckCircle2} />
      </section>

      {/* -------------------------- Fournitures et budget -------------------------- */}
      <section className="grid gap-3 md:grid-cols-2">
        <Panneau titre="Demandes de fournitures" icone={ShoppingCart}>
          <Anneau
            segments={[
              { label: "En attente", valeur: s.fournitures.demandesEnAttente, couleur: COULEURS.jaune },
              { label: "Traitées", valeur: s.fournitures.demandes - s.fournitures.demandesEnAttente, couleur: COULEURS.grisFonce },
            ]}
            centre={formatNombre(s.fournitures.demandes)}
          />
        </Panneau>

        <Panneau titre="Distributions" icone={Boxes}>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg bg-gray-50 p-2 text-center">
              <p className="text-[10px] text-gray-500">Individuelles</p>
              <p className="mt-0.5 text-base font-extrabold text-gray-900">{formatNombre(s.fournitures.distributions)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-2 text-center">
              <p className="text-[10px] text-gray-500">Classes</p>
              <p className="mt-0.5 text-base font-extrabold text-gray-900">{formatNombre(s.fournitures.remisesClasses)}</p>
            </div>
            <div className="rounded-lg bg-[#FFE55C] p-2 text-center">
              <p className="text-[10px] text-gray-700">Mouvements</p>
              <p className="mt-0.5 text-base font-extrabold text-gray-900">{formatNombre(s.fournitures.mouvementsStock)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500">
            {formatNombre(s.fournitures.quantiteDistribuee)} unités distribuées · {formatNombre(s.fournitures.quantiteRemiseClasse)} remises aux classes
          </p>
          <button
            onClick={() => router.push("/proviseur/fourniture")}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 hover:text-[#F2C800]"
          >
            Ouvrir les fournitures <ArrowRight size={14} />
          </button>
        </Panneau>
      </section>

      {/* ------------------------------ Incidents ------------------------------ */}
      <section className="grid grid-cols-3 gap-3">
        <Kpi titre="Incidents ouverts" valeur={formatNombre(s.incidents.ouverts)} description="À prendre en charge" icone={AlertTriangle} variante="jaune" />
        <Kpi titre="En cours" valeur={formatNombre(s.incidents.enCours)} description="En traitement" icone={Activity} />
        <Kpi titre="Résolus" valeur={formatNombre(s.incidents.resolus)} description="Clôturés" icone={CheckCircle2} />
      </section>

      {/* ------------------------ Activités et annonces ------------------------ */}
      <section className="grid gap-3 md:grid-cols-2">
        <Panneau titre="Activités récentes" icone={History}>
          {data.activiteRecente.length === 0 ? (
            <p className="py-3 text-center text-sm text-gray-500">Aucune activité.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.activiteRecente.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">
                      {item.action} — {item.entite}
                    </p>
                    <p className="truncate text-xs text-gray-500">{item.utilisateur}</p>
                  </div>
                  <span className="shrink-0 text-xs text-gray-500">{formatDateHeure(item.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panneau>

        <Panneau titre="Dernières annonces" icone={Megaphone}>
          {data.annoncesRecentes.length === 0 ? (
            <p className="py-3 text-center text-sm text-gray-500">Aucune annonce.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {data.annoncesRecentes.slice(0, 5).map((annonce) => (
                <li key={annonce.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-900">{annonce.titre}</p>
                    <p className="text-xs text-gray-500">
                      {annonce.auteur.prenom} {annonce.auteur.nom} · {formatDate(annonce.publieeLe ?? annonce.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panneau>
      </section>

      {/* ------------------------------ Rappel AFAKA ------------------------------ */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE55C] text-gray-900">
            <TrendingUp size={16} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Engagement AFAKA</h3>
            <p className="mt-1 text-xs leading-5 text-gray-600">
              La scolarité est gratuite pour les élèves. Le suivi financier concerne les achats de fournitures,
              les équipements et les autres dépenses prises en charge par AFAKA.
            </p>
          </div>
        </div>
      </div>

      <p className="pb-2 text-center text-xs text-gray-400">AFAKA · Tableau de bord du Proviseur</p>

      <style jsx global>{`
        .anim-apparition {
          animation: apparition 0.35s ease-out both;
        }
        .carte-anim {
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .carte-anim:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(31, 41, 55, 0.1);
        }
        .arc-anim {
          animation: arc 0.9s ease-out both;
        }
        @keyframes arc {
          from { stroke-dasharray: 0 100; }
        }
        @keyframes apparition {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .anim-apparition, .arc-anim { animation: none; }
          .carte-anim { transition: none; }
        }
      `}</style>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function DashboardProviseurPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="animate-spin text-[#F2C800]" size={30} />
        </div>
      }
    >
      <DashboardProviseurContent />
    </Suspense>
  );
}