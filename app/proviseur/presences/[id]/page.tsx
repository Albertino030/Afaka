
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MapPin,
  Clock,
  CalendarDays,
  User,
  Mail,
  Phone,
  GraduationCap,
  Map,
  RefreshCw,
  AlertCircle,
  Navigation,
  CheckCircle2,
  LogIn,
  LogOut,
} from "lucide-react";

type Presence = {
  id: number | string;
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
  user: {
    id: number | string;
    nom: string;
    prenom: string;
    email: string | null;
    telephone: string | null;
    professeur?: {
      specialite: string | null;
    } | null;
  };
};

type ReponseAPI = {
  success?: boolean;
  message?: string;
  anneeScolaire?: {
    id: number;
    libelle?: string;
    nom?: string;
  } | null;
  presence?: Presence;
};

function formaterDate(date: string) {
  return new Date(date).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formaterHeure(heure: string | null) {
  if (!heure) return "Non enregistrée";

  if (heure.includes("T")) {
    return new Date(heure).toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return heure.slice(0, 5);
}

function CarteLocalisation({
  titre,
  latitude,
  longitude,
  precision,
  type,
}: {
  titre: string;
  latitude: number | null;
  longitude: number | null;
  precision: number | null;
  type: "arrivee" | "depart";
}) {
  const valide =
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180;

  if (!valide) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-6">
        <div className="mb-3 flex items-center gap-2 text-gray-500">
          <MapPin size={20} />
          <h3 className="font-semibold text-gray-800">{titre}</h3>
        </div>
        <p className="text-sm text-gray-500">
          Aucune localisation n’a été enregistrée pour cette étape.
        </p>
      </div>
    );
  }

  const marge = 0.0015;
  const bbox = [
    longitude! - marge,
    latitude! - marge,
    longitude! + marge,
    latitude! + marge,
  ].join(",");

  const carteUrl =
    `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}` +
    `&layer=mapnik&marker=${latitude}%2C${longitude}`;

  const lienUrl =
    `https://www.openstreetmap.org/?mlat=${latitude}` +
    `&mlon=${longitude}#map=19/${latitude}/${longitude}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl p-2 ${
              type === "arrivee"
                ? "bg-blue-50 text-blue-600"
                : "bg-green-50 text-green-600"
            }`}
          >
            <MapPin size={20} />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{titre}</h3>
            <p className="text-xs text-gray-500">
              Position enregistrée
            </p>
          </div>
        </div>

        <a
          href={lienUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-3 py-2 text-xs font-medium text-white transition hover:bg-gray-700"
        >
          <Navigation size={15} />
          Ouvrir la carte
        </a>
      </div>

      <iframe
        title={`Carte de localisation : ${titre}`}
        src={carteUrl}
        className="h-72 w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />

      <div className="space-y-2 border-t border-gray-100 bg-gray-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-gray-500">Latitude</span>
          <span className="font-medium text-gray-800">
            {latitude!.toFixed(7)}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-gray-500">Longitude</span>
          <span className="font-medium text-gray-800">
            {longitude!.toFixed(7)}
          </span>
        </div>
        {precision !== null && precision !== undefined && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-gray-500">Précision estimée</span>
            <span className="font-medium text-gray-800">
              ± {precision} mètres
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function DetailPresencePage() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [presence, setPresence] = useState<Presence | null>(null);
  const [anneeScolaire, setAnneeScolaire] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const chargerPresence = useCallback(async () => {
    if (!id) return;

    try {
      setChargement(true);
      setErreur("");

      const response = await fetch(
        `/api/proviseur/presences/${encodeURIComponent(id)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const resultat: ReponseAPI = await response.json();

      if (!response.ok || !resultat.presence) {
        throw new Error(
          resultat.message || "Impossible de charger cette présence."
        );
      }

      setPresence(resultat.presence);

      const annee =
        resultat.anneeScolaire?.libelle ||
        resultat.anneeScolaire?.nom ||
        null;

      setAnneeScolaire(annee);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Une erreur est survenue."
      );
    } finally {
      setChargement(false);
    }
  }, [id]);

  useEffect(() => {
    chargerPresence();
  }, [chargerPresence]);

  if (chargement) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-3 animate-spin text-blue-600" size={30} />
          <p className="text-sm text-gray-500">
            Chargement des informations...
          </p>
        </div>
      </div>
    );
  }

  if (erreur || !presence) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Link
          href="/proviseur/presences"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft size={18} />
          Retour aux présences
        </Link>

        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <AlertCircle className="mb-3 text-red-600" size={28} />
          <h2 className="font-semibold text-red-800">
            Impossible d’afficher cette présence
          </h2>
          <p className="mt-2 text-sm text-red-700">
            {erreur || "Présence introuvable."}
          </p>
          <button
            onClick={chargerPresence}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  const professeur = presence.user;
  const nomComplet = `${professeur.prenom} ${professeur.nom}`;

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-7">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <Link
            href="/proviseur/presences"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-blue-700"
          >
            <ArrowLeft size={18} />
            Retour aux présences
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Détail de la présence
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Informations et localisation de la déclaration du professeur.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-700">
              <CheckCircle2 size={17} />
              {presence.statut || "Présence enregistrée"}
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <User size={23} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Informations du professeur
              </h2>
              <p className="text-sm text-gray-500">
                Identité et coordonnées
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-xs text-gray-500">Nom complet</p>
              <p className="mt-1 font-semibold text-gray-900">
                {nomComplet}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Spécialité</p>
              <p className="mt-1 font-medium text-gray-800">
                {professeur.professeur?.specialite || "Non renseignée"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Adresse e-mail</p>
              <p className="mt-1 flex items-center gap-2 break-all text-sm text-gray-800">
                <Mail size={15} className="shrink-0 text-gray-400" />
                {professeur.email || "Non renseignée"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Téléphone</p>
              <p className="mt-1 flex items-center gap-2 text-sm text-gray-800">
                <Phone size={15} className="text-gray-400" />
                {professeur.telephone || "Non renseigné"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Année scolaire</p>
              <p className="mt-1 flex items-center gap-2 font-medium text-gray-800">
                <GraduationCap size={16} className="text-gray-400" />
                {anneeScolaire || "Année active"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Date de présence</p>
              <p className="mt-1 flex items-center gap-2 font-medium text-gray-800">
                <CalendarDays size={16} className="text-gray-400" />
                {formaterDate(presence.datePresence)}
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
                <LogIn size={21} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Heure d’arrivée</p>
                <p className="text-xl font-bold text-gray-900">
                  {formaterHeure(presence.heureArrivee)}
                </p>
              </div>
            </div>
            <p className="flex items-center gap-2 text-xs text-gray-500">
              <Clock size={14} />
              Première déclaration de cette période
            </p>
          </div>

          <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-3">
              <div className="rounded-xl bg-green-50 p-2 text-green-600">
                <LogOut size={21} />
              </div>
              <div>
                <p className="text-sm text-gray-500">Heure de départ</p>
                <p className="text-xl font-bold text-gray-900">
                  {formaterHeure(presence.heureDepart)}
                </p>
              </div>
            </div>
            <p className="flex items-center gap-2 text-xs text-gray-500">
              <Clock size={14} />
              {presence.heureDepart
                ? "Fin de cette période"
                : "Départ pas encore enregistré"}
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900">
              <Map size={21} className="text-blue-600" />
              Localisation sur la carte
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Consultez les positions enregistrées lors de l’arrivée et du départ.
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <CarteLocalisation
              titre="Localisation à l’arrivée"
              latitude={presence.latitude}
              longitude={presence.longitude}
              precision={presence.precisionLocalisation}
              type="arrivee"
            />

            <CarteLocalisation
              titre="Localisation au départ"
              latitude={presence.latitudeDepart}
              longitude={presence.longitudeDepart}
              precision={presence.precisionDepart}
              type="depart"
            />
          </div>
        </section>

        <div className="flex justify-start border-t border-gray-200 pt-4">
          <Link
            href="/proviseur/presences"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-gray-100"
          >
            <ArrowLeft size={17} />
            Retour à la liste
          </Link>
        </div>
      </div>
    </main>
  );
}
