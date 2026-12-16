
"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";

type UserRole = "ADMIN" | "PROVISEUR" | "SURVEILLANT" | "PROFESSEUR";

type LoginResponse = {
  message?: string;
  role?: string;
  user?: {
    role?: string;
  };
};

const destinations: Record<UserRole, string> = {
  ADMIN: "/admin",
  PROVISEUR: "/proviseur",
  SURVEILLANT: "/surveillant",
  PROFESSEUR: "/professeur",
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function connecter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setChargement(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data: LoginResponse = await response.json();

      if (!response.ok) {
        setErreur(data.message ?? "Connexion impossible.");
        return;
      }

      const role = data.user?.role ?? data.role;

      if (!role || !(role in destinations)) {
        setErreur(
          "Le rôle de votre compte est absent ou invalide. Contactez l'administrateur.",
        );
        return;
      }

      window.location.assign(destinations[role as UserRole]);
    } catch {
      setErreur("Impossible de contacter le serveur.");
    } finally {
      setChargement(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gray-100 px-4 py-6">
      {/* Logos AFAKA en arrière-plan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute inset-0 grid grid-cols-3 content-around justify-items-center gap-4 p-4 opacity-[0.13] blur-[2px] sm:grid-cols-4 sm:gap-8 sm:p-8 lg:grid-cols-5">
          {Array.from({ length: 20 }, (_, index) => (
            <div
              key={index}
              className="relative aspect-square w-full max-w-40"
            >
              <Image
                src="/afaka.png"
                alt=""
                fill
                sizes="(max-width: 640px) 30vw, (max-width: 1024px) 22vw, 17vw"
                className="object-contain"
              />
            </div>
          ))}
        </div>

        <div className="absolute inset-0 bg-white/45" />
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-orange-300/20 blur-3xl" />
      </div>

      {/* Formulaire de connexion */}
      <section className="relative z-10 w-full max-w-sm overflow-hidden rounded-2xl border border-white/80 bg-white/95 shadow-xl shadow-gray-900/10 backdrop-blur-xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-300 via-amber-500 to-orange-500" />

        <div className="p-5 sm:p-6">
          {/* Logo et titre */}
          <div className="mb-6 flex items-center justify-center gap-3">
            <div className="relative h-16 w-16 shrink-0">
              <Image
                src="/afaka.png"
                alt="Logo AFAKA"
                fill
                priority
                sizes="64px"
                className="object-contain"
              />
            </div>

            <div className="text-left">
              <h1 className="text-3xl font-black tracking-wide text-amber-600">
                AFAKA
              </h1>
              <p className="mt-1 text-xs font-medium text-gray-500">
                Gestion scolaire
              </p>
            </div>
          </div>

          <div className="mb-5 text-center">
            <h2 className="text-lg font-bold text-gray-900">
              Connexion à votre espace
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Accédez à votre espace de gestion scolaire
            </p>
          </div>

          <form onSubmit={connecter} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-semibold text-gray-700"
              >
                Adresse e-mail
              </label>

              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                maxLength={191}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="votre@email.mg"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-semibold text-gray-700"
              >
                Mot de passe
              </label>

              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={200}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Saisissez votre mot de passe"
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
            </div>

            {erreur && (
              <p
                role="alert"
                className="rounded-lg border border-red-100 bg-red-50 p-2.5 text-sm text-red-700"
              >
                {erreur}
              </p>
            )}

            <button
              type="submit"
              disabled={chargement}
              className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {chargement ? "Connexion en cours..." : "Se connecter"}
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] text-gray-400">
            Accès réservé au personnel autorisé.
          </p>
        </div>
      </section>
    </main>
  );
}
