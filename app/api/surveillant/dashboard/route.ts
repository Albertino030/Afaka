import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierSurveillant() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const session = await verifierSession(token);
    if (!session) return null;

    const roleBrut =
      (session as { role?: string }).role ??
      (session as { user?: { role?: string } }).user?.role ??
      "";
    const role = String(roleBrut).toUpperCase();

    if (role !== "SURVEILLANT" && role !== "ADMIN") {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

function reponseErreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function nombre(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

export async function GET(request: Request) {
  const session = await verifierSurveillant();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const { searchParams } = new URL(request.url);
    const anneeScolaireId = searchParams.get("anneeScolaireId");

    const anneesScolaires = await prisma.anneeScolaire.findMany({
      orderBy: { dateDebut: "desc" },
      select: {
        id: true,
        libelle: true,
        active: true,
        cloturee: true,
        dateDebut: true,
        dateFin: true,
      },
    });

    if (anneesScolaires.length === 0) {
      return NextResponse.json({
        anneeScolaire: null,
        anneesScolaires: [],
        statistiques: null,
        activiteRecente: [],
        annoncesRecentes: [],
      });
    }

    const anneeScolaire =
      (anneeScolaireId
        ? anneesScolaires.find((a) => a.id === anneeScolaireId)
        : null) ??
      anneesScolaires.find((a) => a.active) ??
      anneesScolaires[0];

    if (
      anneeScolaireId &&
      !anneesScolaires.some((a) => a.id === anneeScolaireId)
    ) {
      return reponseErreur("Année scolaire introuvable.", 404);
    }

    const debut = new Date(anneeScolaire.dateDebut);
    debut.setHours(0, 0, 0, 0);
    const fin = new Date(anneeScolaire.dateFin);
    fin.setHours(23, 59, 59, 999);
    const periode = { gte: debut, lte: fin };

    const aujourdHuiDebut = new Date();
    aujourdHuiDebut.setHours(0, 0, 0, 0);
    const aujourdHuiFin = new Date();
    aujourdHuiFin.setHours(23, 59, 59, 999);
    const periodeJour = { gte: aujourdHuiDebut, lte: aujourdHuiFin };

    const anneeWhere = { anneeScolaireId: anneeScolaire.id };

    const [
      nombreEleves,
      nombreElevesActifs,
      nombreClasses,
      nombrePresences,
      elevesPresents,
      elevesAbsents,
      elevesRetards,
      presencesJourTotal,
      presencesJourPresents,
      presencesJourAbsents,
      presencesJourRetards,
      nombreCours,
      coursTermines,
      incidentsOuverts,
      incidentsEnCours,
      incidentsResolus,
      activiteRecente,
      annoncesRecentes,
    ] = await Promise.all([
      // Élèves inscrits (toutes inscriptions actives)
      prisma.inscription.count({
        where: { ...anneeWhere, statut: "ACTIVE" },
      }),

      // Élèves actifs
      prisma.inscription.count({
        where: {
          ...anneeWhere,
          statut: "ACTIVE",
          eleve: { actif: true },
        },
      }),

      // Classes
      prisma.classe.count({ where: anneeWhere }),

      // Présences élèves (période année)
      prisma.presenceEleve.count({
        where: { datePresence: periode, inscription: anneeWhere },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periode,
          statut: "PRESENT",
          inscription: anneeWhere,
        },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periode,
          statut: "ABSENT",
          inscription: anneeWhere,
        },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periode,
          statut: "RETARD",
          inscription: anneeWhere,
        },
      }),

      // Présences élèves (aujourd'hui)
      prisma.presenceEleve.count({
        where: { datePresence: periodeJour, inscription: anneeWhere },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periodeJour,
          statut: "PRESENT",
          inscription: anneeWhere,
        },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periodeJour,
          statut: "ABSENT",
          inscription: anneeWhere,
        },
      }),
      prisma.presenceEleve.count({
        where: {
          datePresence: periodeJour,
          statut: "RETARD",
          inscription: anneeWhere,
        },
      }),

      // Cours (présences aux cours)
      prisma.presenceCours.count({
        where: { ...anneeWhere, dateCours: periode },
      }),
      prisma.presenceCours.count({
        where: {
          ...anneeWhere,
          dateCours: periode,
          statut: "TERMINE",
        },
      }),

      // Incidents
      prisma.incident.count({
        where: { ...anneeWhere, statut: "OUVERT" },
      }),
      prisma.incident.count({
        where: { ...anneeWhere, statut: "EN_COURS" },
      }),
      prisma.incident.count({
        where: {
          ...anneeWhere,
          statut: { in: ["RESOLU", "CLOTURE"] },
        },
      }),

      // Historique
      prisma.historiqueAction.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          user: {
            select: { nom: true, prenom: true, role: true },
          },
        },
      }),

      // Annonces
      prisma.annonce.findMany({
        where: {
          statut: "PUBLIEE",
          OR: [
            { anneeScolaireId: anneeScolaire.id },
            { anneeScolaireId: null },
          ],
        },
        take: 5,
        orderBy: { publieeLe: "desc" },
        select: {
          id: true,
          titre: true,
          contenu: true,
          publieeLe: true,
          createdAt: true,
          auteur: { select: { nom: true, prenom: true } },
        },
      }),
    ]);

    const totalPresences = nombre(nombrePresences);
    const tauxPresence =
      totalPresences > 0
        ? Math.round((nombre(elevesPresents) / totalPresences) * 100)
        : 0;

    return NextResponse.json({
      anneeScolaire,
      anneesScolaires,

      statistiques: {
        scolarite: {
          eleves: nombre(nombreEleves),
          elevesActifs: nombre(nombreElevesActifs),
          classes: nombre(nombreClasses),
        },

        presences: {
          total: totalPresences,
          presents: nombre(elevesPresents),
          absents: nombre(elevesAbsents),
          retards: nombre(elevesRetards),
          tauxPresence,
          aujourdhui: {
            total: nombre(presencesJourTotal),
            presents: nombre(presencesJourPresents),
            absents: nombre(presencesJourAbsents),
            retards: nombre(presencesJourRetards),
          },
        },

        pedagogie: {
          cours: nombre(nombreCours),
          coursTermines: nombre(coursTermines),
        },

        incidents: {
          ouverts: nombre(incidentsOuverts),
          enCours: nombre(incidentsEnCours),
          resolus: nombre(incidentsResolus),
        },
      },

      activiteRecente: activiteRecente.map((item) => ({
        id: item.id,
        action: item.action,
        entite: item.entite,
        details: item.details,
        createdAt: item.createdAt,
        utilisateur: item.user
          ? `${item.user.prenom} ${item.user.nom}`
          : "Utilisateur inconnu",
        role: item.user?.role ?? null,
      })),

      annoncesRecentes,
    });
  } catch (error) {
    console.error("GET dashboard surveillant :", error);
    return reponseErreur(
      "Impossible de charger les statistiques du tableau de bord.",
      500
    );
  }
}