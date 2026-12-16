
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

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

// GET : consulter une fiche élève
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await verifierAdmin();

  if (!session) {
    return erreur("Accès non autorisé.", 401);
  }

  try {
    const { id } = await context.params;

    if (!id) {
      return erreur("Identifiant élève manquant.", 400);
    }

    const eleve = await prisma.eleve.findUnique({
      where: { id },
      select: {
        id: true,
        matricule: true,
        nom: true,
        prenom: true,
        nomUsuel: true,
        sexe: true,
        dateNaissance: true,
        lieuNaissance: true,
        ageRevolu: true,
        adresse: true,
        quartier: true,
        telephoneParent: true,
        telephoneParent2: true,
        nomParent: true,
        professionTuteur: true,
        cantineTable: true,
        circuit: true,
        cycleScolaire: true,
        trancheSADD: true,
        actif: true,
        createdAt: true,
        updatedAt: true,

        inscriptions: {
          orderBy: { dateInscription: "desc" },
          select: {
            id: true,
            dateInscription: true,
            statut: true,
            remarque: true,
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
                    cloturee: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!eleve) {
      return erreur("Élève introuvable.", 404);
    }

    return NextResponse.json({ eleve });
  } catch (e) {
    console.error("Erreur GET fiche élève ADMIN :", e);
    return erreur("Impossible de récupérer la fiche de cet élève.", 500);
  }
}
