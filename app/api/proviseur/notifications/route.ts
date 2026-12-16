
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

async function getProviseur() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  try {
    const session = await verifierSession(token);

    if (session.role !== "PROVISEUR") return null;

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        role: true,
        actif: true,
      },
    });

    if (!user || !user.actif || user.role !== "PROVISEUR") {
      return null;
    }

    return user;
  } catch {
    return null;
  }
}

export async function GET() {
  try {
    const user = await getProviseur();

    if (!user) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    const [notifications, nonLues] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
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
          userId: user.id,
          lue: false,
        },
      }),
    ]);

    return NextResponse.json({
      notifications,
      nonLues,
    });
  } catch (error) {
    console.error("Erreur récupération notifications :", error);

    return NextResponse.json(
      { message: "Impossible de récupérer les notifications." },
      { status: 500 }
    );
  }
}

export async function PATCH() {
  try {
    const user = await getProviseur();

    if (!user) {
      return NextResponse.json(
        { message: "Accès non autorisé." },
        { status: 401 }
      );
    }

    await prisma.notification.updateMany({
      where: {
        userId: user.id,
        lue: false,
      },
      data: {
        lue: true,
        lueLe: new Date(),
      },
    });

    return NextResponse.json({
      message: "Toutes les notifications ont été marquées comme lues.",
    });
  } catch (error) {
    console.error("Erreur mise à jour notifications :", error);

    return NextResponse.json(
      { message: "Impossible de mettre à jour les notifications." },
      { status: 500 }
    );
  }
}
