import nodemailer from "nodemailer";

/**
 * SMTP ile e-posta gönderimi. Ortam değişkenleri:
 *   SMTP_HOST, SMTP_PORT (465 → TLS), SMTP_USER, SMTP_PASS,
 *   SMTP_FROM ("SocketType <noreply@sockettype.com>"), APP_URL
 */
export function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

export function appUrl() {
  return (process.env.APP_URL ?? "https://sockettype.com").replace(/\/+$/, "");
}

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransport() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" }
      : undefined,
  });
  return transporter;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : "&#39;",
  );
}

/** Basit, e-posta istemcileriyle uyumlu şablon. */
function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html lang="tr"><body style="margin:0;background:#f4f3f0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#14161a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:480px;background:#fff;border:1px solid #e4e2dd;border-radius:14px" cellpadding="0" cellspacing="0">
<tr><td style="padding:28px 28px 8px"><p style="margin:0;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#7a7f87">SocketType</p>
<h1 style="margin:10px 0 0;font-size:22px;line-height:1.25">${escapeHtml(title)}</h1></td></tr>
<tr><td style="padding:8px 28px 4px;font-size:15px;line-height:1.6;color:#3a3f47">${body}</td></tr>
${
  cta
    ? `<tr><td style="padding:16px 28px 8px"><a href="${cta.url}" style="display:inline-block;background:#14161a;color:#fff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:10px">${escapeHtml(cta.label)}</a></td></tr>
<tr><td style="padding:4px 28px 0;font-size:12px;color:#9aa0a8;word-break:break-all">Buton çalışmazsa: ${escapeHtml(cta.url)}</td></tr>`
    : ""
}
<tr><td style="padding:20px 28px 28px;font-size:12px;color:#9aa0a8">Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendMail(opts: {
  to: string;
  subject: string;
  title: string;
  html: string;
  text: string;
  cta?: { label: string; url: string };
}) {
  if (!isMailConfigured()) {
    // Geliştirmede bağlantıyı konsola yaz; üretimde çağıran tarafa hata dön
    console.warn(`[mail] SMTP yapılandırılmamış. Kime: ${opts.to} · ${opts.subject}\n${opts.text}`);
    if (process.env.NODE_ENV === "production") {
      throw new Error("E-posta servisi yapılandırılmamış");
    }
    return;
  }
  await getTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: layout(opts.title, opts.html, opts.cta),
  });
}

export async function sendVerificationEmail(to: string, name: string, token: string) {
  const url = `${appUrl()}/eposta-dogrula?token=${encodeURIComponent(token)}`;
  await sendMail({
    to,
    subject: "SocketType · E-posta adresini doğrula",
    title: "E-posta adresini doğrula",
    html: `Merhaba ${escapeHtml(name)},<br>SocketType hesabını etkinleştirmek için aşağıdaki butona dokun. Bağlantı 24 saat geçerlidir.`,
    text: `Merhaba ${name},\nE-posta adresini doğrulamak için: ${url}\nBağlantı 24 saat geçerlidir.`,
    cta: { label: "E-postamı doğrula", url },
  });
}

export async function sendPasswordResetEmail(to: string, name: string, token: string) {
  const url = `${appUrl()}/sifre-sifirla?token=${encodeURIComponent(token)}`;
  await sendMail({
    to,
    subject: "SocketType · Şifre sıfırlama",
    title: "Şifreni sıfırla",
    html: `Merhaba ${escapeHtml(name)},<br>Şifreni sıfırlamak için aşağıdaki butona dokun. Bağlantı 1 saat geçerlidir ve tek kullanımlıktır.`,
    text: `Merhaba ${name},\nŞifreni sıfırlamak için: ${url}\nBağlantı 1 saat geçerlidir.`,
    cta: { label: "Yeni şifre belirle", url },
  });
}

export async function sendAccountDeletedEmail(to: string, name: string) {
  await sendMail({
    to,
    subject: "SocketType · Hesabın silindi",
    title: "Hesabın silindi",
    html: `Merhaba ${escapeHtml(name)},<br>SocketType hesabın ve ona bağlı gönderiler, yorumlar, hikayeler, mesajlar ve araç bilgileri kalıcı olarak silindi.`,
    text: `Merhaba ${name},\nSocketType hesabın ve ona bağlı tüm veriler kalıcı olarak silindi.`,
  });
}
