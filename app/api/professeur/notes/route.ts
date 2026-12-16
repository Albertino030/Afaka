
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function obtenirProfesseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (session.role !== "PROFESSEUR") return null;

    const professeur = await prisma.professeur.findFirst({
      where: {
        userId: session.id,
        actif: true,
        user: { actif: true, role: "PROFESSEUR" },
      },
      select: { id: true },
    });

    if (!professeur) return null;

    return { session, professeur };
  } catch {
    return null;
  }
}

function nombreValide(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;

  const parsed = Number(String(value).replace(",", "."));

  if (!Number.isFinite(parsed)) return null;

  return parsed;
}

export async function GET(request: NextRequest) {
  try {
    const authentification = await obtenirProfesseur();

    if (!authentification) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { professeur } = authentification;

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true, cloturee: false },
      select: { id: true, libelle: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active n'est disponible." },
        { status: 404 }
      );
    }

    const enseignements = await prisma.enseignement.findMany({
      where: {
        professeurId: professeur.id,
        anneeScolaireId: anneeScolaire.id,
        actif: true,
        classe: { anneeScolaireId: anneeScolaire.id },
        matiere: { actif: true },
      },
      include: {
        classe: {
          select: { id: true, nom: true, niveau: true },
        },
        matiere: {
          select: { id: true, nom: true },
        },
      },
      orderBy: [
        { classe: { nom: "asc" } },
        { matiere: { nom: "asc" } },
      ],
    });

    const examens = await prisma.examen.findMany({
      where: { anneeScolaireId: anneeScolaire.id },
      orderBy: { ordre: "asc" },
      select: {
        id: true,
        nom: true,
        ordre: true,
        coefficient: true,
      },
    });

    const enseignementId = request.nextUrl.searchParams.get("enseignementId");
    const examenId = request.nextUrl.searchParams.get("examenId");

    if (!enseignementId || !examenId) {
      return NextResponse.json({
        anneeScolaire,
        enseignements,
        examens: examens.map((examen) => ({
          ...examen,
          coefficient: examen.coefficient.toString(),
        })),
      });
    }

    const enseignement = enseignements.find(
      (item) => item.id === enseignementId
    );

    if (!enseignement) {
      return NextResponse.json(
        { message: "Cet enseignement ne vous appartient pas." },
        { status: 403 }
      );
    }

    const examen = examens.find((item) => item.id === examenId);

    if (!examen) {
      return NextResponse.json(
        { message: "Examen introuvable pour cette année scolaire." },
        { status: 404 }
      );
    }

    const evaluation = await prisma.evaluation.findUnique({
      where: {
        examenId_enseignementId: {
          examenId,
          enseignementId,
        },
      },
      select: {
        id: true,
        coefficientMatiere: true,
        noteMaximale: true,
      },
    });

    const inscriptions = await prisma.inscription.findMany({
      where: {
        classeId: enseignement.classeId,
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
        eleve: { actif: true },
      },
      include: {
        eleve: {
          select: {
            id: true,
            matricule: true,
            nom: true,
            prenom: true,
          },
        },
      },
      orderBy: [
        { eleve: { nom: "asc" } },
        { eleve: { prenom: "asc" } },
      ],
    });

    let notes: {
      inscriptionId: string;
      valeur: string;
      remarque: string | null;
    }[] = [];

    let absences: {
      inscriptionId: string;
      motif: string;
      decision: string;
      commentaireDecision: string | null;
    }[] = [];

    if (evaluation) {
      const notesDb = await prisma.note.findMany({
        where: { evaluationId: evaluation.id },
        select: {
          inscriptionId: true,
          valeur: true,
          remarque: true,
        },
      });

      notes = notesDb.map((note) => ({
        inscriptionId: note.inscriptionId,
        valeur: note.valeur.toString(),
        remarque: note.remarque,
      }));

      const absencesDb = await prisma.absenceExamen.findMany({
        where: { evaluationId: evaluation.id },
        select: {
          inscriptionId: true,
          motif: true,
          decision: true,
          commentaireDecision: true,
        },
      });

      absences = absencesDb.map((absence) => ({
        inscriptionId: absence.inscriptionId,
        motif: absence.motif,
        decision: absence.decision,
        commentaireDecision: absence.commentaireDecision,
      }));
    }

    return NextResponse.json({
      anneeScolaire,
      enseignement,
      examen: {
        ...examen,
        coefficient: examen.coefficient.toString(),
      },
      evaluation: evaluation
        ? {
            id: evaluation.id,
            coefficientMatiere: evaluation.coefficientMatiere.toString(),
            noteMaximale: evaluation.noteMaximale.toString(),
          }
        : null,
      eleves: inscriptions.map((inscription) => {
        const note = notes.find(
          (item) => item.inscriptionId === inscription.id
        );

        const absence = absences.find(
          (item) => item.inscriptionId === inscription.id
        );

        return {
          inscriptionId: inscription.id,
          eleve: inscription.eleve,
          note: note ?? null,
          absence: absence ?? null,
        };
      }),
    });
  } catch (error) {
    console.error("GET PROFESSEUR NOTES :", error);

    return NextResponse.json(
      { message: "Erreur lors du chargement des notes." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const authentification = await obtenirProfesseur();

    if (!authentification) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const { professeur, session } = authentification;

    const body = await request.json();

    const enseignementId = body.enseignementId;
    const examenId = body.examenId;
    const coefficientMatiere = nombreValide(body.coefficientMatiere);
    const notes = body.notes;
    const absences = body.absences;

    if (
      typeof enseignementId !== "string" ||
      typeof examenId !== "string" ||
      coefficientMatiere === null ||
      coefficientMatiere <= 0 ||
      coefficientMatiere > 999.99 ||
      !Array.isArray(notes) ||
      !Array.isArray(absences)
    ) {
      return NextResponse.json(
        { message: "Les données envoyées sont invalides." },
        { status: 400 }
      );
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true, cloturee: false },
      select: { id: true },
    });

    if (!anneeScolaire) {
      return NextResponse.json(
        { message: "Aucune année scolaire active." },
        { status: 400 }
      );
    }

    const enseignement = await prisma.enseignement.findFirst({
      where: {
        id: enseignementId,
        professeurId: professeur.id,
        anneeScolaireId: anneeScolaire.id,
        actif: true,
      },
      select: {
        id: true,
        classeId: true,
        anneeScolaireId: true,
      },
    });

    if (!enseignement) {
      return NextResponse.json(
        { message: "Enseignement non autorisé." },
        { status: 403 }
      );
    }

    const examen = await prisma.examen.findFirst({
      where: {
        id: examenId,
        anneeScolaireId: anneeScolaire.id,
      },
      select: { id: true },
    });

    if (!examen) {
      return NextResponse.json(
        { message: "Examen introuvable." },
        { status: 404 }
      );
    }

    const notesValidees: {
      inscriptionId: string;
      valeur: number;
    }[] = [];

    const absencesValidees: {
      inscriptionId: string;
      motif: string;
    }[] = [];

    const identifiantsUtilises = new Set<string>();

    for (const item of notes) {
      if (
        !item ||
        typeof item.inscriptionId !== "string" ||
        item.valeur === null ||
        item.valeur === undefined ||
        item.valeur === ""
      ) {
        continue;
      }

      const valeur = nombreValide(item.valeur);

      if (
        valeur === null ||
        valeur < 0 ||
        valeur > 20 ||
        !/^\d+([,.]\d{1,2})?$/.test(String(item.valeur).trim())
      ) {
        return NextResponse.json(
          { message: "Une note est invalide. Les notes doivent être comprises entre 0 et 20, avec deux décimales maximum." },
          { status: 400 }
        );
      }

      if (identifiantsUtilises.has(item.inscriptionId)) {
        return NextResponse.json(
          { message: "Un élève apparaît plusieurs fois dans les données envoyées." },
          { status: 400 }
        );
      }

      identifiantsUtilises.add(item.inscriptionId);

      notesValidees.push({
        inscriptionId: item.inscriptionId,
        valeur,
      });
    }

    for (const item of absences) {
      if (
        !item ||
        typeof item.inscriptionId !== "string" ||
        typeof item.motif !== "string" ||
        !item.motif.trim()
      ) {
        return NextResponse.json(
          { message: "Chaque absence doit avoir un motif." },
          { status: 400 }
        );
      }

      if (identifiantsUtilises.has(item.inscriptionId)) {
        return NextResponse.json(
          { message: "Un élève ne peut pas avoir une note et une absence pour le même examen." },
          { status: 400 }
        );
      }

      identifiantsUtilises.add(item.inscriptionId);

      absencesValidees.push({
        inscriptionId: item.inscriptionId,
        motif: item.motif.trim(),
      });
    }

    const inscriptions = await prisma.inscription.findMany({
      where: {
        id: { in: [...identifiantsUtilises] },
        classeId: enseignement.classeId,
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
        eleve: { actif: true },
      },
      select: { id: true },
    });

    if (inscriptions.length !== identifiantsUtilises.size) {
      return NextResponse.json(
        { message: "Un ou plusieurs élèves ne sont pas inscrits dans cette classe pour l'année scolaire active." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const evaluation = await tx.evaluation.upsert({
        where: {
          examenId_enseignementId: {
            examenId,
            enseignementId,
          },
        },
        create: {
          examenId,
          enseignementId,
          coefficientMatiere,
          noteMaximale: 20,
        },
        update: {
          coefficientMatiere,
        },
        select: { id: true },
      });

      for (const item of notesValidees) {
        const absenceExistante = await tx.absenceExamen.findUnique({
          where: {
            evaluationId_inscriptionId: {
              evaluationId: evaluation.id,
              inscriptionId: item.inscriptionId,
            },
          },
          select: { id: true, decision: true },
        });

        if (
          absenceExistante &&
          absenceExistante.decision !== "EN_ATTENTE"
        ) {
          throw new Error(
            "DECISION_ABSENCE_EXISTANTE"
          );
        }

        if (absenceExistante) {
          await tx.absenceExamen.delete({
            where: { id: absenceExistante.id },
          });
        }

        await tx.note.upsert({
          where: {
            evaluationId_inscriptionId: {
              evaluationId: evaluation.id,
              inscriptionId: item.inscriptionId,
            },
          },
          create: {
            evaluationId: evaluation.id,
            inscriptionId: item.inscriptionId,
            valeur: item.valeur,
          },
          update: {
            valeur: item.valeur,
          },
        });
      }

      for (const item of absencesValidees) {
        const noteExistante = await tx.note.findUnique({
          where: {
            evaluationId_inscriptionId: {
              evaluationId: evaluation.id,
              inscriptionId: item.inscriptionId,
            },
          },
          select: { id: true },
        });

        const absenceExistante = await tx.absenceExamen.findUnique({
          where: {
            evaluationId_inscriptionId: {
              evaluationId: evaluation.id,
              inscriptionId: item.inscriptionId,
            },
          },
          select: { id: true, decision: true },
        });

        if (
          absenceExistante &&
          absenceExistante.decision !== "EN_ATTENTE"
        ) {
          throw new Error(
            "DECISION_ABSENCE_EXISTANTE"
          );
        }

        if (noteExistante) {
          await tx.note.delete({
            where: { id: noteExistante.id },
          });
        }

        await tx.absenceExamen.upsert({
          where: {
            evaluationId_inscriptionId: {
              evaluationId: evaluation.id,
              inscriptionId: item.inscriptionId,
            },
          },
          create: {
            evaluationId: evaluation.id,
            inscriptionId: item.inscriptionId,
            signaleParId: session.id,
            motif: item.motif,
            decision: "EN_ATTENTE",
          },
          update: {
            motif: item.motif,
            signaleParId: session.id,
            decision: "EN_ATTENTE",
            commentaireDecision: null,
            decideParId: null,
            decideLe: null,
          },
        });
      }
    });

    return NextResponse.json({
      message: "Les notes et les absences ont été enregistrées avec succès.",
    });
  } catch (error) {
    console.error("POST PROFESSEUR NOTES :", error);

    if (
      error instanceof Error &&
      error.message === "DECISION_ABSENCE_EXISTANTE"
    ) {
      return NextResponse.json(
        {
          message:
            "Une absence a déjà été décidée par le Proviseur. Le professeur ne peut plus modifier cette situation.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { message: "Erreur lors de l'enregistrement des notes." },
      { status: 500 }
    );
  }
}
