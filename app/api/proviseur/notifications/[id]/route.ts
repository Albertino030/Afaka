
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, verifierSession } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  { params }: Context
) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Session absente." },
        { status: 401 }
      );
    }

    const session = await verifierSession(token);

    if (session.role !== "PROVISEUR") {
      return NextResponse.json(
        { message: "Accès interdit." },
        { status: 403 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        role: true,
        actif: true,
      },
    });

    if (!user || !user.actif || user.role !== "PROVISEUR") {
      return NextResponse.json(
        { message: "Compte non autorisé." },
        { status: 403 }
      );
    }

    const { id } = await params;

    const notification = await prisma.notification.findFirst({
      where: {
        id,
        userId: user.id,
      },
      select: {
        id: true,
        lue: true,
      },
    });

    if (!notification) {
      return NextResponse.json(
        { message: "Notification introuvable." },
        { status: 404 }
      );
    }

    if (!notification.lue) {
      await prisma.notification.update({
        where: { id: notification.id },
        data: {
          lue: true,
          lueLe: new Date(),
        },
      });
    }

    return NextResponse.json({
      message: "Notification marquée comme lue.",
    });
  } catch (error) {
    console.error("Erreur notification :", error);

    return NextResponse.json(
      { message: "Une erreur est survenue." },
      { status: 500 }
    );
  }
}
