import type { Chance, Diploma, NoteItem } from "../types";
import { decodeStored, encodeStored } from "./security";

export const LS_KEYS = {
  diplomas: "atlas_v1_diplomas",
  notes: "atlas_v1_notes",
  trash: "atlas_v1_trash",
  profile: "atlas_v1_profile",
  favs: "atlas_v1_favs",
  seeded: "atlas_v1_seeded_123",
  resume: "atlas_v1_resume",
} as const;

export const DAY_MS = 86_400_000;

/* ---------- id ---------- */
export function uid(prefix = "id"): string {
  const t = Date.now().toString(36);
  const r1 = Math.floor(Math.random() * 0xffffffff).toString(36);
  const r2 = Math.floor(Math.random() * 0xffff).toString(36);
  return `${prefix}_${t}_${r1}${r2}`;
}

/* ---------- storage (закодированный, с миграцией старого JSON) ---------- */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return decodeStored<T>(raw, fallback);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, encodeStored(value));
  } catch {
    /* quota exceeded — ignore, UI will still work in memory */
  }
}

/* ---------- места ---------- */
export function placeLabel(place: Diploma["place"]): string {
  if (place === "participant") return "Участник";
  return String(place);
}

export function placeKind(place: Diploma["place"]): "gold" | "silver" | "bronze" | "neutral" | "participant" {
  if (place === "participant") return "participant";
  if (place === 1) return "gold";
  if (place === 2) return "silver";
  if (place === 3) return "bronze";
  return "neutral";
}

export function placeStatusText(place: Diploma["place"]): string {
  if (place === "participant") return "Участник";
  if (place === 1) return "Победитель";
  if (place === 2 || place === 3) return "Призёр";
  return "Результат";
}

export function placeColor(place: Diploma["place"]): string {
  const k = placeKind(place);
  if (k === "gold") return "#B8860B";
  if (k === "silver") return "#7E8A99";
  if (k === "bronze") return "#A06A2C";
  if (k === "participant") return "#9A958B";
  return "#3E3B35";
}

/* ---------- даты: точная календарная математика ---------- */
function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function parseLocalDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  if (!Number.isInteger(y) || !Number.isInteger(mo) || !Number.isInteger(d)) return null;
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  try {
    const d = parseLocalDate(iso.slice(0, 10)) ?? new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return iso;
  }
}

/**
 * Целое число календарных дней до даты (0 = сегодня, 1 = завтра, −1 = вчера).
 * Математика: diff = round((startOfDay(target) − startOfDay(today)) / DAY_MS).
 */
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const target = parseLocalDate(iso.slice(0, 10));
  if (!target) return null;
  const diff = Math.round((startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / DAY_MS);
  return Number.isFinite(diff) ? diff : null;
}

/* ---------- шансы: сравнение СУММ за 3 предмета ---------- */
export function userScores(values: (number | null | undefined)[]): number[] {
  return values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)).map((v) => Math.min(100, Math.max(0, Math.round(v))));
}

/** Сумма пользователя, приведённая к трём предметам: total3 = round(avg × 3). */
export function userTotal3(scores: (number | null | undefined)[]): number | null {
  const clean = userScores(scores);
  if (clean.length === 0) return null;
  const avg = clean.reduce((a, b) => a + b, 0) / clean.length;
  return Math.round(avg * 3);
}

/** Средний балл одного предмета (0–100), для подписей. */
export function userAvg1(scores: (number | null | undefined)[]): number | null {
  const clean = userScores(scores);
  if (clean.length === 0) return null;
  return Math.round(clean.reduce((a, b) => a + b, 0) / clean.length);
}

/**
 * diff = total3 − passing (обе величины — суммы трёх ЕГЭ, 0–300).
 * high: diff ≥ +8 · mid: −12 ≤ diff < +8 · low: diff < −12.
 */
export function calcChance(userTotal: number | null, passing: number): Chance {
  if (userTotal == null || !Number.isFinite(userTotal) || !Number.isFinite(passing)) return "nodata";
  const diff = Math.round(userTotal) - Math.round(passing);
  if (diff >= 8) return "high";
  if (diff >= -12) return "mid";
  return "low";
}

export function chanceText(c: Chance): string {
  if (c === "high") return "Высокая вероятность";
  if (c === "mid") return "Средняя вероятность";
  if (c === "low") return "Низкая вероятность";
  return "Недостаточно данных";
}

/* ---------- чек-листы ---------- */
export function checklistProgress(n: NoteItem): { done: number; total: number; pct: number } {
  let done = 0;
  let total = 0;
  for (const it of n.checklist) {
    total += 1;
    if (it.done) done += 1;
    for (const s of it.subs) {
      total += 1;
      if (s.done) done += 1;
    }
  }
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return { done, total, pct };
}

/** Русская плюрализация: forms = [одна, две, пять]. */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(Math.trunc(n)) % 100;
  const d = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (d > 1 && d < 5) return forms[1];
  if (d === 1) return forms[0];
  return forms[2];
}

export function exportNoteTxt(n: NoteItem): string {
  const lines: string[] = [];
  lines.push(n.title);
  lines.push(`Тип: ${n.type} · Предмет: ${n.subject || "—"} · Теги: ${n.tags.join(", ") || "—"}`);
  if (n.dueDate) lines.push(`Срок: ${n.dueDate}`);
  lines.push("");
  lines.push(n.text || "(без текста)");
  lines.push("");
  if (n.checklist.length) {
    lines.push("Пункты:");
    n.checklist.forEach((c, i) => {
      lines.push(`${c.done ? "[x]" : "[ ]"} ${i + 1}. ${c.text}`);
      c.subs.forEach((s) => lines.push(`   ${s.done ? "[x]" : "[ ]"} – ${s.text}`));
    });
  }
  if (n.type === "mock") {
    lines.push("");
    lines.push(`Балл: ${n.mockScore ?? "—"} / ${n.mockMax ?? 100}, цель ${n.mockTarget ?? "—"}`);
    if (n.mockErrors) lines.push(`Ошибки: ${n.mockErrors}`);
  }
  return lines.join("\n");
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 800);
}

export const EASE = [0.22, 1, 0.36, 1] as const;

/* ---------- perf-примитивы (дебаунс/троттлинг для оптимизации) ---------- */
export function debounce<T extends (...args: never[]) => void>(fn: T, waitMs: number): (...args: Parameters<T>) => void {
  let t: number | undefined;
  return (...args: Parameters<T>) => {
    window.clearTimeout(t);
    t = window.setTimeout(() => fn(...args), waitMs);
  };
}

export function throttleRaf(fn: () => void): () => void {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      fn();
    });
  };
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("read"));
    r.readAsDataURL(file);
  });
}

export function validateImage(file: File): string | null {
  const ok = ["image/jpeg", "image/png", "image/webp"];
  if (!ok.includes(file.type) && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    return "Подойдут JPG, PNG или WebP.";
  }
  if (file.size > 10 * 1024 * 1024) return "Файл больше 10 МБ. Выбери изображение поменьше.";
  return null;
}
