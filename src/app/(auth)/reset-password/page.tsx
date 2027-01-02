import { redirect } from "next/navigation";
import { PasswordForm } from "../_components/password-form";

export const metadata = { referrer: "no-referrer" } as const;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !/^[\da-f]{64}$/.test(token)) redirect("/forgot-password");
  return <PasswordForm token={token} />;
}
