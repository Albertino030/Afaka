import { NextResponse } from "next/server";
import { compare } from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { creerSession, SESSION_COOKIE } from "@/lib/auth";

// PROVISEUR est conservé temporairement pour l'ancien compte
// déjà présent dans la base de données.
const ROLES_AUTORISES = [
  "ADMIN",
  "SECRETAIRE",
  "SURVEILLANT",
  "PROFESSEUR",
  "PROVISEUR",
] as const;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("email" in body) ||
      !("password" in body) ||
      typeof body.email !== "string" ||
      typeof body.password !== "string" ||
      body.email.length > 191 ||
      body.password.length > 200
    ) {
      return NextResponse.json(
        { message: "Veuillez saisir un e-mail et un mot de passe valides." },
        { status: 400 }
      );
    }

    const email = body.email.trim().toLowerCase();
    const password = body.password;

    if (!email || !password) {
      return NextResponse.json(
        { message: "Veuillez remplir tous les champs." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.actif) {
      return NextResponse.json(
        { message: "E-mail ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    if (
      !(ROLES_AUTORISES as readonly string[]).includes(user.role)
    ) {
      return NextResponse.json(
        { message: "Ce rôle n'est pas autorisé à se connecter." },
        { status: 403 }
      );
    }

    const motDePasseValide = await compare(
      password,
      user.passwordHash
    );

    if (!motDePasseValide) {
      return NextResponse.json(
        { message: "E-mail ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    const token = await creerSession({
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      role: user.role,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { derniereConnexion: new Date() },
    });

    const response = NextResponse.json({
      message: "Connexion réussie.",
      role: user.role,
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch (error) {
    console.error("Erreur de connexion :", error);

    return NextResponse.json(
      {
        message:
          "Une erreur est survenue. Vérifiez la configuration du serveur.",
      },
      { status: 500 }
    );
  }
}