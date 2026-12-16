"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  FileChartColumn,
  Megaphone,
  Bell,
  Settings,
  LogOut,
  X,
  ChevronRight,
} from "lucide-react";
import Navbar from "./navbar";

const menus = [
  { nom: "Tableau de bord", url: "/admin", icone: LayoutDashboard },
  { nom: "Utilisateurs", url: "/admin/utilisateurs", icone: Users },
  {
    nom: "Élèves et classes",
    url: "/admin/eleves",
    icone: GraduationCap,
  },
  {
    nom: "Matières et cours",
    url: "/admin/matieres-cours",
    icone: BookOpen,
  },
  { nom: "Présences", url: "/admin/presences", icone: ClipboardCheck },
  {
    nom: "Notes et examens",
    url: "/admin/notes",
    icone: FileChartColumn,
  },
  { nom: "Annonces", url: "/admin/annonces", icone: Megaphone },
  {
    nom: "Notifications",
    url: "/admin/notifications",
    icone: Bell,
  },
  { nom: "Paramètres", url: "/admin/parametres", icone: Settings },
];

/* Bouton de déconnexion à effet « bouteille d’eau » */
function BoutonDeconnexion() {
  const [clics, setClics] = useState(0);

  return (
    <button
      type="submit"
      onClick={() => setClics((n) => n + 1)}
      className="btn-eau flex w-full items-center justify-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800"
    >
      <span
        key={clics}
        aria-hidden
        className={`eau ${clics > 0 ? "eau-anime" : ""}`}
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        <LogOut size={16} />
        Déconnexion
      </span>
    </button>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOuvert, setMenuOuvert] = useState(false);

  const menuCourant =
    [...menus]
      .sort((a, b) => b.url.length - a.url.length)
      .find(
        (menu) =>
          pathname === menu.url ||
          (menu.url !== "/admin" && pathname.startsWith(`${menu.url}/`))
      ) ?? menus[0];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      {menuOuvert && (
        <button
          type="button"
          aria-label="Fermer la navigation"
          onClick={() => setMenuOuvert(false)}
          className="anim-fondu fixed inset-0 z-40 bg-gray-900/40 md:hidden"
        />
      )}

      {/* Barre latérale */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-300 ${
          menuOuvert ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        {/* Logo et nom */}
        <div className="flex h-20 shrink-0 items-center gap-3 border-b border-gray-100 px-4">
          <div className="relative h-10 w-10 shrink-0">
            <Image
              src="/afaka.png"
              alt="Logo AFAKA"
              fill
              priority
              sizes="40px"
              className="object-contain"
            />
          </div>

          <div>
            <h1 className="text-lg font-extrabold tracking-wide text-gray-900">
              AFAKA
            </h1>
            <p className="text-xs text-gray-500">Gestion scolaire</p>
          </div>

          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMenuOuvert(false)}
            className="ml-auto rounded-lg p-2 text-gray-600 transition-colors hover:bg-gray-100 md:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="menu-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-4">
          {menus.map(({ nom, url, icone: Icone }) => {
            const actif = menuCourant.url === url;

            return (
              <Link
                key={url}
                href={url}
                onClick={() => setMenuOuvert(false)}
                aria-current={actif ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all active:scale-[0.98] ${
                  actif
                    ? "bg-[#FFE55C] font-semibold text-gray-900"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                <Icone
                  size={17}
                  className={`transition-transform group-hover:scale-110 ${
                    actif ? "text-gray-900" : "text-gray-400"
                  }`}
                />

                <span className="flex-1">{nom}</span>

                {actif && <ChevronRight size={15} className="text-gray-900" />}
              </Link>
            );
          })}
        </nav>

        {/* Déconnexion */}
        <div className="shrink-0 border-t border-gray-100 p-3">
          <form action="/api/auth/logout" method="post">
            <BoutonDeconnexion />
          </form>
        </div>
      </aside>

      {/* Contenu principal */}
      <div className="min-h-screen md:pl-64">
        <Navbar
          titre={menuCourant.nom}
          onOuvrirMenu={() => setMenuOuvert(true)}
        />

        <main className="min-h-[calc(100vh-5rem)] p-3 sm:p-5">{children}</main>
      </div>

      {/* Styles et animations partagés par toutes les pages admin */}
      <style jsx global>{`
        /* Bouton bouteille d'eau */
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
          0% {
            transform: translateY(140%);
            opacity: 1;
          }
          55% {
            transform: translateY(0);
            opacity: 1;
          }
          75% {
            transform: translateY(0);
            opacity: 1;
          }
          100% {
            transform: translateY(0);
            opacity: 0;
          }
        }

        @keyframes vague {
          from {
            transform: translateX(0);
          }
          to {
            transform: translateX(-40px);
          }
        }

        /* Animations simples */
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
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes glisse {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
        }

        @keyframes fondu {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes pop {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(8px);
          }
          to {
            opacity: 1;
            transform: none;
          }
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

        /* Barres de défilement discrètes */
        .menu-scrollbar,
        .scrollbar-hover {
          scrollbar-width: none;
        }

        .menu-scrollbar::-webkit-scrollbar,
        .scrollbar-hover::-webkit-scrollbar {
          width: 0;
          height: 0;
        }

        .menu-scrollbar:hover,
        .scrollbar-hover:hover {
          scrollbar-width: thin;
          scrollbar-color: #9ca3af transparent;
        }

        .menu-scrollbar:hover::-webkit-scrollbar,
        .scrollbar-hover:hover::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }

        .menu-scrollbar:hover::-webkit-scrollbar-track,
        .scrollbar-hover:hover::-webkit-scrollbar-track {
          background: transparent;
        }

        .menu-scrollbar:hover::-webkit-scrollbar-thumb,
        .scrollbar-hover:hover::-webkit-scrollbar-thumb {
          background: #9ca3af;
          border-radius: 9999px;
        }
      `}</style>
    </div>
  );
}