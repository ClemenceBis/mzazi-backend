import nodemailer from "nodemailer";

let transporteur = null;

function config() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  if (!host || !from) return null;
  return {
    from,
    transport: {
      host,
      port,
      secure: String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465,
      auth: user && pass ? { user, pass } : undefined,
    },
  };
}

export function mailerConfigure() {
  return Boolean(config());
}

function obtenirTransporteur() {
  if (transporteur) return transporteur;
  const conf = config();
  if (!conf) return null;
  transporteur = { from: conf.from, send: nodemailer.createTransport(conf.transport) };
  return transporteur;
}

export async function envoyerMail({ to, subject, text, html }) {
  const mailer = obtenirTransporteur();
  if (!mailer) {
    console.warn("[mail] SMTP non configuré - email non envoyé:", subject, "->", to);
    return { envoye: false, raison: "smtp_non_configure" };
  }
  await mailer.send.sendMail({ from: mailer.from, to, subject, text, html });
  return { envoye: true };
}
