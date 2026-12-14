import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Archive,
  Bell,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Flag,
  FlaskConical,
  GraduationCap,
  NotebookPen,
  Plus,
  Repeat,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { UNIVERSITIES } from "../data/universities";
import { SUBJECTS } from "../data/subjects";
import type { AtlasStore } from "../hooks/useAtlas";
import type { ChecklistItem, NoteItem, NoteType } from "../types";
import { EASE, checklistProgress, daysUntil, downloadText, exportNoteTxt, formatDate, uid } from "../utils/atlas";
import { allowAction, sanitizeMultiline, sanitizeText } from "../utils/security";

type Filter = "all" | "active" | "done" | "goal" | "mock" | "plan" | "soon" | "overdue" | "archived" | "trash";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "active", label: "Активные" },
  { id: "done", label: "Выполненные" },
  { id: "goal", label: "Цели" },
  { id: "mock", label: "Пробники" },
  { id: "plan", label: "Планы" },
  { id: "soon", label: "Скоро срок" },
  { id: "overdue", label: "Просрочено" },
];

const TYPE_META: Record<NoteType, { label: string; icon: typeof FileText; color: string }> = {
  note: { label: "Заметка", icon: FileText, color: "#5C574D" },
  task: { label: "Задача", icon: CheckCircle2, color: "#6E5516" },
  goal: { label: "Цель", icon: Target, color: "#B8860B" },
  mock: { label: "Пробник", icon: FlaskConical, color: "#7A6A2E" },
  plan: { label: "План", icon: GraduationCap, color: "#8C6D1F" },
  olympiad: { label: "Олимпиада", icon: Flag, color: "#A06A2C" },
};

const TEMPLATES: { name: string; type: NoteType; title: string; text: string }[] = [
  { name: "Цель недели", type: "goal", title: "Цель недели: …", text: "1–3 маленькие задачи:\n— \n— \nКритерий готовности: …" },
  { name: "Пробник ЕГЭ", type: "mock", title: "Пробник по … №…", text: "Что получилось хорошо:\nЧто посыпалось:\nСледующий шаг:" },
  { name: "План поступления", type: "plan", title: "План поступления: …", text: "Вуз:\nНаправление:\nЕГЭ:\nДедлайны:\nШаги:" },
  { name: "Разбор ошибок", type: "task", title: "Разобрать ошибки: …", text: "Задачи с ошибками:\nШаблоны для запоминания:" },
];

function emptyNote(type: NoteType): NoteItem {
  return {
    id: uid("note"),
    type,
    title: "",
    text: "",
    subject: type === "mock" ? "Математика" : "",
    tags: [],
    checklist: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    dueDate: null,
    done: false,
    archived: false,
    mockScore: type === "mock" ? null : undefined,
    mockMax: type === "mock" ? 100 : undefined,
    mockTarget: type === "mock" ? 80 : undefined,
    mockKind: type === "mock" ? "Полный пробник" : undefined,
    mockErrors: "",
    repeat: "none",
  };
}

