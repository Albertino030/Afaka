
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";
import { envoyerAnnonceEmail } from "@/lib/mailer";

async function obtenirProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);

  if (!session?.id) return null;

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      nom: true,
      prenom: true,
      email: true,
      role: true,
      actif: true,
    },
  });

  if (
    !utilisateur ||
    !utilisateur.actif ||
    utilisateur.role !== "PROVISEUR"
  ) {
    return null;
  }

  return utilisateur;
}

type Context = {
  params: Promise<{ id: string }>;
};

// PATCH : modifier, publier ou archiver
export async function PATCH(request: Request, context: Context) {
  try {
    const proviseur = await obtenirProviseur();

    if (!proviseur) {
      return NextResponse.json(
        { message: "Accès réservé au Proviseur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const action = body.action;

    const annonce = await prisma.annonce.findFirst({
      where: {
        id,
        auteurId: proviseur.id,
      },
    });

    if (!annonce) {
      return NextResponse.json(
        { message: "Annonce introuvable ou vous n'en êtes pas l'auteur." },
        { status: 404 }
      );
    }

    // MODIFIER
    if (action === "modifier") {
      if (annonce.statut !== "BROUILLON") {
        return NextResponse.json(
          { message: "Seuls les brouillons peuvent être modifiés." },
          { status: 409 }
        );
      }

      const titre =
        typeof body.titre === "string" ? body.titre.trim() : "";

      const contenu =
        typeof body.contenu === "string" ? body.contenu.trim() : "";

      if (!titre || !contenu) {
        return NextResponse.json(
          { message: "Le titre et le contenu sont obligatoires." },
          { status: 400 }
        );
      }

      if (titre.length > 200) {
        return NextResponse.json(
          { message: "Le titre ne doit pas dépasser 200 caractères." },
          { status: 400 }
        );
      }

      const modifiee = await prisma.annonce.update({
        where: { id },
        data: { titre, contenu },
      });

      return NextResponse.json({
        message: "Annonce modifiée avec succès.",
        annonce: modifiee,
      });
    }

    // PUBLIER
    if (action === "publier") {
      if (annonce.statut !== "BROUILLON") {
        return NextResponse.json(
          { message: "Cette annonce n'est plus un brouillon." },
          { status: 409 }
        );
      }

      const utilisateurs = await prisma.user.findMany({
        where: {
          actif: true,
          id: { not: proviseur.id },
        },
        select: {
          id: true,
          nom: true,
          prenom: true,
          email: true,
          role: true,
        },
      });

      // La publication et les notifications sont enregistrées ensemble.
      await prisma.$transaction(async (tx) => {
        await tx.annonce.update({
          where: { id },
          data: {
            statut: "PUBLIEE",
            publieeLe: new Date(),
          },
        });

        if (utilisateurs.length > 0) {
          await tx.notification.createMany({
            data: utilisateurs.map((user) => ({
              userId: user.id,
              titre: annonce.titre,
              message: annonce.contenu,
              lien: `/proviseur/annonces?annonceId=${id}`,
            })),
          });
        }
      });

      // Envoi des e-mails après validation de la transaction.
      const resultatsEmail = await Promise.allSettled(
        utilisateurs.map(async (user) => {
          if (!user.email) {
            throw new Error(
              `Adresse e-mail absente pour ${user.prenom} ${user.nom}.`
            );
          }

          return envoyerAnnonceEmail({
            destinataire: user.email,
            nomDestinataire: `${user.prenom} ${user.nom}`,
            titre: annonce.titre,
            contenu: annonce.contenu,
          });
        })
      );

      const emailsEnvoyes = resultatsEmail.filter(
        (resultat) => resultat.status === "fulfilled"
      ).length;

      const emailsEchoues = resultatsEmail.length - emailsEnvoyes;

      const detailsEmail = resultatsEmail.map((resultat, index) => ({
        destinataire: utilisateurs[index].email,
        succes: resultat.status === "fulfilled",
        erreur:
          resultat.status === "rejected"
            ? String(resultat.reason?.message || resultat.reason)
            : null,
      }));

      return NextResponse.json({
        message: "Annonce publiée avec succès.",
        utilisateursNotifies: utilisateurs.length,
        emailsEnvoyes,
        emailsEchoues,
        detailsEmail,
      });
    }

    // ARCHIVER
    if (action === "archiver") {
      if (annonce.statut !== "PUBLIEE") {
        return NextResponse.json(
          { message: "Seules les annonces publiées peuvent être archivées." },
          { status: 409 }
        );
      }

      await prisma.annonce.update({
        where: { id },
        data: { statut: "ARCHIVEE" },
      });

      return NextResponse.json({
        message: "Annonce archivée avec succès.",
      });
    }

    return NextResponse.json(
      { message: "Action inconnue." },
      { status: 400 }
    );
  } catch (error) {
    console.error("PATCH annonce Proviseur :", error);

    return NextResponse.json(
      { message: "Une erreur est survenue pendant le traitement de l'annonce." },
      { status: 500 }
    );
  }
}

// DELETE : suppression d'un brouillon
export async function DELETE(
  _request: Request,
  context: Context
) {
  try {
    const proviseur = await obtenirProviseur();

    if (!proviseur) {
      return NextResponse.json(
        { message: "Accès réservé au Proviseur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const annonce = await prisma.annonce.findFirst({
      where: {
        id,
        auteurId: proviseur.id,
      },
    });

    if (!annonce) {
      return NextResponse.json(
        { message: "Annonce introuvable ou vous n'en êtes pas l'auteur." },
        { status: 404 }
      );
    }

    if (annonce.statut !== "BROUILLON") {
      return NextResponse.json(
        { message: "Seuls les brouillons peuvent être supprimés." },
        { status: 409 }
      );
    }

    await prisma.annonce.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Brouillon supprimé avec succès.",
    });
  } catch (error) {
    console.error("DELETE annonce Proviseur :", error);

    return NextResponse.json(
      { message: "Impossible de supprimer cette annonce." },
      { status: 500 }
    );
  }
}
