import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN_VERIFIKASI"
  | "PETUGAS_TIMBANG"
  | "OPERATOR"
  | "KONTINGEN";

export interface SessionPayload {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  contingentId?: string;
}

const SESSION_COOKIE_NAME = "tkd_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ??
    "ganti-dengan-random-secret-minimal-32-karakter-2026";
  return new TextEncoder().encode(secret);
}

export async function createSessionCookie(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: String(payload.userId),
      name: String(payload.name),
      email: String(payload.email),
      role: payload.role as UserRole,
      contingentId: payload.contingentId
        ? String(payload.contingentId)
        : undefined,
    };
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireStaffSession(
  allowedRoles?: UserRole[]
): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role === "KONTINGEN") {
    redirect("/dashboard");
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    redirect("/admin");
  }
  return session;
}
