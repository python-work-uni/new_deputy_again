import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "./errors";
import { getSessionUser, SESSION_COOKIE, type SessionUser } from "./session";

export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = await getSessionToken();
  return getSessionUser(token);
}

export async function requirePageUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireManagerPage(): Promise<SessionUser> {
  const user = await requirePageUser();
  if (user.role !== "manager") redirect("/home");
  return user;
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new ApiError(401, "Authentication required");
  return user;
}

export async function requireApiManager(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (user.role !== "manager") throw new ApiError(403, "Forbidden");
  return user;
}
