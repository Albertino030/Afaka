
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";

async function obtenirSurveillant() {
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
      role: true,
      actif: true,
    },
  });

  if (
    !utilisateur ||
    !utilisateur.actif ||
    utilisateur.role !== "SURVEILLANT"
  ) {
    return null;
  }

  return utilisateur;
}

// GET : récupérer les notifications du Surveillant.
export async function GET() {
  try {
    const surveillant = await obtenirSurveillant();

    if (!surveillant) {
      return NextResponse.json(
        { message: "Accès réservé au Surveillant." },
        { status: 403 }
      );
    }

    const [notifications, nonLues, total] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: surveillant.id,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 100,
        select: {
          id: true,
          titre: true,
          message: true,
          lue: true,
          lueLe: true,
          lien: true,
          createdAt: true,
        },
      }),

      prisma.notification.count({
        where: {
          userId: surveillant.id,
          lue: false,
        },
      }),

      prisma.notification.count({
        where: {
          userId: surveillant.id,
        },
      }),
    ]);

    return NextResponse.json({
      notifications,
      nonLues,
      total,
    });
  } catch (error) {
    console.error("GET notifications Surveillant :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les notifications." },
      { status: 500 }
    );
  }
}

// PATCH : marquer toutes les notifications comme lues.
export async function PATCH() {
  try {
    const surveillant = await obtenirSurveillant();

    if (!surveillant) {
      return NextResponse.json(
        { message: "Accès réservé au Surveillant." },
        { status: 403 }
      );
    }

    const resultat = await prisma.notification.updateMany({
      where: {
        userId: surveillant.id,
        lue: false,
      },
      data: {
        lue: true,
        lueLe: new Date(),
      },
    });

    return NextResponse.json({
      message: "Toutes les notifications ont été marquées comme lues.",
      nombreModifie: resultat.count,
    });
  } catch (error) {
    console.error("PATCH notifications Surveillant :", error);

    return NextResponse.json(
      { message: "Impossible de mettre à jour les notifications." },
      { status: 500 }
    );
  }
}
