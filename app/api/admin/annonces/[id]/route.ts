
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";
import { envoyerAnnonceEmail } from "@/lib/mailer";

type Context = {
  params: Promise<{ id: string }>;
};

async function verifierProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);
  if (!session) return null;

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

// PATCH : modifier, publier ou archiver une annonce.
export async function PATCH(
  request: NextRequest,
  context: Context
) {
  try {
    const utilisateur = await verifierProviseur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Accès réservé au Proviseur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();

    const annonce = await prisma.annonce.findUnique({
      where: { id },
    });

    if (!annonce) {
      return NextResponse.json(
        { message: "Annonce introuvable." },
        { status: 404 }
      );
    }

    if (annonce.auteurId !== utilisateur.id) {
      return NextResponse.json(
        { message: "Vous ne pouvez gérer que vos propres annonces." },
        { status: 403 }
      );
    }

    const action = body.action;

    // MODIFIER
    if (action === "modifier") {
      if (annonce.statut !== "BROUILLON") {
        return NextResponse.json(
          { message: "Seuls les brouillons peuvent être modifiés." },
          { status: 400 }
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

      const annonceModifiee = await prisma.annonce.update({
        where: { id },
        data: { titre, contenu },
      });

      return NextResponse.json({
        message: "Annonce modifiée avec succès.",
        annonce: annonceModifiee,
      });
    }

    // PUBLIER
    if (action === "publier") {
      if (annonce.statut !== "BROUILLON") {
        return NextResponse.json(
          { message: "Cette annonce n'est plus un brouillon." },
          { status: 400 }
        );
      }

      const utilisateurs = await prisma.user.findMany({
        where: {
          actif: true,
          id: { not: utilisateur.id },
        },
        select: {
          id: true,
          nom: true,
          prenom: true,
          email: true,
        },
      });

      // Publication et création des notifications dans une transaction.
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
              lien: `/annonces?annonceId=${id}`,
            })),
          });
        }
      });

      // Envoi des e-mails après la publication.
      const resultatsEmail = await Promise.allSettled(
        utilisateurs
          .filter((user) => Boolean(user.email))
          .map((user) =>
            envoyerAnnonceEmail({
              destinataire: user.email!,
              nomDestinataire: `${user.prenom} ${user.nom}`,
              titre: annonce.titre,
              contenu: annonce.contenu,
            })
          )
      );

      const emailsEnvoyes = resultatsEmail.filter(
        (resultat) => resultat.status === "fulfilled"
      ).length;

      const emailsEchoues =
        utilisateurs.filter((user) => !user.email).length +
        resultatsEmail.filter(
          (resultat) => resultat.status === "rejected"
        ).length;

      return NextResponse.json({
        message: "Annonce publiée avec succès.",
        utilisateursNotifies: utilisateurs.length,
        emailsEnvoyes,
        emailsEchoues,
      });
    }

    // ARCHIVER
    if (action === "archiver") {
      if (annonce.statut !== "PUBLIEE") {
        return NextResponse.json(
          { message: "Seule une annonce publiée peut être archivée." },
          { status: 400 }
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
      { message: "Une erreur est survenue pendant l'opération." },
      { status: 500 }
    );
  }
}

// DELETE : supprimer uniquement un brouillon appartenant au Proviseur.
export async function DELETE(
  request: NextRequest,
  context: Context
) {
  try {
    const utilisateur = await verifierProviseur();

    if (!utilisateur) {
      return NextResponse.json(
        { message: "Accès réservé au Proviseur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const annonce = await prisma.annonce.findUnique({
      where: { id },
      select: {
        id: true,
        auteurId: true,
        statut: true,
      },
    });

    if (!annonce) {
      return NextResponse.json(
        { message: "Annonce introuvable." },
        { status: 404 }
      );
    }

    if (annonce.auteurId !== utilisateur.id) {
      return NextResponse.json(
        { message: "Vous ne pouvez supprimer que vos propres annonces." },
        { status: 403 }
      );
    }

    if (annonce.statut !== "BROUILLON") {
      return NextResponse.json(
        { message: "Seuls les brouillons peuvent être supprimés." },
        { status: 400 }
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
