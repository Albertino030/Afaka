"use client";

import { Suspense, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  School,
  BookOpen,
  ClipboardCheck,
  FileChartColumn,
  Megaphone,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Clock,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Menu                                                                      */
/* -------------------------------------------------------------------------- */

const menuItems = [
  {
    label: "Tableau de bord",
    href: "/proviseur",
    icon: LayoutDashboard,
  },
  {
    label: "Élèves",
    href: "/proviseur/eleves",
    icon: Users,
  },
  {
    label: "Classes",
    href: "/proviseur/classes",
    icon: School,
  },
  {
    label: "Enseignants",
    href: "/proviseur/enseignements",
    icon: GraduationCap,
  },
  {
    label: "Matières",
    href: "/proviseur/matieres",
    icon: BookOpen,
  },
  {
    label: "Emploi du temps",
    href: "/proviseur/emploi-du-temps",
    icon: Clock,
  },
  {
    label: "Présences",
    href: "/proviseur/presences",
    icon: ClipboardCheck,
  },
  {
    label: "Notes et examens",
    href: "/proviseur/notes",
    icon: FileChartColumn,
  },
  {
    label: "Annonces",
    href: "/proviseur/annonces",
    icon: Megaphone,
  },
  {
    label: "Notifications",
    href: "/proviseur/notifications",
    icon: Bell,
  },
];

/* -------------------------------------------------------------------------- */
/*  Layout                                                                    */
/* -------------------------------------------------------------------------- */

function ProviseurLayoutContent({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeItem = menuItems.find((item) =>
    item.href === "/proviseur"
      ? pathname === "/proviseur"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800">
      {/* ------------------------------ Sidebar ------------------------------ */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-200 bg-white transition-transform duration-300 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-gray-100 px-4">
          <Link
            href="/proviseur"
            className="flex items-center gap-2.5"
            onClick={() => setMobileMenuOpen(false)}
          >
            <Image
              src="/afaka.png"
              alt="Logo AFAKA"
              width={36}
              height={36}
              priority
              className="h-9 w-9 rounded-lg object-contain"
            />
            <h1 className="text-base font-extrabold tracking-wide text-gray-900">
              AFAKA
            </h1>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 lg:hidden"
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 py-3">
          <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">
            Menu principal
          </p>

          <div className="space-y-0.5">
            {menuItems.map((item) => {
              const Icon = item.icon;

              const isActive =
                item.href === "/proviseur"
                  ? pathname === "/proviseur"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200 ${
                    isActive
                      ? "bg-[#FFE55C] text-gray-900 shadow-sm"
                      : "text-gray-600 hover:bg-[#FFFBE0] hover:text-gray-900"
                  }`}
                >
                  <Icon
                    size={16}
                    className={
                      isActive
                        ? "shrink-0 text-gray-900"
                        : "shrink-0 text-gray-400 group-hover:text-gray-700"
                    }
                  />

                  <span className="flex-1 truncate">{item.label}</span>

                  {isActive && (
                    <ChevronRight size={14} className="shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Déconnexion */}
        <div className="shrink-0 border-t border-gray-100 p-3">
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="btn-eau flex w-full items-center gap-2.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 transition hover:border-[#F2C800]"
            >
              <LogOut size={16} />
              <span>Déconnexion</span>
            </button>
          </form>
        </div>
      </aside>

      {/* Overlay mobile */}
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setMobileMenuOpen(false)}
          className="anim-fondu fixed inset-0 z-40 bg-gray-900/40 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* ------------------------------ Contenu ------------------------------ */}
      <div className="min-h-screen lg:pl-64">
        {/* Header */}
        <header className="anim-apparition sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-3 backdrop-blur sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-gray-600 transition hover:bg-gray-100 lg:hidden"
              aria-label="Ouvrir le menu"
            >
              <Menu size={20} />
            </button>

            <h2 className="truncate text-base font-bold text-gray-900 sm:text-lg">
              {activeItem?.label ?? "AFAKA"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/proviseur/notifications"
              aria-label="Notifications"
              className="relative rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:border-[#F2C800] hover:bg-[#FFF6BF]"
            >
              <Bell size={17} />
            </Link>

            <div className="hidden h-9 w-9 items-center justify-center rounded-lg bg-[#FFE55C] text-xs font-bold text-gray-900 sm:flex">
              P
            </div>
          </div>
        </header>

        <main className="p-3 sm:p-4 lg:p-6">
          <div className="anim-apparition">{children}</div>
        </main>
      </div>

      {/* ------------------------- Styles et animations ------------------------- */}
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

        /* Barre de défilement discrète */
        .sidebar-scroll {
          scrollbar-width: thin;
          scrollbar-color: transparent transparent;
        }

        .sidebar-scroll:hover {
          scrollbar-color: #d1d5db transparent;
        }

        .sidebar-scroll::-webkit-scrollbar {
          width: 4px;
        }

        .sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .sidebar-scroll::-webkit-scrollbar-thumb {
          background: transparent;
          border-radius: 10px;
        }

        .sidebar-scroll:hover::-webkit-scrollbar-thumb {
          background: #d1d5db;
        }
      `}</style>
    </div>
  );
}

export default function ProviseurLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50" aria-label="Chargement..." />
      }
    >
      <ProviseurLayoutContent>{children}</ProviseurLayoutContent>
    </Suspense>
  );
}