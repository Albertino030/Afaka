
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { Prisma } from "@/generated/postgresql";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);
    if (!session || session.role !== "ADMIN") return null;
    return session;
  } catch {
    return null;
  }
}

function erreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

// GET : consulter les élèves, classes et années scolaires
export async function GET(request: Request) {
  const session = await verifierAdmin();

  if (!session) {
    return erreur("Accès non autorisé.", 401);
  }

  try {
    const { searchParams } = new URL(request.url);

    const recherche = searchParams.get("recherche")?.trim() || "";
    const classeId = searchParams.get("classeId") || "";
    const anneeScolaireId = searchParams.get("anneeScolaireId") || "";
    const actif = searchParams.get("actif") || "";

    const conditions: Prisma.EleveWhereInput = {};

    if (recherche) {
      conditions.OR = [
        { nom: { contains: recherche } },
        { prenom: { contains: recherche } },
        { matricule: { contains: recherche } },
        { nomUsuel: { contains: recherche } },
        { telephoneParent: { contains: recherche } },
      ];
    }

    if (actif === "true") conditions.actif = true;
    if (actif === "false") conditions.actif = false;

    if (classeId || anneeScolaireId) {
      conditions.inscriptions = {
        some: {
          ...(classeId ? { classeId } : {}),
          ...(anneeScolaireId ? { anneeScolaireId } : {}),
        },
      };
    }

    const [eleves, classes, anneesScolaires, total, actifs, inactifs] =
      await Promise.all([
        prisma.eleve.findMany({
          where: conditions,
          select: {
            id: true,
            matricule: true,
            nom: true,
            prenom: true,
            nomUsuel: true,
            sexe: true,
            dateNaissance: true,
            telephoneParent: true,
            nomParent: true,
            actif: true,
            inscriptions: {
              orderBy: { dateInscription: "desc" },
              select: {
                id: true,
                dateInscription: true,
                statut: true,
                classe: {
                  select: {
                    id: true,
                    nom: true,
                    niveau: true,
                    anneeScolaire: {
                      select: {
                        id: true,
                        libelle: true,
                        active: true,
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        }),

        prisma.classe.findMany({
          select: {
            id: true,
            nom: true,
            niveau: true,
            anneeScolaireId: true,
            anneeScolaire: {
              select: {
                id: true,
                libelle: true,
                active: true,
              },
            },
          },
          orderBy: [{ nom: "asc" }],
        }),

        prisma.anneeScolaire.findMany({
          select: {
            id: true,
            libelle: true,
            active: true,
            cloturee: true,
          },
          orderBy: { dateDebut: "desc" },
        }),

        prisma.eleve.count(),
        prisma.eleve.count({ where: { actif: true } }),
        prisma.eleve.count({ where: { actif: false } }),
      ]);

    return NextResponse.json({
      eleves,
      classes,
      anneesScolaires,
      statistiques: {
        total,
        actifs,
        inactifs,
        resultat: eleves.length,
      },
    });
  } catch (e) {
    console.error("Erreur GET élèves ADMIN :", e);
    return erreur("Impossible de récupérer les élèves.", 500);
  }
}
