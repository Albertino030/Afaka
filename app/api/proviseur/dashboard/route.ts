
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (!session || session.role !== "PROVISEUR") {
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
  const session = await verifierProviseur();

  if (!session) {
    return reponseErreur("Accès non autorisé.", 401);
  }

  try {
    const { searchParams } = new URL(request.url);
    const anneeScolaireId = searchParams.get("anneeScolaireId");

    const anneesScolaires = await prisma.anneeScolaire.findMany({
      orderBy: {
        dateDebut: "desc",
      },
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
        ? anneesScolaires.find((annee) => annee.id === anneeScolaireId)
        : null) ??
      anneesScolaires.find((annee) => annee.active) ??
      anneesScolaires[0];

    if (anneeScolaireId && !anneesScolaires.some((a) => a.id === anneeScolaireId)) {
      return reponseErreur("Année scolaire introuvable.", 404);
    }

    const debut = new Date(anneeScolaire.dateDebut);
    debut.setHours(0, 0, 0, 0);

    const fin = new Date(anneeScolaire.dateFin);
    fin.setHours(23, 59, 59, 999);

    const periode = {
      gte: debut,
      lte: fin,
    };

    const anneeWhere = {
      anneeScolaireId: anneeScolaire.id,
    };

    const [
      nombreEleves,
      nombreClasses,
      nombreProfesseurs,
      nombreEnseignements,
      nombreExamens,
      nombreNotes,
      nombrePresences,
      elevesPresents,
      elevesAbsents,
      elevesRetards,
      nombrePresencesCours,
      coursTermines,
      incidentsOuverts,
      incidentsEnCours,
      incidentsResolus,
      nombreDemandes,
      demandesEnAttente,
      nombreDistributions,
      nombreRemises,
      nombreMouvements,
      totalDepenses,
      quantiteDistribuee,
      quantiteRemiseClasse,
      activiteRecente,
      annoncesRecentes,
    ] = await Promise.all([
      prisma.inscription.count({
        where: {
          ...anneeWhere,
          statut: "ACTIVE",
          eleve: { actif: true },
        },
      }),

      prisma.classe.count({
        where: anneeWhere,
      }),

      prisma.professeur.count({
        where: {
          actif: true,
          user: {
            actif: true,
            role: "PROFESSEUR",
          },
          enseignements: {
            some: {
              ...anneeWhere,
              actif: true,
            },
          },
        },
      }),

      prisma.enseignement.count({
        where: {
          ...anneeWhere,
          actif: true,
        },
      }),

      prisma.examen.count({
        where: anneeWhere,
      }),

      prisma.note.count({
        where: {
          evaluation: {
            examen: anneeWhere,
          },
        },
      }),

      prisma.presenceEleve.count({
        where: {
          datePresence: periode,
          inscription: anneeWhere,
        },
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

      prisma.presenceCours.count({
        where: {
          ...anneeWhere,
          dateCours: periode,
        },
      }),

      prisma.presenceCours.count({
        where: {
          ...anneeWhere,
          dateCours: periode,
          statut: "TERMINE",
        },
      }),

      prisma.incident.count({
        where: {
          ...anneeWhere,
          statut: "OUVERT",
        },
      }),

      prisma.incident.count({
        where: {
          ...anneeWhere,
          statut: "EN_COURS",
        },
      }),

      prisma.incident.count({
        where: {
          ...anneeWhere,
          statut: {
            in: ["RESOLU", "CLOTURE"],
          },
        },
      }),

      prisma.demandeFourniture.count({
        where: anneeWhere,
      }),

      prisma.demandeFourniture.count({
        where: {
          ...anneeWhere,
          statut: "EN_ATTENTE",
        },
      }),

      prisma.distribution.count({
        where: anneeWhere,
      }),

      prisma.remiseFournitureClasse.count({
        where: anneeWhere,
      }),

      prisma.mouvementStock.count({
        where: anneeWhere,
      }),

      prisma.depense.aggregate({
        where: anneeWhere,
        _sum: {
          montant: true,
        },
      }),

      prisma.ligneDistribution.aggregate({
        where: {
          distribution: anneeWhere,
        },
        _sum: {
          quantite: true,
        },
      }),

      prisma.ligneRemiseClasse.aggregate({
        where: {
          remiseFourniture: anneeWhere,
        },
        _sum: {
          quantite: true,
        },
      }),

      prisma.historiqueAction.findMany({
        take: 8,
        orderBy: {
          createdAt: "desc",
        },
        include: {
          user: {
            select: {
              nom: true,
              prenom: true,
              role: true,
            },
          },
        },
      }),

      prisma.annonce.findMany({
        where: {
          statut: "PUBLIEE",
          OR: [
            { anneeScolaireId: anneeScolaire.id },
            { anneeScolaireId: null },
          ],
        },
        take: 5,
        orderBy: {
          publieeLe: "desc",
        },
        select: {
          id: true,
          titre: true,
          contenu: true,
          publieeLe: true,
          createdAt: true,
          auteur: {
            select: {
              nom: true,
              prenom: true,
            },
          },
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
          classes: nombre(nombreClasses),
          professeurs: nombre(nombreProfesseurs),
          enseignements: nombre(nombreEnseignements),
        },

        presences: {
          total: totalPresences,
          presents: nombre(elevesPresents),
          absents: nombre(elevesAbsents),
          retards: nombre(elevesRetards),
          tauxPresence,
        },

        pedagogie: {
          examens: nombre(nombreExamens),
          notes: nombre(nombreNotes),
          cours: nombre(nombrePresencesCours),
          coursTermines: nombre(coursTermines),
        },

        incidents: {
          ouverts: nombre(incidentsOuverts),
          enCours: nombre(incidentsEnCours),
          resolus: nombre(incidentsResolus),
        },

        fournitures: {
          demandes: nombre(nombreDemandes),
          demandesEnAttente: nombre(demandesEnAttente),
          distributions: nombre(nombreDistributions),
          remisesClasses: nombre(nombreRemises),
          mouvementsStock: nombre(nombreMouvements),
          quantiteDistribuee: nombre(quantiteDistribuee._sum.quantite),
          quantiteRemiseClasse: nombre(quantiteRemiseClasse._sum.quantite),
        },

        budget: {
          totalDepenses: nombre(totalDepenses._sum.montant),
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
    console.error("GET dashboard proviseur :", error);

    return reponseErreur(
      "Impossible de charger les statistiques du tableau de bord.",
      500
    );
  }
}
