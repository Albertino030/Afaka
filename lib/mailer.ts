
import nodemailer from "nodemailer";

type AnnonceEmail = {
  destinataire: string;
  nomDestinataire: string;
  titre: string;
  contenu: string;
};

function echapperHTML(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function creerTransporteur() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    throw new Error("Configuration SMTP incomplète dans .env.");
  }

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 465),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user, pass },
  });
}

export async function envoyerAnnonceEmail({
  destinataire,
  nomDestinataire,
  titre,
  contenu,
}: AnnonceEmail) {
  const transporteur = creerTransporteur();

  const titreHTML = echapperHTML(titre);
  const contenuHTML = echapperHTML(contenu).replace(/\n/g, "<br>");

  return transporteur.sendMail({
    from: `"${process.env.SMTP_FROM_NAME || "AFAKA"}" <${process.env.SMTP_USER}>`,
    to: destinataire,
    subject: `[AFAKA] ${titre}`,
    text: `Bonjour ${nomDestinataire},\n\n${titre}\n\n${contenu}\n\nAFAKA`,
    html: `
      <!DOCTYPE html>
      <html lang="fr">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
        </head>
        <body style="margin:0;padding:25px;background:#f1f5f9;font-family:Arial,sans-serif;">
          <div style="max-width:600px;margin:auto;background:white;border-radius:12px;overflow:hidden;">
            <div style="padding:25px;background:#0f172a;color:white;text-align:center;">
              <h1 style="margin:0;">AFAKA</h1>
              <p style="margin-bottom:0;">Annonce officielle</p>
            </div>
            <div style="padding:30px;color:#334155;">
              <p>Bonjour ${echapperHTML(nomDestinataire)},</p>
              <h2 style="color:#0f172a;">${titreHTML}</h2>
              <p style="line-height:1.8;">${contenuHTML}</p>
              <hr style="border:0;border-top:1px solid #e2e8f0;margin:25px 0;">
              <p style="font-size:12px;color:#64748b;">
                Ce message est une annonce officielle de l'établissement AFAKA.
              </p>
            </div>
          </div>
        </body>
      </html>
    `,
  });
}
