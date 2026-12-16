
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { verifierSession, SESSION_COOKIE } from "@/lib/auth";

type Context = {
  params: Promise<{ id: string }>;
};

async function obtenirAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) return null;

  const session = await verifierSession(token);
  if (!session?.id) return null;

  const admin = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      role: true,
      actif: true,
    },
  });

  if (!admin || !admin.actif || admin.role !== "ADMIN") {
    return null;
  }

  return admin;
}

// PATCH : marquer une notification précise comme lue.
export async function PATCH(
  request: Request,
  context: Context
) {
  try {
    const admin = await obtenirAdmin();

    if (!admin) {
      return NextResponse.json(
        { message: "Accès réservé à l'Administrateur." },
        { status: 403 }
      );
    }

    const { id } = await context.params;

    const notification = await prisma.notification.findFirst({
      where: {
        id,
        userId: admin.id,
      },
    });

    if (!notification) {
      return NextResponse.json(
        { message: "Notification introuvable." },
        { status: 404 }
      );
    }

    const notificationModifiee = await prisma.notification.update({
      where: { id },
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
    console.error("PATCH notification Admin :", error);

    return NextResponse.json(
      { message: "Impossible de modifier cette notification." },
      { status: 500 }
    );
  }
}
