import { allowAction, sanitizeText } from "./security";

/**
 * Локальная авторизация для АТЛАСА.
 *
 * Как и все данные проекта, аккаунты живут только в localStorage этого
 * браузера: пароли не хранятся открытым текстом — к каждому паролю
 * подмешивается персональная соль, и сохраняется SHA-256-хэш.
 * Ничего никуда не отправляется.
 */
export const AUTH_LS = {
  users: "atlas_v1_auth_users",
  session: "atlas_v1_auth_session",
} as const;

export type AuthUser = {
  email: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: number;
};

export type AuthSession = {
  email: string;
  name: string;
  since: number;
};

export type AuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; error: string };

/* ---------- хранилище ---------- */

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* приватный режим — молча пропускаем */
  }
}

/* ---------- криптография ---------- */

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  if (typeof crypto !== "undefined" && crypto.subtle?.digest) {
    const digest = await crypto.subtle.digest("SHA-256", data);
    return toHex(new Uint8Array(digest));
  }
  // запасной вариант, если subtle недоступен (небезопасный контекст)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const b of data) {
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 + b, 0x85ebca6b) ^ (h2 >>> 13)) >>> 0;
  }
  return `fb${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return toHex(bytes);
}

/* ---------- валидация ---------- */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(value: string): string | null {
  const v = value.trim().toLowerCase();
  if (!v) return "Укажи email";
  if (!EMAIL_RE.test(v)) return "Проверь формат email";
  if (v.length > 120) return "Email слишком длинный";
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) return "Введи пароль";
  if (value.length < 6) return "Пароль — минимум 6 символов";
  if (value.length > 128) return "Пароль слишком длинный";
  return null;
}

export function validateName(value: string): string | null {
  const v = sanitizeText(value, 40);
  if (!v) return "Укажи имя";
  if (v.length < 2) return "Имя — минимум 2 символа";
  return null;
}

/* ---------- сессия ---------- */

export function getSession(): AuthSession | null {
  const s = readJson<AuthSession | null>(AUTH_LS.session, null);
  if (s && typeof s.email === "string" && typeof s.name === "string") return s;
  return null;
}

export function logout(): void {
  try {
    localStorage.removeItem(AUTH_LS.session);
  } catch {
    /* noop */
  }
}

/* ---------- операции ---------- */

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  if (!allowAction("auth-register", 6, 60_000)) {
    return { ok: false, error: "Слишком много попыток. Подожди минуту." };
  }
  const name = sanitizeText(input.name, 40);
  const email = input.email.trim().toLowerCase();

  const nameError = validateName(name);
  if (nameError) return { ok: false, error: nameError };
  const emailError = validateEmail(email);
  if (emailError) return { ok: false, error: emailError };
  const passError = validatePassword(input.password);
  if (passError) return { ok: false, error: passError };

  const users = readJson<AuthUser[]>(AUTH_LS.users, []);
  if (users.some((u) => u.email === email)) {
    return { ok: false, error: "Аккаунт с таким email уже существует" };
  }

  const salt = randomSalt();
  const hash = await sha256Hex(`${salt}:${input.password}`);
  const user: AuthUser = { email, name, salt, hash, createdAt: Date.now() };
  writeJson(AUTH_LS.users, [...users, user].slice(-50));

  const session: AuthSession = { email, name, since: Date.now() };
  writeJson(AUTH_LS.session, session);
  return { ok: true, session };
}

export async function login(emailRaw: string, password: string): Promise<AuthResult> {
  if (!allowAction("auth-login", 8, 60_000)) {
    return { ok: false, error: "Слишком много попыток. Подожди минуту." };
  }
  const email = emailRaw.trim().toLowerCase();
  const emailError = validateEmail(email);
  if (emailError) return { ok: false, error: emailError };
  if (!password) return { ok: false, error: "Введи пароль" };

  const users = readJson<AuthUser[]>(AUTH_LS.users, []);
  const user = users.find((u) => u.email === email);
  const hash = await sha256Hex(`${user ? user.salt : "atlas-anon"}:${password}`);
  if (!user || hash !== user.hash) {
    return { ok: false, error: "Неверный email или пароль" };
  }

  const session: AuthSession = { email: user.email, name: user.name, since: Date.now() };
  writeJson(AUTH_LS.session, session);
  return { ok: true, session };
}
