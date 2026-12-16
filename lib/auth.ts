import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "afaka_session";

function getSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET absent ou trop court dans .env");
  }

  return new TextEncoder().encode(secret);
}

export type SessionUser = {
  id: string;
  nom: string;
  prenom: string;
  role: string;
};

export async function creerSession(user: {
  id: string;
  nom: string;
  prenom: string;
  role: string;
}) {
  return new SignJWT({
    role: user.role,
    nom: user.nom,
    prenom: user.prenom,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getSecret());
}

export async function verifierSession(
  token: string
): Promise<SessionUser> {
  const { payload } = await jwtVerify(token, getSecret(), {
    algorithms: ["HS256"],
  });

  if (
    !payload.sub ||
    typeof payload.role !== "string" ||
    typeof payload.nom !== "string" ||
    typeof payload.prenom !== "string"
  ) {
    throw new Error("Session invalide");
  }

  return {
    id: payload.sub,
    nom: payload.nom,
    prenom: payload.prenom,
    role: payload.role,
  };
}