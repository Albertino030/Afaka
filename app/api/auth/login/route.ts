
import { NextResponse } from "next/server";
import { compare } from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { creerSession, SESSION_COOKIE } from "@/lib/auth";

// Rôles autorisés à se connecter.
const ROLES_AUTORISES = [
  "ADMIN",
  "SECRETAIRE",
  "SURVEILLANT",
  "PROFESSEUR",
  "PROVISEUR",
] as const;

export async function POST(request: Request) {
  try {
    // 1. Vérification des données reçues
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
        {
          message:
            "Veuillez saisir un e-mail et un mot de passe valides.",
        },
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

    // 2. Recherche de l'utilisateur dans PostgreSQL
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.actif) {
      return NextResponse.json(
        { message: "E-mail ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    // 3. Vérification du rôle
    if (
      !(ROLES_AUTORISES as readonly string[]).includes(user.role)
    ) {
      return NextResponse.json(
        {
          message: "Ce rôle n'est pas autorisé à se connecter.",
        },
        { status: 403 }
      );
    }

    // 4. Vérification du mot de passe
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

    // 5. Création de la session
    const token = await creerSession({
      id: user.id,
      nom: user.nom,
      prenom: user.prenom,
      role: user.role,
    });

    // 6. Mise à jour de la dernière connexion
    await prisma.user.update({
      where: { id: user.id },
      data: {
        derniereConnexion: new Date(),
      },
    });

    // 7. Création de la réponse
    const response = NextResponse.json({
      message: "Connexion réussie.",
      role: user.role,
    });

    // 8. Création du cookie sécurisé
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });

    return response;

  } catch (error) {
    // Journal technique visible dans Vercel > Journaux d'exécution
    console.error("LOGIN_ERROR:", error);

    if (error instanceof Error) {
      console.error("LOGIN_ERROR_MESSAGE:", error.message);
      console.error("LOGIN_ERROR_STACK:", error.stack);
    }

    return NextResponse.json(
      {
        message:
          "Une erreur est survenue. Vérifiez la configuration du serveur.",
      },
      { status: 500 }
    );
  }
}
