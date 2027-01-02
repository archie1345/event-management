import nodemailer from "nodemailer";

export function resetMailer() {
  const user = process.env.GMAIL_SMTP_USER;
  const pass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s/g, "");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!user || !pass || !baseUrl) return null;

  const link = new URL("/reset-password", baseUrl);
  if (!["http:", "https:"].includes(link.protocol)) return null;

  const transport = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  return async (recipient: string, token: string) => {
    link.searchParams.set("token", token);
    await transport.sendMail({
      from: { name: "Joonbi", address: user },
      to: recipient,
      subject: "Atur ulang kata sandi Joonbi",
      text: `Buka tautan ini untuk mengatur ulang kata sandi Joonbi. Tautan berlaku 30 menit dan hanya dapat digunakan sekali.\n\n${link}\n\nJika Anda tidak meminta tautan ini, abaikan email ini.`,
    });
  };
}
