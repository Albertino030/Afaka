
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function sessionValide() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    return await verifierSession(token);
  } catch {
    return null;
  }
}

function erreur(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}

function normaliserSexe(valeur: unknown) {
  const sexe = String(valeur ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();

  if (
    ["M", "MASCULIN", "HOMME", "GARCON", "GARÇON"].includes(sexe)
  ) {
    return "MASCULIN";
  }

  if (["F", "FEMININ", "FEMME", "FILLE"].includes(sexe)) {
    return "FEMININ";
  }

  if (sexe === "AUTRE") return "AUTRE";

  return null;
}

function dateValide(valeur: unknown): Date | null | undefined {
  if (valeur === null || valeur === undefined || valeur === "") {
    return null;
  }

  if (valeur instanceof Date) {
    return Number.isNaN(valeur.getTime())
      ? undefined
      : new Date(
          Date.UTC(
            valeur.getUTCFullYear(),
            valeur.getUTCMonth(),
            valeur.getUTCDate()
          )
        );
  }

  if (typeof valeur !== "string") return undefined;

  const brut = valeur.trim();
  let annee: number;
  let mois: number;
  let jour: number;

  let resultat = brut.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/
  );

  if (resultat) {
    annee = Number(resultat[1]);
    mois = Number(resultat[2]);
    jour = Number(resultat[3]);
  } else {
    resultat = brut.match(
      /^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})$/
    );

    if (!resultat) return undefined;

    jour = Number(resultat[1]);
    mois = Number(resultat[2]);
    annee = Number(resultat[3]);
  }

  const date = new Date(Date.UTC(annee, mois - 1, jour));

  if (
    date.getUTCFullYear() !== annee ||
    date.getUTCMonth() !== mois - 1 ||
    date.getUTCDate() !== jour
  ) {
    return undefined;
  }

  return date;
}

function texte(valeur: unknown): string | null {
  const resultat = String(valeur ?? "").trim();
  return resultat || null;
}

export async function PUT(
  request: Request,
  context: RouteContext
) {
  try {
    const session = await sessionValide();

    if (!session) {
      return erreur(
        "Session absente ou expirée. Veuillez vous reconnecter.",
        401
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const nom = String(body.nom ?? "").trim();
    const prenom = String(body.prenom ?? "").trim();
    const sexe = normaliserSexe(body.sexe);
    const classeId = String(body.classeId ?? "").trim();

    if (!id || !nom || !prenom || !sexe || !classeId) {
      return erreur(
        "Le nom, le prénom, le sexe et la classe sont obligatoires.",
        400
      );
    }

    const dateNaissance = dateValide(body.dateNaissance);

    if (dateNaissance === undefined) {
      return erreur("La date de naissance est invalide.", 400);
    }

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return erreur("Aucune année scolaire active.", 400);
    }

    if (anneeScolaire.cloturee) {
      return erreur("Cette année scolaire est clôturée.", 400);
    }

    const inscriptionExistante = await prisma.inscription.findFirst({
      where: {
        id,
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
      },
      select: {
        id: true,
        eleveId: true,
      },
    });

    if (!inscriptionExistante) {
      return erreur(
        "Inscription introuvable pour l'année scolaire active.",
        404
      );
    }

    const classe = await prisma.classe.findFirst({
      where: {
        id: classeId,
        anneeScolaireId: anneeScolaire.id,
      },
      select: { id: true },
    });

    if (!classe) {
      return erreur(
        "La classe sélectionnée n'appartient pas à l'année active.",
        400
      );
    }

    const resultat = await prisma.$transaction(async (tx) => {
      await tx.eleve.update({
        where: { id: inscriptionExistante.eleveId },
        data: {
          nom,
          prenom,
          sexe: sexe as never,
          dateNaissance,
          lieuNaissance: texte(body.lieuNaissance),
          nomParent: texte(body.nomParent),
          telephoneParent: texte(body.telephoneParent),
          adresse: texte(body.adresse),
        },
      });

      return tx.inscription.update({
        where: { id: inscriptionExistante.id },
        data: { classeId },
        include: {
          eleve: true,
          classe: true,
        },
      });
    });

    return NextResponse.json({
      message: "Élève modifié avec succès.",
      inscription: resultat,
    });
  } catch (error) {
    console.error("PUT /api/proviseur/eleves/[id] :", error);
    return erreur(
      "Erreur serveur lors de la modification de l'élève.",
      500
    );
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
  try {
    const session = await sessionValide();

    if (!session) {
      return erreur(
        "Session absente ou expirée. Veuillez vous reconnecter.",
        401
      );
    }

    const { id } = await context.params;

    const anneeScolaire = await prisma.anneeScolaire.findFirst({
      where: { active: true },
    });

    if (!anneeScolaire) {
      return erreur("Aucune année scolaire active.", 400);
    }

    if (anneeScolaire.cloturee) {
      return erreur("Cette année scolaire est clôturée.", 400);
    }

    const inscription = await prisma.inscription.findFirst({
      where: {
        id,
        anneeScolaireId: anneeScolaire.id,
        statut: "ACTIVE",
      },
      select: { id: true },
    });

    if (!inscription) {
      return erreur(
        "Inscription introuvable pour l'année active.",
        404
      );
    }

    await prisma.inscription.update({
      where: { id: inscription.id },
      data: { statut: "ANNULEE" },
    });

    return NextResponse.json({
      message: "Inscription retirée avec succès.",
    });
  } catch (error) {
    console.error("DELETE /api/proviseur/eleves/[id] :", error);
    return erreur(
      "Erreur serveur lors du retrait de l'inscription.",
      500
    );
  }
}
