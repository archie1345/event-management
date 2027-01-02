import { createHmac } from "node:crypto";
import { cache } from "react";
import { contingents, db, users } from "@/db";
import { and, eq } from "drizzle-orm";
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type UserRole = typeof users.$inferSelect.role;

export interface SessionPayload {
  userId: string;
  name: string;
  email: string | null;
  role: UserRole;
  contingentId?: string;
  impersonatorId?: string;
  impersonationExpiresAt?: number;
}

const SESSION_COOKIE_NAME = "tkd_session";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET wajib diatur.");
  return new TextEncoder().encode(secret);
}

function sessionVersion(passwordHash: string) {
  return createHmac("sha256", getSecretKey())
    .update(passwordHash)
    .digest("base64url");
}

export async function createSessionCookie(
  payload: SessionPayload,
  passwordHash: string,
  remember = true,
  impersonatorPasswordHash?: string,
) {
  if (payload.impersonatorId && !impersonatorPasswordHash)
    throw new Error("Sesi penyamaran tidak valid.");
  const token = await new SignJWT({
    ...payload,
    version: sessionVersion(passwordHash),
    impersonatorVersion: impersonatorPasswordHash
      ? sessionVersion(impersonatorPasswordHash)
      : undefined,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(
      payload.impersonatorId ? (payload.impersonationExpiresAt ?? "30m") : "7d",
    )
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: remember ? 60 * 60 * 24 * 7 : undefined,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const [current] = await db
      .select({
        role: users.role,
        suspended: users.suspended,
        email: users.email,
        name: users.name,
        passwordHash: users.passwordHash,
      })
      .from(users)
      .where(eq(users.id, String(payload.userId)));
    if (
      !current ||
      current.suspended ||
      current.role !== payload.role ||
      current.email !== payload.email ||
      payload.version !== sessionVersion(current.passwordHash)
    )
      return null;
    const impersonatorId =
      typeof payload.impersonatorId === "string"
        ? payload.impersonatorId
        : undefined;
    if (impersonatorId) {
      const [admin] = await db
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(
          and(
            eq(users.id, impersonatorId),
            eq(users.role, "ADMIN"),
            eq(users.suspended, false),
          ),
        );
      if (
        !admin ||
        payload.impersonatorVersion !== sessionVersion(admin.passwordHash)
      )
        return null;
    }
    const [team] =
      current.role === "KONTINGEN" && typeof payload.contingentId === "string"
        ? await db
            .select({ id: contingents.id })
            .from(contingents)
            .where(
              and(
                eq(contingents.id, payload.contingentId),
                eq(contingents.ownerUserId, String(payload.userId)),
              ),
            )
        : [];
    return {
      userId: String(payload.userId),
      name: current.name,
      email: current.email,
      role: current.role,
      contingentId: team?.id,
      impersonatorId,
      impersonationExpiresAt: impersonatorId ? payload.exp : undefined,
    };
  } catch {
    return null;
  }
});

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireStaffSession(
  allowedRoles?: UserRole[],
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
