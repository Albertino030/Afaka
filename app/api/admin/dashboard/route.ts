
import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";



export async function GET(request: Request) {
  await connection();
  try {
    // 1. Vérifier la session et le rôle ADMIN
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Vous devez être connecté." },
        { status: 401 }
      );
    }

    const session = await verifierSession(token);

    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { message: "Accès réservé à l'administrateur." },
        { status: 403 }
      );
    }

    // 2. Récupérer l'année scolaire demandée
    const { searchParams } = new URL(request.url);
    let anneeScolaireId = searchParams.get("anneeScolaireId");

    let anneeScolaire = null;

    if (anneeScolaireId) {
      anneeScolaire = await prisma.anneeScolaire.findUnique({
        where: { id: anneeScolaireId },
        select: {
          id: true,
          libelle: true,
          dateDebut: true,
          dateFin: true,
          active: true,
          cloturee: true,
        },
      });

      if (!anneeScolaire) {
        return NextResponse.json(
          { message: "L'année scolaire sélectionnée n'existe pas." },
          { status: 404 }
        );
      }
    } else {
      anneeScolaire = await prisma.anneeScolaire.findFirst({
        where: { active: true, cloturee: false },
        select: {
          id: true,
          libelle: true,
          dateDebut: true,
          dateFin: true,
          active: true,
          cloturee: true,
        },
      });

      // Si aucune année n'est active, prendre la plus récente non clôturée.
      if (!anneeScolaire) {
        anneeScolaire = await prisma.anneeScolaire.findFirst({
          where: { cloturee: false },
          orderBy: { dateDebut: "desc" },
          select: {
            id: true,
            libelle: true,
            dateDebut: true,
            dateFin: true,
            active: true,
            cloturee: true,
          },
        });
      }

      anneeScolaireId = anneeScolaire?.id ?? null;
    }

    // 3. Filtres communs
    // Quand aucune année n'existe, les statistiques sont globales.
    const filtreAnnee = anneeScolaireId
      ? { anneeScolaireId }
      : {};

    const filtreInscription = anneeScolaireId
      ? { inscription: { anneeScolaireId } }
      : {};

    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);

    const finJour = new Date();
    finJour.setHours(23, 59, 59, 999);

    // 4. Récupérer toutes les statistiques
    const [
      totalUtilisateurs,
      utilisateursActifs,
      totalAdministrateurs,
      totalSurveillants,

      totalEleves,
      elevesActifs,
      totalClasses,
      totalProfesseurs,
      totalMatieres,
      totalEnseignements,
      totalCours,

      totalPresencesEleves,
      presencesElevesAujourdhui,
      totalPresencesPersonnel,
      presencesPersonnelAujourdhui,
      totalPresencesCours,

      totalExamens,
      totalEvaluations,
      totalNotes,
      totalAbsencesExamensEnAttente,

      totalFournitures,
      totalMouvementsStock,
      entreesStock,
      sortiesStock,
      totalDistributions,
      totalRemisesClasse,
      totalDemandesFournitures,
      demandesEnAttente,
      demandesApprouvees,
      demandesRefusees,

      totalDepenses,
      nombreDepenses,

      totalIncidents,
      incidentsOuverts,
      incidentsEnCours,

      totalAnnonces,
      annoncesPubliees,
      notificationsNonLues,

      activiteRecente,
      annoncesRecentes,
      anneesScolaires,
    ] = await Promise.all([
      // Utilisateurs
      prisma.user.count(),
      prisma.user.count({ where: { actif: true } }),
      prisma.user.count({ where: { role: "ADMIN", actif: true } }),
      prisma.user.count({ where: { role: "SURVEILLANT", actif: true } }),

      // Élèves et classes
      prisma.inscription.count({
        where: { ...filtreAnnee, statut: "ACTIVE" },
      }),
      prisma.inscription.count({
        where: { ...filtreAnnee, statut: "ACTIVE", eleve: { actif: true } },
      }),
      prisma.classe.count({ where: filtreAnnee }),
      prisma.professeur.count({
        where: {
          actif: true,
          user: { actif: true, role: "PROFESSEUR" },
        },
      }),
      prisma.matiere.count({ where: { actif: true } }),
      prisma.enseignement.count({
        where: { ...filtreAnnee, actif: true },
      }),
      prisma.cours.count({
        where: {
          ...(anneeScolaireId
            ? { enseignement: { anneeScolaireId } }
            : {}),
        },
      }),

      // Présences des élèves
      prisma.presenceEleve.count({
        where: filtreInscription,
      }),
      prisma.presenceEleve.count({
        where: {
          ...filtreInscription,
          datePresence: { gte: debutJour, lte: finJour },
        },
      }),

      // Présences du personnel
      prisma.presencePersonnel.count({
        where: {
          ...filtreAnnee,
          datePresence: { gte: debutJour, lte: finJour },
        },
      }),
      prisma.presencePersonnel.count({
        where: {
          ...filtreAnnee,
          datePresence: { gte: debutJour, lte: finJour },
          statut: "PRESENT",
        },
      }),
      prisma.presenceCours.count({ where: filtreAnnee }),

      // Examens, évaluations et notes
      prisma.examen.count({ where: filtreAnnee }),
      prisma.evaluation.count({
        where: anneeScolaireId
          ? { enseignement: { anneeScolaireId } }
          : {},
      }),
      prisma.note.count({
        where: anneeScolaireId
          ? { evaluation: { examen: { anneeScolaireId } } }
          : {},
      }),
      prisma.absenceExamen.count({
        where: {
          decision: "EN_ATTENTE",
          ...(anneeScolaireId
            ? { evaluation: { examen: { anneeScolaireId } } }
            : {}),
        },
      }),

      // Fournitures et stock
      prisma.fourniture.count({ where: { actif: true } }),
      prisma.mouvementStock.count({ where: filtreAnnee }),
      prisma.mouvementStock.aggregate({
        where: { ...filtreAnnee, type: "ENTREE" },
        _sum: { quantite: true },
      }),
      prisma.mouvementStock.aggregate({
        where: { ...filtreAnnee, type: "SORTIE" },
        _sum: { quantite: true },
      }),
      prisma.distribution.count({ where: filtreAnnee }),
      prisma.remiseFournitureClasse.count({ where: filtreAnnee }),
      prisma.demandeFourniture.count({ where: filtreAnnee }),
      prisma.demandeFourniture.count({
        where: { ...filtreAnnee, statut: "EN_ATTENTE" },
      }),
      prisma.demandeFourniture.count({
        where: { ...filtreAnnee, statut: "APPROUVEE" },
      }),
      prisma.demandeFourniture.count({
        where: { ...filtreAnnee, statut: "REFUSEE" },
      }),

      // Dépenses
      prisma.depense.aggregate({
        where: filtreAnnee,
        _sum: { montant: true },
      }),
      prisma.depense.count({ where: filtreAnnee }),

      // Incidents
      prisma.incident.count({ where: filtreAnnee }),
      prisma.incident.count({
        where: { ...filtreAnnee, statut: "OUVERT" },
      }),
      prisma.incident.count({
        where: { ...filtreAnnee, statut: "EN_COURS" },
      }),

      // Annonces et notifications
      prisma.annonce.count({
        where: anneeScolaireId
          ? {
              OR: [
                { anneeScolaireId },
                { anneeScolaireId: null },
              ],
            }
          : {},
      }),
      prisma.annonce.count({
        where: {
          statut: "PUBLIEE",
          ...(anneeScolaireId
            ? {
                OR: [
                  { anneeScolaireId },
                  { anneeScolaireId: null },
                ],
              }
            : {}),
        },
      }),
      prisma.notification.count({
        where: { userId: session.id, lue: false },
      }),

      // Historique des actions
      prisma.historiqueAction.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          action: true,
          entite: true,
          details: true,
          createdAt: true,
          user: {
            select: {
              nom: true,
              prenom: true,
              role: true,
            },
          },
        },
      }),

      // Dernières annonces
      prisma.annonce.findMany({
        where: anneeScolaireId
          ? {
              OR: [
                { anneeScolaireId },
                { anneeScolaireId: null },
              ],
            }
          : {},
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          titre: true,
          statut: true,
          createdAt: true,
          publieeLe: true,
        },
      }),

      // Liste des années pour le filtre du tableau de bord
      prisma.anneeScolaire.findMany({
        orderBy: { dateDebut: "desc" },
        select: {
          id: true,
          libelle: true,
          active: true,
          cloturee: true,
        },
      }),
    ]);

    // 5. Construire une réponse JSON simple
    return NextResponse.json({
      anneeScolaire,
      anneesScolaires,

      statistiques: {
        utilisateurs: {
          total: totalUtilisateurs,
          actifs: utilisateursActifs,
          administrateurs: totalAdministrateurs,
          surveillants: totalSurveillants,
        },

        scolarite: {
          eleves: totalEleves,
          elevesActifs,
          classes: totalClasses,
          professeurs: totalProfesseurs,
          matieres: totalMatieres,
          enseignements: totalEnseignements,
          cours: totalCours,
        },

        presences: {
          eleves: totalPresencesEleves,
          elevesAujourdhui: presencesElevesAujourdhui,
          personnelAujourdhui: presencesPersonnelAujourdhui,
          personnelTotal: totalPresencesPersonnel,
          cours: totalPresencesCours,
        },

        examens: {
          examens: totalExamens,
          evaluations: totalEvaluations,
          notes: totalNotes,
          absencesEnAttente: totalAbsencesExamensEnAttente,
        },

        fournitures: {
          references: totalFournitures,
          mouvements: totalMouvementsStock,
          quantiteEntree: Number(entreesStock._sum.quantite ?? 0),
          quantiteSortie: Number(sortiesStock._sum.quantite ?? 0),
          distributions: totalDistributions,
          remisesClasses: totalRemisesClasse,
          demandes: totalDemandesFournitures,
          demandesEnAttente,
          demandesApprouvees,
          demandesRefusees,
        },

        budget: {
          depenses: Number(totalDepenses._sum.montant ?? 0),
          nombreDepenses,
        },

        incidents: {
          total: totalIncidents,
          ouverts: incidentsOuverts,
          enCours: incidentsEnCours,
        },

        communication: {
          annonces: totalAnnonces,
          annoncesPubliees,
          notificationsNonLues,
        },
      },

      activiteRecente,
      annoncesRecentes,
    });
  } catch (error) {
    console.error("Erreur API tableau de bord Admin :", error);

    return NextResponse.json(
      { message: "Impossible de charger les données du tableau de bord." },
      { status: 500 }
    );
  }
}
