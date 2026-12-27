import { has, t } from "./i18n";

export type Privilege = "can_read" | "can_write" | "can_update" | "can_delete" | "is_admin";
export interface User extends Record<Privilege, boolean> { id: number; username: string; default_password: boolean; created?: string }
export const session: { user: User | null } = { user: null };
export const can = (p: Privilege) => session.user?.[p] ?? false;

/** Holds the code, not the sentence, so that the message follows the language. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, public params: Record<string, string | number> = {}) { super(code); }
}
export const explain = (e: unknown) => {
  if (!(e instanceof ApiError)) { console.error(e); return t("e.load"); }
  const key = `e.${e.code}`;
  return has(key) ? t(key, e.params) : t("e.load");
};

export async function api<T = void>(path: string, method = "GET", body?: unknown): Promise<T> {
  const text = typeof body === "string";
  let r: Response;
  try {
    r = await fetch(path, { method, ...(body === undefined ? {} : { body: text ? body : JSON.stringify(body), headers: { "Content-Type": text ? "text/csv" : "application/json" } }) });
  } catch { throw new ApiError(0, "offline"); }
  if (r.ok) return r.status === 204 ? (undefined as T) : r.json();
  const problem = await r.json().catch(() => ({}));
  if (problem.code === "signed_out" && session.user) document.dispatchEvent(new Event("signedout"));
  throw new ApiError(r.status, problem.code ?? "load", problem.params);
}
