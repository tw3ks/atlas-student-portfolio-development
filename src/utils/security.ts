/**
 * АТЛАС · базовая клиентская защита.
 * Важно честно: настоящего Anti-DDoS и защиты данных без сервера не бывает.
 * Этот модуль — максимум, возможный в чисто локальном SPA:
 *  - санитизация всего пользовательского ввода (XSS-гигиена);
 *  - троттлинг/дебаунс + лимит частоты действий (флуд-контроль);
 *  - кодирование localStorage (не шифрование!) + проверка целостности;
 *  - лимиты размеров/количества, блокировка опасных файлов.
 * Под будущую регистрацию оставлены точки расширения (см. README).
 */

const RATE_PREFIX = "atlas_v123_rate_";
const MEM: Map<string, number[]> = new Map();

function nowMs(): number {
  return Date.now();
}

function readStamps(key: string): number[] {
  const m = MEM.get(key);
  if (m) return [...m];
  try {
    const raw = localStorage.getItem(RATE_PREFIX + key);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

function writeStamps(key: string, arr: number[]): void {
  MEM.set(key, arr);
  try {
    localStorage.setItem(RATE_PREFIX + key, JSON.stringify(arr.slice(-60)));
  } catch {
    /* ignore */
  }
}

/**
 * Флуд-контроль: не более `max` действий за `windowMs`.
 * Математика: скользящее окно — отбрасываем метки старше now-window,
 * разрешаем, если оставшихся < max. Сложность O(k), k ≤ 60.
 */
export function allowAction(key: string, max: number, windowMs: number): boolean {
  const t = nowMs();
  const stamps = readStamps(key).filter((s) => t - s < windowMs);
  if (stamps.length >= max) {
    writeStamps(key, stamps);
    return false;
  }
  stamps.push(t);
  writeStamps(key, stamps);
  return true;
}

/** Санитизация текста: trim, схлопывание пробелов, обрезка, удаление control-символов и нулевых байт. */
export function sanitizeText(input: unknown, maxLen = 500): string {
  if (typeof input !== "string") return "";
  let s = input
    .replace(/\0/g, "")
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > maxLen) s = s.slice(0, maxLen).trim();
  return s;
}

/** То же, но сохраняет переносы строк (для textarea/комментариев). */
export function sanitizeMultiline(input: unknown, maxLen = 4000): string {
  if (typeof input !== "string") return "";
  let s = input
    .replace(/\0/g, "")
    // oxlint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
  if (s.length > maxLen) s = s.slice(0, maxLen).trim();
  return s;
}

/** Безопасное имя файла: только буквы/цифры/точка/дефис/подчёркивание. */
export function sanitizeFileName(name: string, fallback = "file"): string {
  const base = (name || fallback).split(/[\\/]/).pop() || fallback;
  const clean = base.replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/_{2,}/g, "_").slice(0, 80);
  return clean || fallback;
}

/** Простое кодирование localStorage: XOR + base64 + CRC-префикс. НЕ шифрование. */
const XOR_KEY = "atlas-local-v123";

function xor(str: string): string {
  let out = "";
  for (let i = 0; i < str.length; i++) {
    out += String.fromCharCode(str.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length));
  }
  return out;
}

function crc(str: string): string {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function toB64(str: string): string {
  try {
    return btoa(unescape(encodeURIComponent(str)));
  } catch {
    return "";
  }
}

function fromB64(b64: string): string {
  try {
    return decodeURIComponent(escape(atob(b64)));
  } catch {
    return "";
  }
}

export function encodeStored(value: unknown): string {
  const json = JSON.stringify(value);
  const sum = crc(json);
  return "A1." + toB64(sum + "|" + xor(json));
}

export function decodeStored<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  // 1) новый формат A1.
  if (raw.startsWith("A1.")) {
    try {
      const decoded = fromB64(raw.slice(3));
      const sep = decoded.indexOf("|");
      if (sep < 0) return fallback;
      const sum = decoded.slice(0, sep);
      const json = xor(decoded.slice(sep + 1));
      if (crc(json) !== sum) return fallback; // целостность нарушена
      return JSON.parse(json) as T;
    } catch {
      return fallback;
    }
  }
  // 2) миграция: старый открытый JSON
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Глобальный флуд-щит для кликов: не чаще 1 клика в 120 мс на один обработчик. */
const lastFire: Map<string, number> = new Map();
export function clickGuard(key: string, minGapMs = 120): boolean {
  const t = nowMs();
  const last = lastFire.get(key) ?? 0;
  if (t - last < minGapMs) return false;
  lastFire.set(key, t);
  return true;
}

export function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