function ChecklistEditor({ items, onChange }: { items: ChecklistItem[]; onChange: (v: ChecklistItem[]) => void }) {
  const [draft, setDraft] = useState("");
  const toggle = (id: string, sub?: string) => {
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        if (!sub) return { ...it, done: !it.done };
        return { ...it, subs: it.subs.map((s) => (s.id === sub ? { ...s, done: !s.done } : s)) };
      })
    );
  };
  const move = (idx: number, d: number) => {
    const n = [...items];
    const j = idx + d;
    if (j < 0 || j >= n.length) return;
    [n[idx], n[j]] = [n[j], n[idx]];
    onChange(n);
  };
  return (
    <div className="space-y-2">
      {items.map((it, idx) => (
        <div key={it.id} className="rounded-[12px] bg-[#F8F6F0] p-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => toggle(it.id)}
              aria-label={it.done ? "Вернуть пункт" : "Выполнить пункт"}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] font-bold transition ${it.done ? "bg-[#B8860B] text-white" : "bg-white text-[#B8860B] shadow-[0_2px_8px_rgba(35,33,29,0.15)]"}`}
            >
              {it.done ? "✓" : ""}
            </button>
            <input
              value={it.text}
              onChange={(e) => onChange(items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
              className={`w-full bg-transparent text-[13.5px] font-semibold outline-none ${it.done ? "text-[#A39D90] line-through" : "text-[#23211D]"}`}
              placeholder="Пункт…"
              aria-label="Текст пункта"
            />
            <button onClick={() => move(idx, -1)} className="px-1 text-[#A39D90] hover:text-[#6E5516]" aria-label="Выше">↑</button>
            <button onClick={() => move(idx, 1)} className="px-1 text-[#A39D90] hover:text-[#6E5516]" aria-label="Ниже">↓</button>
            <button onClick={() => onChange(items.filter((x) => x.id !== it.id))} className="px-1 text-[#A39D90] hover:text-[#9A5B1E]" aria-label="Удалить пункт">×</button>
          </div>
          <div className="ml-7 mt-1.5 space-y-1">
            {it.subs.map((s) => (
              <div key={s.id} className="flex items-center gap-2">
                <button
                  onClick={() => toggle(it.id, s.id)}
                  className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${s.done ? "bg-[#B8860B] text-white" : "bg-white text-[#B8860B] shadow"}`}
                  aria-label="Подпункт выполнен"
                >
                  {s.done ? "✓" : ""}
                </button>
                <input
                  value={s.text}
                  onChange={(e) =>
                    onChange(items.map((x) => (x.id === it.id ? { ...x, subs: x.subs.map((q) => (q.id === s.id ? { ...q, text: e.target.value } : q)) } : x)))
                  }
                  className={`w-full bg-transparent text-[12.5px] outline-none ${s.done ? "text-[#A39D90] line-through" : "text-[#3E3B35]"}`}
                  placeholder="Подпункт…"
                  aria-label="Текст подпункта"
                />
                <button onClick={() => onChange(items.map((x) => (x.id === it.id ? { ...x, subs: x.subs.filter((q) => q.id !== s.id) } : x)))} className="text-[#A39D90] hover:text-[#9A5B1E]" aria-label="Удалить подпункт">×</button>
              </div>
            ))}
            <button
              onClick={() => onChange(items.map((x) => (x.id === it.id ? { ...x, subs: [...x.subs, { id: uid("s"), text: "", done: false }] } : x)))}
              className="text-[12px] font-bold text-[#8C6D1F] hover:underline"
            >
              + подпункт
            </button>
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && draft.trim()) {
              onChange([...items, { id: uid("c"), text: draft.trim(), done: false, subs: [] }]);
              setDraft("");
            }
          }}
          placeholder="Новый пункт + Enter…"
          className="input-atlas !py-2.5 !text-[13px]"
          aria-label="Новый пункт"
        />
        <button
          className="btn-soft !px-4 !py-2.5 !text-[13px]"
          onClick={() => {
            if (!draft.trim()) return;
            onChange([...items, { id: uid("c"), text: draft.trim(), done: false, subs: [] }]);
            setDraft("");
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}

export default function Notes({ store, onToast }: { store: AtlasStore; onToast: (t: string) => void }) {
  const { notes, setNotes, trash, setTrash } = store;
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"updated" | "due" | "progress">("updated");
  const [editing, setEditing] = useState<NoteItem | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [mockSubject, setMockSubject] = useState("Все предметы");
  const reduce = useReducedMotion();

  const live = notes.filter((n) => !n.archived);
  const archived = notes.filter((n) => n.archived);

  const filtered = useMemo(() => {
    let arr = filter === "trash" ? [...trash] : filter === "archived" ? [...archived] : [...live];
    if (filter === "active") arr = arr.filter((n) => !n.done);
    if (filter === "done") arr = arr.filter((n) => n.done);
    if (filter === "goal") arr = arr.filter((n) => n.type === "goal" || n.type === "olympiad");
    if (filter === "mock") arr = arr.filter((n) => n.type === "mock");
    if (filter === "plan") arr = arr.filter((n) => n.type === "plan");
    if (filter === "soon")
      arr = arr.filter((n) => {
        const d = daysUntil(n.dueDate);
        return d != null && d >= 0 && d <= 7 && !n.done;
      });
    if (filter === "overdue")
      arr = arr.filter((n) => {
        const d = daysUntil(n.dueDate);
        return d != null && d < 0 && !n.done;
      });
    if (q.trim()) {
      const s = q.toLowerCase();
      arr = arr.filter((n) => `${n.title} ${n.text} ${n.subject} ${n.tags.join(" ")}`.toLowerCase().includes(s));
    }
    if (sort === "updated") arr.sort((a, b) => b.updatedAt - a.updatedAt);
    if (sort === "due") arr.sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
    if (sort === "progress")
      arr.sort((a, b) => {
        const pa = checklistProgress(a);
        const pb = checklistProgress(b);
        const ra = pa.total ? pa.done / pa.total : 0;
        const rb = pb.total ? pb.done / pb.total : 0;
        return rb - ra;
      });
    // активные цели вверху
    arr.sort((a, b) => {
      const ag = a.type === "goal" && !a.done ? 0 : 1;
      const bg = b.type === "goal" && !b.done ? 0 : 1;
      return ag - bg;
    });
    return arr;
  }, [filter, q, sort, trash, archived, live]);

  const weekGoals = live.filter((n) => n.isWeekGoal && !n.done).slice(0, 3);
  const deadlines = live
    .filter((n) => n.dueDate && !n.done)
    .map((n) => ({ n, d: daysUntil(n.dueDate)! }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 5);
  const overdue = live.filter((n) => {
    const d = daysUntil(n.dueDate);
    return d != null && d < 0 && !n.done;
  });

  const mocks = useMemo(() => {
    let m = live.filter((n) => n.type === "mock" && n.mockScore != null);
    if (mockSubject !== "Все предметы") m = m.filter((n) => n.subject === mockSubject);
    m = [...m].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10).reverse();
    return m;
  }, [live, mockSubject]);

  const mockSubjects = useMemo(() => ["Все предметы", ...Array.from(new Set(live.filter((n) => n.type === "mock").map((n) => n.subject).filter(Boolean)))], [live]);

  const upsert = (n: NoteItem) => {
    if (!allowAction("note-save", 30, 60_000)) return;
    const clean: NoteItem = {
      ...n,
      title: sanitizeText(n.title, 140),
      text: sanitizeMultiline(n.text, 6000),
      subject: sanitizeText(n.subject, 60),
      tags: n.tags.map((t) => sanitizeText(t, 30)).filter(Boolean).slice(0, 12),
      mockErrors: n.mockErrors ? sanitizeMultiline(n.mockErrors, 800) : n.mockErrors,
      mockKind: n.mockKind ? sanitizeText(n.mockKind, 80) : n.mockKind,
      checklist: n.checklist.slice(0, 60).map((c) => ({
        ...c,
        text: sanitizeText(c.text, 200),
        subs: c.subs.slice(0, 20).map((s) => ({ ...s, text: sanitizeText(s.text, 200) })),
      })),
      updatedAt: Date.now(),
    };
    setNotes((p) => {
      const i = p.findIndex((x) => x.id === clean.id);
      if (i >= 0) {
        const c = [...p];
        c[i] = clean;
        return c;
      }
      return [clean, ...p].slice(0, 500);
    });
  };

  const toTrash = (id: string) => {
    setNotes((p) => {
      const f = p.find((x) => x.id === id);
      if (f) setTrash((t) => [f, ...t]);
      return p.filter((x) => x.id !== id);
    });
    setConfirmId(null);
    onToast("Заметка в корзине");
  };

  const createFromMock = (m: NoteItem) => {
    const n: NoteItem = {
      ...emptyNote("task"),
      id: uid("note"),
      title: `Разобрать ошибки: ${m.title}`,
      text: `Ошибки: ${m.mockErrors || "—"}. Цель ${m.mockTarget ?? "—"}, набрано ${m.mockScore ?? "—"}.`,
      subject: m.subject,
      tags: ["разбор", m.subject].filter(Boolean),
      checklist: (m.mockErrors || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 5)
        .map((t) => ({ id: uid("c"), text: `Перерешать: ${t}`, done: false, subs: [] })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dueDate: null,
      done: false,
      archived: false,
    };
    upsert(n);
    onToast("Задача «Разобрать ошибки» создана");
  };

  const postpone = (n: NoteItem, days: number) => {
    const base = new Date();
    base.setDate(base.getDate() + days);
    upsert({ ...n, dueDate: base.toISOString().slice(0, 10) });
    onToast(days === 1 ? "Перенесла на завтра — всё получится" : `Новый срок: через ${days} дн.`);
  };

  return (
    <div className="mx-auto w-full max-w-[860px] pb-14 pt-14">
      <div className="flex flex-col items-center text-center">
        <h2 className="font-calligraphy gold-text calligraphy-display w-full text-[clamp(54px,8vw,84px)]" style={{ overflow: "visible" }}>Заметки</h2>
        <p className="mt-6 max-w-[480px] text-[15px] leading-relaxed text-[#5C574D]">Планируй подготовку, отмечай цели и сохраняй важные мысли.</p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[12px] font-bold text-[#8C6D1F] shadow-[0_10px_26px_-12px_rgba(35,33,29,0.25)]">
          <Bell size={13} /> Заметки сохраняются только в этом браузере
        </p>
      </div>

      {/* виджеты */}
      <div className="mt-7 grid gap-3 md:grid-cols-3">
        <div className="rounded-[18px] bg-white p-4 shadow-[0_16px_40px_-18px_rgba(35,33,29,0.22)]">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D1F]"><Target size={13} /> Цель недели</p>
          {weekGoals.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#8A8478]">Пока пусто. Выбери 1–3 маленькие задачи.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {weekGoals.map((g) => {
                const pr = checklistProgress(g);
                return (
                  <li key={g.id} className="text-[13px] font-semibold text-[#3E3B35]">
                    <span className="line-clamp-1">{g.title}</span>
                    <span className="text-[11.5px] font-bold text-[#8C6D1F]">{pr.total ? `${pr.done}/${pr.total}` : "без пунктов"}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="rounded-[18px] bg-white p-4 shadow-[0_16px_40px_-18px_rgba(35,33,29,0.22)]">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D1F]"><Bell size={13} /> Ближайшие дедлайны</p>
          {deadlines.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#8A8478]">Всё спокойно — сроков на неделе нет.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {deadlines.map(({ n, d }) => (
                <li key={n.id} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="line-clamp-1 font-semibold text-[#3E3B35]">{n.title}</span>
                  <span className="shrink-0 rounded-full bg-[#F6ECD0] px-2 py-0.5 text-[11px] font-bold text-[#8C6D1F]">
                    {d === 0 ? "сегодня" : d === 1 ? "завтра" : `через ${d} дн.`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-[18px] bg-white p-4 shadow-[0_16px_40px_-18px_rgba(35,33,29,0.22)]">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D1F]"><FlaskConical size={13} /> Динамика подготовки</p>
          {mocks.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#8A8478]">Добавь первый пробник — появится мини-график.</p>
          ) : (
            <>
              <div className="mt-3 flex h-[64px] items-end gap-1.5">
                {mocks.slice(-7).map((m) => {
                  const max = m.mockMax || 100;
                  const h = Math.max(10, ((m.mockScore || 0) / max) * 56);
                  return (
                    <div key={m.id} title={`${m.title}: ${m.mockScore}`} className="mock-bar flex-1 rounded-t-[6px] bg-gradient-to-t from-[#8C6D1F] to-[#E2B93B]" style={{ height: h }} />
                  );
                })}
              </div>
              <p className="mt-2 text-[12px] font-bold text-[#6E5516]">
                Последний: {mocks[mocks.length - 1].mockScore} · цель {mocks[mocks.length - 1].mockTarget ?? "—"}
                {mocks[mocks.length - 1].mockTarget != null && mocks[mocks.length - 1].mockScore != null && (
                  <span> · осталось {(mocks[mocks.length - 1].mockTarget as number) - (mocks[mocks.length - 1].mockScore as number)} баллов</span>
                )}
              </p>
            </>
          )}
        </div>
      </div>

      {/* панель */}
      <div className="mt-5 rounded-[20px] bg-white p-4 shadow-[0_18px_46px_-20px_rgba(35,33,29,0.22)]">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button className="btn-gold-solid inline-flex flex-1 items-center justify-center gap-2" onClick={() => setEditing({ ...emptyNote("note") })}>
            <Plus size={16} /> Создать заметку
          </button>
          <div className="flex gap-2">
            <button className="chip flex-1" onClick={() => setEditing({ ...emptyNote("goal"), isWeekGoal: true })}><Target size={14} /> Цель</button>
            <button className="chip flex-1" onClick={() => setEditing({ ...emptyNote("mock") })}><FlaskConical size={14} /> Пробник ЕГЭ</button>
            <button className="chip flex-1" onClick={() => setEditing({ ...emptyNote("plan") })}><GraduationCap size={14} /> План</button>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2.5 md:flex-row">
          <label className="flex flex-1 items-center gap-2 rounded-[14px] bg-[#F8F6F0] px-3.5 py-2.5">
            <Search size={15} className="text-[#8C6D1F]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по заголовку, тексту, предмету, тегам…" className="w-full bg-transparent text-[13.5px] outline-none placeholder:text-[#A39D90]" aria-label="Поиск заметок" />
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value as never)} className="chip" aria-label="Сортировка">
            <option value="updated">Сначала свежие</option>
            <option value="due">Сначала по сроку</option>
            <option value="progress">По прогрессу</option>
          </select>
        </div>
        <div className="scroll-thin mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {FILTERS.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className={`chip shrink-0 ${filter === f.id ? "active" : ""}`}>
              {f.label}
            </button>
          ))}
          <button onClick={() => setFilter("archived")} aria-pressed={filter === "archived"} className={`chip shrink-0 ${filter === "archived" ? "active" : ""}`}>
            <Archive size={13} /> Архив
          </button>
          <button onClick={() => setFilter("trash")} aria-pressed={filter === "trash"} className={`chip shrink-0 ${filter === "trash" ? "active" : ""}`}>
            <Trash2 size={13} /> Корзина ({trash.length})
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#8A8478]">Шаблоны:</span>
          {TEMPLATES.map((t) => (
            <button
              key={t.name}
              onClick={() => setEditing({ ...emptyNote(t.type), title: t.title, text: t.text })}
              className="rounded-full bg-[#F8F6F0] px-3 py-1.5 text-[12px] font-bold text-[#6E5516] transition hover:bg-[#F3E6BE]"
            >
              {t.name}
            </button>
          ))}
        </div>
      </div>

      {overdue.length > 0 && filter !== "trash" && (
        <div className="mt-4 rounded-[18px] bg-gradient-to-r from-[#FFF7DC] to-white p-4 shadow-[0_16px_40px_-18px_rgba(140,109,31,0.35)]">
          <p className="text-[13px] font-extrabold text-[#6E5516]">Несколько задач задержались — ничего страшного. Давай мягко наверстаем:</p>
          <div className="mt-2 space-y-2">
            {overdue.slice(0, 3).map((n) => (
              <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-white/80 px-3 py-2">
                <span className="text-[13px] font-semibold text-[#3E3B35]">{n.title} <span className="text-[#8A8478]">· {Math.abs(daysUntil(n.dueDate) ?? 0)} дн. назад</span></span>
                <span className="flex gap-1.5">
                  <button className="chip !py-1.5 !text-[12px]" onClick={() => postpone(n, 1)}>Перенести срок</button>
                  <button className="chip !py-1.5 !text-[12px]" onClick={() => upsert({ ...n, done: true })}>Отметить выполненной</button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* список */}
      <div className="mt-4 space-y-2.5">
        {filtered.length === 0 && (
          <div className="rounded-[20px] bg-white p-10 text-center shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)]">
            <NotebookPen size={32} className="mx-auto text-[#C9A227]" strokeWidth={1.5} />
            <p className="mt-3 text-[16px] font-extrabold">
              {filter === "trash" ? "Корзина пуста" : filter === "overdue" ? "Просрочек нет — так держать" : "Пока пусто"}
            </p>
            <p className="mx-auto mt-1 max-w-[360px] text-[13px] text-[#8A8478]">
              {filter === "trash" ? "Удалённые заметки появятся здесь." : "Создай первую запись — она сохранится в этом браузере."}
            </p>
            {filter !== "trash" && (
              <button className="btn-soft mt-4" onClick={() => setEditing({ ...emptyNote("note") })}>
                Создать заметку
              </button>
            )}
          </div>
        )}
        <AnimatePresence initial={false}>
          {filtered.map((n) => (
            <NoteCard
              key={n.id}
              n={n}
              inTrash={filter === "trash"}
              expanded={expanded === n.id}
              onToggleExpand={() => setExpanded((v) => (v === n.id ? null : n.id))}
              onToggleDone={() => {
                if (filter === "trash") return;
                upsert({ ...n, done: !n.done });
              }}
              onEdit={() => setEditing({ ...n })}
              onDelete={() => setConfirmId(n.id)}
              onRestore={() => {
                setTrash((t) => t.filter((x) => x.id !== n.id));
                setNotes((p) => [{ ...n, updatedAt: Date.now() }, ...p]);
                onToast("Заметка восстановлена");
              }}
              onWipe={() => {
                setTrash((t) => t.filter((x) => x.id !== n.id));
                setConfirmId(null);
                onToast("Удалено навсегда");
              }}
              onArchive={() => upsert({ ...n, archived: !n.archived })}
              onExport={() => {
                downloadText(`${(n.title || "заметка").replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 60)}.txt`, exportNoteTxt(n));
                onToast("Экспортировано в .txt");
              }}
              onPostpone={(d) => postpone(n, d)}
              onCreateTask={() => createFromMock(n)}
              onToggleItem={(items) => upsert({ ...n, checklist: items })}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* приватность */}
      <div className="mt-6 rounded-[20px] bg-white p-5 text-[13px] leading-relaxed text-[#5C574D] shadow-[0_18px_46px_-20px_rgba(35,33,29,0.2)] sm:p-6">
        <p className="font-extrabold text-[#23211D]">Приватность</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Заметки сохраняются только в этом браузере.</li>
          <li>Данные не отправляются на сервер.</li>
          <li>Очистка данных браузера удалит заметки и грамоты — экспортируй важное в .txt.</li>
        </ul>
      </div>

      {/* редактор */}
      <AnimatePresence>
        {editing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] overflow-y-auto bg-[#23211D]/35 p-3 backdrop-blur-[6px] sm:p-6">
            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 30, scale: reduce ? 1 : 0.97, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduce ? 0 : 20, scale: reduce ? 1 : 0.98, filter: "blur(6px)" }}
              transition={{ duration: 0.32, ease: [...EASE] }}
              className="mx-auto w-full max-w-[620px] rounded-[24px] bg-white p-6 shadow-2xl sm:p-8"
              role="dialog"
              aria-modal="true"
              aria-label="Редактор заметки"
            >
              <NoteEditor
                value={editing}
                onChange={setEditing}
                onSave={() => {
                  if (!editing.title.trim()) {
                    onToast("Дай заметке название");
                    return;
                  }
                  upsert(editing);
                  setEditing(null);
                  onToast("Сохранено · автосохранение включено");
                }}
                onClose={() => setEditing(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[90] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[#23211D]/40 backdrop-blur-sm" onClick={() => setConfirmId(null)} />
            <div className="relative w-full max-w-[420px] rounded-[22px] bg-white p-7 shadow-2xl">
              <h3 className="text-[18px] font-extrabold">{filter === "trash" ? "Удалить навсегда?" : "Переместить в корзину?"}</h3>
              <p className="mt-2 text-[14px] text-[#5C574D]">{filter === "trash" ? "Заметку нельзя будет восстановить." : "Её можно будет восстановить из корзины."}</p>
              <div className="mt-5 flex justify-end gap-2">
                <button className="btn-ghost" onClick={() => setConfirmId(null)}>Отмена</button>
                <button
                  className="btn-gold-solid"
                  onClick={() => {
                    const id = confirmId;
                    if (filter === "trash") {
                      setTrash((t) => t.filter((x) => x.id !== id));
                      onToast("Удалено навсегда");
                    } else toTrash(id);
                    setConfirmId(null);
                  }}
                >
                  {filter === "trash" ? "Удалить" : "В корзину"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* динамика по предмету */}
      {mocks.length > 1 && (
        <div className="mt-5 rounded-[20px] bg-white p-5 shadow-[0_18px_46px_-20px_rgba(35,33,29,0.2)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-extrabold">Динамика подготовки · последние {mocks.length}</p>
            <select value={mockSubject} onChange={(e) => setMockSubject(e.target.value)} className="chip" aria-label="Предмет динамики">
              {mockSubjects.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="mt-4 flex h-[130px] items-end gap-2">
            {mocks.map((m) => {
              const max = m.mockMax || 100;
              const h = Math.max(14, ((m.mockScore || 0) / max) * 110);
              return (
                <div key={m.id} className="flex flex-1 flex-col items-center gap-1.5" title={`${m.title}: ${m.mockScore}/${max}`}>
                  <span className="text-[11px] font-extrabold text-[#6E5516]">{m.mockScore}</span>
                  <div className="mock-bar w-full rounded-t-[8px] bg-gradient-to-t from-[#8C6D1F] to-[#E2B93B]" style={{ height: h }} />
                  <span className="max-w-[70px] truncate text-[10px] font-bold text-[#8A8478]">{m.subject}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[12.5px] text-[#5C574D]">
            Целевой балл: <b>{mocks[mocks.length - 1].mockTarget ?? "—"}</b> · разница до цели:{" "}
            <b>
              {mocks[mocks.length - 1].mockTarget != null && mocks[mocks.length - 1].mockScore != null
                ? `${(mocks[mocks.length - 1].mockTarget as number) - (mocks[mocks.length - 1].mockScore as number)} баллов`
                : "—"}
            </b>{" "}
            · Следующий шаг: разобрать ошибки.
          </p>
        </div>
      )}
    </div>
  );
}

function NoteCard({
  n,
  inTrash,
  expanded,
  onToggleExpand,
  onToggleDone,
  onEdit,
  onDelete,
  onRestore,
  onWipe,
  onArchive,
  onExport,
  onPostpone,
  onCreateTask,
  onToggleItem,
}: {
  n: NoteItem;
  inTrash: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleDone: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRestore: () => void;
  onWipe: () => void;
  onArchive: () => void;
  onExport: () => void;
  onPostpone: (d: number) => void;
  onCreateTask: () => void;
  onToggleItem: (v: ChecklistItem[]) => void;
}) {
  const meta = TYPE_META[n.type];
  const Icon = meta.icon;
  const pr = checklistProgress(n);
  const d = daysUntil(n.dueDate);
  const overdue = d != null && d < 0 && !n.done;
  const reduce = useReducedMotion();
  return (
    <motion.article
      layout={!reduce}
      initial={{ opacity: 0, y: 26, scale: 0.96, rotateX: 6, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: 10, scale: 0.96, rotateX: -4, filter: "blur(8px)" }}
      transition={{ duration: 0.38, ease: [...EASE] }}
      style={{ transformPerspective: 800 }}
      className="rounded-[18px] bg-white p-4 shadow-[0_14px_36px_-16px_rgba(35,33,29,0.2)]"
    >
      <div className="flex items-start gap-3">
        {!inTrash && (
          <button
            onClick={onToggleDone}
            aria-label={n.done ? "Вернуть в активные" : "Отметить выполненной"}
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition ${n.done ? "bg-[#B8860B] text-white" : "bg-[#F3EEDF] text-[#8C6D1F] hover:bg-[#EDE4C8]"}`}
          >
            {n.done ? "✓" : ""}
          </button>
        )}
        <button onClick={onToggleExpand} className="min-w-0 flex-1 text-left" aria-expanded={expanded}>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F1D9] px-2 py-0.5 text-[11px] font-bold" style={{ color: meta.color }}>
              <Icon size={11} /> {meta.label}
            </span>
            {n.subject && <span className="rounded-full bg-[#F8F6F0] px-2 py-0.5 text-[11px] font-bold text-[#5C574D]">{n.subject}</span>}
            {n.dueDate && (
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${overdue ? "bg-[#FBF0D9] text-[#8A5A1A]" : "bg-[#F3EEDF] text-[#6E5516]"}`}>
                {overdue ? `просрочено ${Math.abs(d ?? 0)} дн.` : d === 0 ? "срок сегодня" : d === 1 ? "срок завтра" : `через ${d} дн.`}
              </span>
            )}
            {n.repeat !== "none" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F8F6F0] px-2 py-0.5 text-[11px] font-bold text-[#8A8478]">
                <Repeat size={10} /> {n.repeat === "daily" ? "ежедневно" : "еженедельно"}
              </span>
            )}
          </span>
          <span className={`mt-1.5 block text-[14.5px] font-extrabold leading-snug ${n.done ? "text-[#A39D90] line-through" : "text-[#23211D]"}`}>
            {n.title || "(без названия)"}
          </span>
          {n.text && !expanded && <span className="mt-0.5 line-clamp-1 block text-[13px] text-[#8A8478]">{n.text}</span>}
          {pr.total > 0 && (
            <span className="mt-1.5 block">
              <span className="text-[11.5px] font-bold text-[#8C6D1F]">Выполнено {pr.done} из {pr.total} пунктов</span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#F3EEDF]">
                <span className="block h-full rounded-full bg-gradient-to-r from-[#8C6D1F] to-[#E2B93B] transition-all duration-500" style={{ width: `${(pr.done / pr.total) * 100}%` }} />
              </span>
            </span>
          )}
        </button>
        <span className="flex shrink-0 items-center gap-1">
          <button onClick={onToggleExpand} className="rounded-full p-1.5 text-[#8A8478] hover:bg-[#F8F6F0]" aria-label={expanded ? "Свернуть" : "Развернуть"}>
            <ChevronDown size={16} className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
          </button>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [...EASE] }}
            className="overflow-hidden"
          >
            <div className="pt-3">
              {n.text && <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#3E3B35]">{n.text}</p>}
              {n.type === "mock" && (
                <div className="mt-2.5 rounded-[12px] bg-[#F8F6F0] p-3 text-[13px]">
                  <p className="font-extrabold">Пробник · {n.mockKind} · {n.dueDate ? formatDate(n.dueDate) : "без даты"}</p>
                  <p className="mt-1 font-bold text-[#6E5516]">
                    {n.mockScore ?? "—"} / {n.mockMax ?? 100} · цель {n.mockTarget ?? "—"}
                    {n.mockTarget != null && n.mockScore != null && (n.mockTarget as number) - (n.mockScore as number) > 0 && (
                      <span className="font-semibold text-[#8A8478]"> · осталось {(n.mockTarget as number) - (n.mockScore as number)} баллов</span>
                    )}
                  </p>
                  {n.mockErrors && <p className="mt-1 text-[#5C574D]">Ошибки: {n.mockErrors}</p>}
                </div>
              )}
              {n.linkedUniId && (
                <p className="mt-2 text-[12.5px] font-bold text-[#8C6D1F]">
                  Вуз: {UNIVERSITIES.find((u) => u.id === n.linkedUniId)?.short ?? n.linkedUniId}
                </p>
              )}
              {n.tags.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-1">
                  {n.tags.map((t) => (
                    <span key={t} className="rounded-full bg-[#F8F6F0] px-2 py-0.5 text-[11px] font-bold text-[#8A8478]">#{t}</span>
                  ))}
                </p>
              )}
              {n.checklist.length > 0 && (
                <div className="mt-3">
                  <ChecklistEditor
                    items={n.checklist}
                    onChange={onToggleItem}
                  />
                </div>
              )}
              {overdue && !inTrash && (
                <div className="mt-3 flex flex-wrap gap-1.5 rounded-[12px] bg-[#FFFAEA] p-2.5">
                  <button className="chip !text-[12px]" onClick={() => onPostpone(1)}>Перенести на завтра</button>
                  <button className="chip !text-[12px]" onClick={() => onPostpone(7)}>На неделю</button>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {inTrash ? (
                  <>
                    <button className="chip !text-[12px]" onClick={onRestore}>Восстановить</button>
                    <button className="chip !text-[12px]" onClick={onWipe}>Удалить навсегда</button>
                  </>
                ) : (
                  <>
                    <button className="chip !text-[12px]" onClick={onEdit}>Редактировать</button>
                    {n.type === "mock" && <button className="chip !text-[12px]" onClick={onCreateTask}>Разобрать ошибки → задача</button>}
                    <button className="chip !text-[12px]" onClick={onArchive}>{n.archived ? "Из архива" : "В архив"}</button>
                    <button className="chip !text-[12px]" onClick={onExport}><Download size={12} /> .txt</button>
                    <button className="chip !text-[12px]" onClick={onDelete}>В корзину</button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

function NoteEditor({ value, onChange, onSave, onClose }: { value: NoteItem; onChange: (v: NoteItem) => void; onSave: () => void; onClose: () => void }) {
  const set = (patch: Partial<NoteItem>) => onChange({ ...value, ...patch });
  const [tagDraft, setTagDraft] = useState("");
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5">
          {(Object.keys(TYPE_META) as NoteType[]).map((t) => (
            <button
              key={t}
              onClick={() => set({ type: t })}
              aria-pressed={value.type === t}
              title={TYPE_META[t].label}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition ${value.type === t ? "bg-[#B8860B] text-white" : "bg-[#F3EEDF] text-[#8C6D1F] hover:bg-[#EDE4C8]"}`}
            >
              {(() => {
                const I = TYPE_META[t].icon;
                return <I size={15} />;
              })()}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-bold text-[#8C6D1F]">
          <input type="checkbox" checked={!!value.isWeekGoal} onChange={(e) => set({ isWeekGoal: e.target.checked })} className="h-4 w-4 accent-[#B8860B]" />
          Цель недели
        </label>
      </div>
      <div>
        <label className="label-atlas" htmlFor="ne-title">Название</label>
        <input id="ne-title" className="input-atlas" value={value.title} onChange={(e) => set({ title: e.target.value })} placeholder="Например, Подтянуть стереометрию" autoFocus />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label-atlas" htmlFor="ne-subj">Предмет</label>
          <select id="ne-subj" className="input-atlas" value={value.subject} onChange={(e) => set({ subject: e.target.value })}>
            <option value="">—</option>
            {SUBJECTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-atlas" htmlFor="ne-due">Срок</label>
          <input id="ne-due" type="date" className="input-atlas" value={value.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value || null })} />
        </div>
      </div>
      <div>
        <label className="label-atlas" htmlFor="ne-text">Текст</label>
        <textarea id="ne-text" className="input-atlas" value={value.text} onChange={(e) => set({ text: e.target.value })} placeholder="Важные мысли, план, конспект…" />
      </div>

      {value.type === "mock" && (
        <div className="rounded-[16px] bg-[#F8F6F0] p-4">
          <p className="text-[12px] font-bold uppercase tracking-wider text-[#8C6D1F]">Пробник ЕГЭ</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <label className="text-[12px] font-bold text-[#5C574D]">Балл<input type="number" min={0} max={100} className="input-atlas mt-1 !bg-white text-center" value={value.mockScore ?? ""} onChange={(e) => set({ mockScore: e.target.value === "" ? null : Number(e.target.value) })} /></label>
            <label className="text-[12px] font-bold text-[#5C574D]">Макс<input type="number" min={1} max={100} className="input-atlas mt-1 !bg-white text-center" value={value.mockMax ?? 100} onChange={(e) => set({ mockMax: Number(e.target.value) || 100 })} /></label>
            <label className="text-[12px] font-bold text-[#5C574D]">Цель<input type="number" min={0} max={100} className="input-atlas mt-1 !bg-white text-center" value={value.mockTarget ?? ""} onChange={(e) => set({ mockTarget: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input className="input-atlas !bg-white" placeholder="Тип: полный пробник…" value={value.mockKind ?? ""} onChange={(e) => set({ mockKind: e.target.value })} aria-label="Тип пробника" />
            <input className="input-atlas !bg-white" placeholder="Темы для повторения…" value={value.mockErrors ?? ""} onChange={(e) => set({ mockErrors: e.target.value })} aria-label="Ошибки" />
          </div>
        </div>
      )}

      {(value.type === "goal" || value.type === "plan") && (
        <div>
          <label className="label-atlas" htmlFor="ne-uni">Связанный вуз</label>
          <select id="ne-uni" className="input-atlas" value={value.linkedUniId ?? ""} onChange={(e) => set({ linkedUniId: e.target.value || null })}>
            <option value="">— без привязки —</option>
            {UNIVERSITIES.map((u) => (
              <option key={u.id} value={u.id}>{u.short} · {u.city}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <span className="label-atlas">Пункты и подпункты</span>
        <ChecklistEditor items={value.checklist} onChange={(v) => set({ checklist: v })} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={tagDraft}
          onChange={(e) => setTagDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && tagDraft.trim()) {
              e.preventDefault();
              if (!value.tags.includes(tagDraft.trim())) set({ tags: [...value.tags, tagDraft.trim()] });
              setTagDraft("");
            }
          }}
          placeholder="Тег + Enter…"
          className="input-atlas !w-[160px] !py-2 !text-[13px]"
          aria-label="Новый тег"
        />
        <span className="flex flex-wrap gap-1">
          {value.tags.map((t) => (
            <button key={t} onClick={() => set({ tags: value.tags.filter((x) => x !== t) })} className="rounded-full bg-[#F3EEDF] px-2.5 py-1 text-[11.5px] font-bold text-[#6E5516]" title="Убрать тег">
              #{t} ×
            </button>
          ))}
        </span>
        <select value={value.repeat ?? "none"} onChange={(e) => set({ repeat: e.target.value as never })} className="chip ml-auto" aria-label="Повтор">
          <option value="none">Без повтора</option>
          <option value="daily">Ежедневно</option>
          <option value="weekly">Еженедельно</option>
        </select>
      </div>

      <div className="flex gap-2 pt-1">
        <button className="btn-gold-solid flex-1" onClick={onSave}>Сохранить · автосохранение</button>
        <button className="btn-ghost" onClick={onClose}>Отмена</button>
      </div>
      <p className="flex items-center gap-1.5 text-[11.5px] text-[#8A8478]">
        <FileText size={12} /> Изменения сохраняются в localStorage сразу после нажатия «Сохранить».
      </p>
    </div>
  );
}
