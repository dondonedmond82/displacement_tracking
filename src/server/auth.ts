import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import type { Db } from "./db";

export type Privilege = "can_read" | "can_write" | "can_update" | "can_delete" | "is_admin";
export interface User extends Record<Privilege, boolean> { id: number; username: string; default_password: boolean }
/** An error meant for the person. The page translates the code. */
export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public params: Record<string, unknown> = {}) { super(message); }
}

const FIELDS = "u.id, u.username, u.default_password, u.can_read, u.can_write, u.can_update, u.can_delete, u.is_admin";
const COST: ScryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((ok, fail) =>
  scrypt(password.normalize("NFKC"), salt, 32, COST, (e, key) => (e ? fail(e) : ok(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}
async function matches(password: string, stored: string) {
  const [salt, key] = stored.split(":").map((h) => Buffer.from(h, "hex"));
  return timingSafeEqual(await derive(password, salt!), key!);
}

/** First start only: creates the administrator, admin / admin unless ADMIN_PASSWORD is set. */
export async function ensureAdmin(db: Db, password = process.env.ADMIN_PASSWORD) {
  const [any] = await db.query("SELECT 1 FROM app_user LIMIT 1");
  if (any) return;
  await db.query(
    `INSERT INTO app_user (username, password_hash, default_password, can_read, can_write, can_update, can_delete, is_admin)
     VALUES ('admin', $1, $2, true, true, true, true, true) ON CONFLICT DO NOTHING`, [await hashPassword(password || "admin"), !password]);
}

const HOURS = 8, COOKIE = "displacement_session";
const digest = (token: string) => createHash("sha256").update(token).digest("hex");
const cookieOf = (req: Request) => req.headers.cookie?.split(";").map((c) => c.trim().split("=")).find(([k]) => k === COOKIE)?.[1];
const cookieOptions = (req: Request) => ({ httpOnly: true, sameSite: "strict" as const, secure: req.secure || process.env.COOKIE_SECURE === "true", path: "/" });

export function createAuth(db: Db) {
  const failures = new Map<string, { count: number; until: number }>();
  const decoy = hashPassword("decoy"); // compared when the user does not exist, so that both cases take the same time

  return {
    async login(req: Request, res: Response) {
      const { username, password } = z.object({ username: z.string().max(100), password: z.string().max(200) }).parse(req.body);
      const key = `${req.ip}|${username.toLowerCase()}`, now = Date.now();
      for (const [k, f] of failures) if (f.until < now) failures.delete(k);
      if ((failures.get(key)?.count ?? 0) >= 10) throw new AppError(429, "too_many", "Too many attempts. Try again in 15 minutes.");
      const [row] = await db.query<User & { password_hash: string }>(`SELECT ${FIELDS}, u.password_hash FROM app_user u WHERE lower(u.username) = lower($1)`, [username]);
      const good = await matches(password, row?.password_hash ?? (await decoy));
      if (!row || !good) {
        failures.set(key, { count: (failures.get(key)?.count ?? 0) + 1, until: now + 15 * 60_000 });
        throw new AppError(401, "bad_login", "Wrong username or password.");
      }
      failures.delete(key);
      const token = randomBytes(32).toString("base64url");
      await db.query("DELETE FROM user_session WHERE expires_at < now()");
      await db.query("INSERT INTO user_session VALUES ($1, $2, now() + $3 * interval '1 hour')", [digest(token), row.id, HOURS]);
      res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: HOURS * 3_600_000 });
      const { password_hash: _, ...user } = row;
      res.json(user);
    },
    async logout(req: Request, res: Response) {
      const token = cookieOf(req);
      if (token) await db.query("DELETE FROM user_session WHERE token_hash = $1", [digest(token)]);
      res.clearCookie(COOKIE, cookieOptions(req)).status(204).end();
    },
    /** Privileges are read from the database on every request, so a change applies at once. */
    requires: (privilege?: Privilege) => async (req: Request, res: Response, next: NextFunction) => {
      const token = cookieOf(req);
      const [user] = token ? await db.query<User>(
        `SELECT ${FIELDS} FROM user_session s JOIN app_user u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`, [digest(token)]) : [];
      if (!user) throw new AppError(401, "signed_out", "Log in first.");
      if (privilege && !user[privilege]) throw new AppError(403, "forbidden", "Your account does not have this privilege.");
      res.locals.user = user;
      next();
    },
    async changeOwnPassword(req: Request, res: Response) {
      const { current, next } = z.object({ current: z.string().max(200), next: z.string().max(200) }).parse(req.body), user = res.locals.user as User;
      const [row] = await db.query<{ password_hash: string }>("SELECT password_hash FROM app_user WHERE id = $1", [user.id]);
      if (!(await matches(current, row!.password_hash))) throw new AppError(422, "bad_current", "The current password is wrong.");
      checkPassword(next);
      await setPassword(db, user.id, next, cookieOf(req));
      res.status(204).end();
    },
  };
}

function checkPassword(password: string) {
  if (password.length < 8) throw new AppError(422, "short_password", "The password needs at least 8 characters.");
}
/** Also ends the user's other sessions. */
async function setPassword(db: Db, id: number, password: string, keepToken?: string) {
  await db.query("UPDATE app_user SET password_hash = $2, default_password = false WHERE id = $1", [id, await hashPassword(password)]);
  await db.query("DELETE FROM user_session WHERE user_id = $1 AND token_hash <> $2", [id, keepToken ? digest(keepToken) : ""]);
}

const rights = z.object({ can_read: z.boolean(), can_write: z.boolean(), can_update: z.boolean(), can_delete: z.boolean(), is_admin: z.boolean() });
function checkRights(r: z.infer<typeof rights>) {
  if (r.is_admin) return { can_read: true, can_write: true, can_update: true, can_delete: true, is_admin: true };
  if (!r.can_read && (r.can_write || r.can_update || r.can_delete)) throw new AppError(422, "read_needed", "Write, update and delete also need read.");
  return r;
}

export const listUsers = (db: Db) => db.query<User>(`SELECT ${FIELDS}, to_char(u.created_at, 'YYYY-MM-DD') AS created FROM app_user u ORDER BY lower(u.username)`);

export async function createUser(db: Db, body: unknown) {
  const b = rights.extend({ username: z.string().trim().max(100), password: z.string().max(200) }).parse(body);
  if (!/^[\p{L}\d._-]{3,40}$/u.test(b.username)) throw new AppError(422, "bad_username", "Use 3 to 40 letters, digits, dots, dashes or underscores.");
  checkPassword(b.password);
  const r = checkRights(b);
  const [row] = await db.query(
    `INSERT INTO app_user (username, password_hash, can_read, can_write, can_update, can_delete, is_admin)
     VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING RETURNING id`,
    [b.username, await hashPassword(b.password), r.can_read, r.can_write, r.can_update, r.can_delete, r.is_admin]);
  if (!row) throw new AppError(409, "name_taken", "This username already exists.");
  return row;
}

export async function updateUser(db: Db, me: User, id: number, body: unknown) {
  const b = rights.partial().extend({ password: z.string().max(200).optional() }).parse(body);
  const [now] = await db.query<User>(`SELECT ${FIELDS} FROM app_user u WHERE u.id = $1`, [id]);
  if (!now) throw new AppError(404, "not_found", "Not found.");
  if (b.password !== undefined) checkPassword(b.password);
  const pick = (k: Privilege) => b[k] ?? now[k];
  const r = checkRights({ can_read: pick("can_read"), can_write: pick("can_write"), can_update: pick("can_update"), can_delete: pick("can_delete"), is_admin: pick("is_admin") });
  // Nobody can remove their own administrator right, so there is always at least one administrator.
  if (id === me.id && !r.is_admin) throw new AppError(422, "own_account", "You cannot remove your own administrator account.");
  await db.query("UPDATE app_user SET can_read = $2, can_write = $3, can_update = $4, can_delete = $5, is_admin = $6 WHERE id = $1",
    [id, r.can_read, r.can_write, r.can_update, r.can_delete, r.is_admin]);
  if (b.password !== undefined) await setPassword(db, id, b.password);
}

export async function deleteUser(db: Db, me: User, id: number) {
  if (id === me.id) throw new AppError(422, "own_account", "You cannot remove your own administrator account.");
  const rows = await db.query("DELETE FROM app_user WHERE id = $1 RETURNING id", [id]);
  if (!rows.length) throw new AppError(404, "not_found", "Not found.");
}
