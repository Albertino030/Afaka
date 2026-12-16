
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

async function obtenirProfesseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);
  if (!session?.id) return null;

  const utilisateur = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      role: true,
      actif: true,
    },
  });

  if (
    !utilisateur ||
    !utilisateur.actif ||
    utilisateur.role !== "PROFESSEUR"
  ) {
    return null;
  }

  return utilisateur;
}

// PATCH : marquer une notification comme lue.
export async function PATCH(
  request: Request,
  context: Context
) {
  try {
    const professeur = await obtenirProfesseur();

    if (!professeur) {
      return NextResponse.json(
        { message: "Accès réservé au Professeur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const notification = await prisma.notification.findFirst({
      where: {
        id,
        userId: professeur.id,
      },
    });

    if (!notification) {
      return NextResponse.json(
        { message: "Notification introuvable." },
        { status: 404 }
      );
    }

    const notificationModifiee =
      await prisma.notification.update({
        where: {
          id: notification.id,
        },
        data: {
          lue: true,
          lueLe: new Date(),
        },
        select: {
          id: true,
          titre: true,
          message: true,
          lue: true,
          lueLe: true,
          lien: true,
          createdAt: true,
        },
      });

    return NextResponse.json({
      message: "Notification marquée comme lue.",
      notification: notificationModifiee,
    });
  } catch (error) {
    console.error("PATCH notification Professeur :", error);

    return NextResponse.json(
      { message: "Impossible de modifier cette notification." },
      { status: 500 }
    );
  }
}
