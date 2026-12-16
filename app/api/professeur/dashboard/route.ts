import { NextResponse, connection } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

export async function GET(request: Request) {
  await connection();
  try {
    /* ------------------------------------------------------------------ */
    /* 1. Session                                                          */
    /* ------------------------------------------------------------------ */
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        {
          message:
            "Aucune session active. Veuillez vous reconnecter.",
          code: "NO_SESSION",
        },
        { status: 401 }
      );
    }

    const session = await verifierSession(token);

    if (!session) {
      return NextResponse.json(
        {
          message: "Session expirée ou invalide.",
          code: "INVALID_SESSION",
        },
        { status: 401 }
      );
    }

    /* ------------------------------------------------------------------ */
    /* 2. Rôle PROFESSEUR                                                  */
    /* ------------------------------------------------------------------ */
    const sessionAny = session as {
      role?: string;
      id?: string;
      userId?: string;
      user?: { id?: string; role?: string };
    };

    const roleBrut =
      sessionAny.role ?? sessionAny.user?.role ?? "";
    const role = String(roleBrut).toUpperCase();

    if (role !== "PROFESSEUR") {
      return NextResponse.json(
        {
          message:
            "Accès réservé au professeur. Rôle actuel : " +
            (role || "inconnu"),
          code: "FORBIDDEN_ROLE",
        },
        { status: 403 }
      );
    }

    const userId =
      sessionAny.id ?? sessionAny.userId ?? sessionAny.user?.id ?? null;

    if (!userId) {
      return NextResponse.json(
        { message: "Utilisateur introuvable dans la session." },
        { status: 401 }
      );
    }

    /* ------------------------------------------------------------------ */
    /* 3. Professeur lié à l'utilisateur                                   */
    /* ------------------------------------------------------------------ */
    const professeur = await prisma.professeur.findFirst({
      where: { userId },
      select: {
        id: true,
        specialite: true,
        user: { select: { nom: true, prenom: true } },
      },
    });

    if (!professeur) {
      return NextResponse.json(
        {
          message:
            "Aucun profil professeur n'est associé à ce compte.",
          code: "NO_PROFESSEUR_PROFILE",
        },
        { status: 404 }
      );
    }

    /* ------------------------------------------------------------------ */
    /* 4. Année scolaire                                                   */
    /* ------------------------------------------------------------------ */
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

    const filtreAnnee = anneeScolaireId ? { anneeScolaireId } : {};

    /* ------------------------------------------------------------------ */
    /* 5. Enseignements du professeur                                      */
    /* ------------------------------------------------------------------ */
    const enseignements = await prisma.enseignement.findMany({
      where: {
        professeurId: professeur.id,
        ...filtreAnnee,
      },
      select: {
        id: true,
        matiereId: true,
        classeId: true,
        matiere: { select: { nom: true } },
        classe: { select: { nom: true } },
      },
    });

    const classeIds = Array.from(
      new Set(enseignements.map((e) => e.classeId))
    );
    const matiereIds = Array.from(
      new Set(enseignements.map((e) => e.matiereId))
    );

    /* ------------------------------------------------------------------ */
    /* 6. Élèves inscrits dans ces classes                                  */
    /* ------------------------------------------------------------------ */
    const inscriptions = await prisma.inscription.findMany({
      where: {
        ...filtreAnnee,
        statut: "ACTIVE",
        classeId: { in: classeIds },
      },
      select: { id: true, classeId: true },
    });

    const elevesCount = inscriptions.length;

    /* ------------------------------------------------------------------ */
    /* 7. Présences aujourd'hui                                            */
    /* ------------------------------------------------------------------ */
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);
    const finJour = new Date();
    finJour.setHours(23, 59, 59, 999);

    const presencesAujourdhui = await prisma.presenceEleve.count({
      where: {
        ...(anneeScolaireId
          ? { inscription: { anneeScolaireId } }
          : {}),
        datePresence: { gte: debutJour, lte: finJour },
        statut: "PRESENT",
        ...(inscriptions.length
          ? { inscriptionId: { in: inscriptions.map((i) => i.id) } }
          : {}),
      },
    });

    /* ------------------------------------------------------------------ */
    /* 8. Cours du professeur                                              */
    /* ------------------------------------------------------------------ */
    const jourActuel = new Intl.DateTimeFormat("en-US", {
      timeZone: "Indian/Antananarivo",
      weekday: "long",
    }).format(new Date());

    const joursSemaine = {
      Monday: "LUNDI",
      Tuesday: "MARDI",
      Wednesday: "MERCREDI",
      Thursday: "JEUDI",
      Friday: "VENDREDI",
      Saturday: "SAMEDI",
      Sunday: "DIMANCHE",
    } as const;

    const jourSemaine =
      joursSemaine[jourActuel as keyof typeof joursSemaine];

    const coursList = await prisma.emploiDuTemps.findMany({
      where: {
        ...(anneeScolaireId ? { anneeScolaireId } : {}),
        jour: jourSemaine,
        type: "COURS",
        enseignement: {
          is: {
            professeurId: professeur.id,
          },
        },
      },
      take: 5,
      orderBy: { heureDebut: "asc" },
      select: {
        id: true,
        heureDebut: true,
        heureFin: true,
        salle: true,
        enseignement: {
          select: {
            matiere: { select: { nom: true } },
            classe: { select: { nom: true } },
          },
        },
      },
    });

    /* ------------------------------------------------------------------ */
    /* 9. Notes et absences                                                */
    /* ------------------------------------------------------------------ */
    const notesSaisies = await prisma.note.count({
      where: anneeScolaireId
        ? { evaluation: { examen: { anneeScolaireId } } }
        : {},
    });

    const absencesEnAttente = await prisma.absenceExamen.count({
      where: {
        decision: "EN_ATTENTE",
        ...(anneeScolaireId
          ? { evaluation: { examen: { anneeScolaireId } } }
          : {}),
      },
    });

    /* ------------------------------------------------------------------ */
    /* 10. Annonces et années scolaires                                    */
    /* ------------------------------------------------------------------ */
    const [annoncesRecentes, anneesScolaires, totalAnnonces] =
      await Promise.all([
        prisma.annonce.findMany({
          where: anneeScolaireId
            ? { OR: [{ anneeScolaireId }, { anneeScolaireId: null }] }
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
        prisma.anneeScolaire.findMany({
          orderBy: { dateDebut: "desc" },
          select: { id: true, libelle: true, active: true, cloturee: true },
        }),
        prisma.annonce.count({
          where: anneeScolaireId
            ? { OR: [{ anneeScolaireId }, { anneeScolaireId: null }] }
            : {},
        }),
      ]);

    return NextResponse.json({
      anneeScolaire,
      anneesScolaires,

      professeur: {
        id: professeur.id,
        nom: professeur.user.nom,
        prenom: professeur.user.prenom,
        specialite: professeur.specialite,
      },

      statistiques: {
        classes: classeIds.length,
        matieres: matiereIds.length,
        eleves: elevesCount,
        cours: coursList.length,
        presencesAujourdhui,
        notesSaisies,
        absencesEnAttente,
        annonces: totalAnnonces,
      },

      coursAujourdhui: coursList.map((c) => ({
        id: c.id,
        heureDebut: c.heureDebut,
        heureFin: c.heureFin,
        matiere: c.enseignement?.matiere.nom ?? "Matière non définie",
        classe: c.enseignement?.classe.nom ?? "Classe non définie",
        salle: c.salle,
      })),

      annoncesRecentes,
    });
  } catch (error) {
    console.error("Erreur API tableau de bord Professeur :", error);
    return NextResponse.json(
      {
        message: "Impossible de charger les données du tableau de bord.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}