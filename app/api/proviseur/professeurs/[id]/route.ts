
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type Props = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: Props) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json({ erreur: "Non connecté." }, { status: 401 });
    }

    const session = await verifierSession(token);

    if (session.role !== "PROFESSEUR") {
      return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
    }

    const { id: remiseId } = await params;
    const body = await request.json();

    const professeur = await prisma.professeur.findUnique({
      where: { userId: session.id },
    });

    if (!professeur || !professeur.actif) {
      return NextResponse.json(
        { erreur: "Profil professeur introuvable." },
        { status: 404 }
      );
    }

    const remise = await prisma.remiseFournitureClasse.findFirst({
      where: {
        id: remiseId,
        professeurId: professeur.id,
      },
      include: { lignes: true },
    });

    if (!remise) {
      return NextResponse.json(
        { erreur: "Remise introuvable ou non attribuée à ce professeur." },
        { status: 404 }
      );
    }

    const inscriptionId = String(body.inscriptionId ?? "");

    if (!inscriptionId || !Array.isArray(body.lignes) || body.lignes.length === 0) {
      return NextResponse.json(
        { erreur: "Sélectionnez un élève et au moins une fourniture." },
        { status: 400 }
      );
    }

    const inscription = await prisma.inscription.findFirst({
      where: {
        id: inscriptionId,
        classeId: remise.classeId,
        anneeScolaireId: remise.anneeScolaireId,
        statut: "ACTIVE",
      },
    });

    if (!inscription) {
      return NextResponse.json(
        { erreur: "Cet élève n'appartient pas à la classe de cette remise." },
        { status: 400 }
      );
    }

    const lignes = body.lignes.map(
      (l: { fournitureId: string; quantite: number }) => ({
        fournitureId: String(l.fournitureId),
        quantite: Number(l.quantite),
      })
    );

    if (
      lignes.some(
        (l: { fournitureId: string; quantite: number }) =>
          !l.fournitureId || !Number.isFinite(l.quantite) || l.quantite <= 0
      )
    ) {
      return NextResponse.json(
        { erreur: "Quantités invalides." },
        { status: 400 }
      );
    }

    if (new Set(lignes.map((l: { fournitureId: string }) => l.fournitureId)).size !== lignes.length) {
      return NextResponse.json(
        { erreur: "Une fourniture ne doit apparaître qu'une seule fois." },
        { status: 400 }
      );
    }

    const distribution = await prisma.$transaction(async (tx) => {
      for (const ligne of lignes) {
        const ligneRemise = remise.lignes.find(
          (l) => l.fournitureId === ligne.fournitureId
        );

        if (!ligneRemise) {
          throw new Error("Cette fourniture ne fait pas partie de la remise.");
        }

        const [toutesLesRemises, distributionsExistantes] = await Promise.all([
          tx.ligneRemiseClasse.aggregate({
            where: {
              fournitureId: ligne.fournitureId,
              remiseFourniture: {
                classeId: remise.classeId,
                anneeScolaireId: remise.anneeScolaireId,
              },
            },
            _sum: { quantite: true },
          }),
          tx.ligneDistribution.aggregate({
            where: {
              fournitureId: ligne.fournitureId,
              distribution: {
                anneeScolaireId: remise.anneeScolaireId,
                inscription: { classeId: remise.classeId },
              },
            },
            _sum: { quantite: true },
          }),
        ]);

        const recu = Number(toutesLesRemises._sum.quantite ?? 0);
        const dejaDistribue = Number(distributionsExistantes._sum.quantite ?? 0);
        const disponible = recu - dejaDistribue;

        if (ligne.quantite > disponible) {
          throw new Error(
            `Quantité insuffisante pour cette classe. Disponible : ${disponible}.`
          );
        }
      }

      return tx.distribution.create({
        data: {
          anneeScolaireId: remise.anneeScolaireId,
          inscriptionId,
          effectueParId: session.id,
          type: "INDIVIDUELLE",
          origine: "KIT_INITIAL",
          commentaire: body.commentaire
            ? String(body.commentaire).trim()
            : null,
          lignes: {
            create: await Promise.all(
              lignes.map(async (l: { fournitureId: string; quantite: number }) => {
                const ligneRemise = remise.lignes.find(
                  (r) => r.fournitureId === l.fournitureId
                )!;

                return {
                  fournitureId: l.fournitureId,
                  quantite: l.quantite,
                  prixUnitaire: ligneRemise.prixUnitaire,
                };
              })
            ),
          },
        },
        include: { lignes: true },
      });
    });

    return NextResponse.json(
      { message: "Distribution enregistrée.", distribution },
      { status: 201 }
    );
  } catch (error) {
    console.error("DISTRIBUTION FOURNITURES:", error);
    return NextResponse.json(
      {
        erreur:
          error instanceof Error
            ? error.message
            : "Erreur lors de la distribution.",
      },
      { status: 400 }
    );
  }
}
