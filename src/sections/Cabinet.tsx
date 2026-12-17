import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarDays, ImagePlus, Pencil, Plus, Sparkles, Trash2, Trophy, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackButton, TrophyImage } from "../components/atlas-ui";
import { LEVELS, SUBJECTS } from "../data/subjects";
import type { AtlasStore } from "../hooks/useAtlas";
import type { Diploma, DiplomaLevel, NoteItem } from "../types";
import { EASE, daysUntil, fileToDataUrl, formatDate, placeColor, placeLabel, placeStatusText, uid, validateImage } from "../utils/atlas";
import { allowAction, clickGuard, sanitizeMultiline, sanitizeText } from "../utils/security";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.08 } },
};
type EaseTuple = [number, number, number, number];
const EASE_T = [...EASE] as unknown as EaseTuple;
const itemV = {
  hidden: { opacity: 0, y: 34, scale: 0.94, rotateX: 8, filter: "blur(12px)" },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    rotateX: 0,
    filter: "blur(0px)",
    transition: { duration: 0.42, ease: EASE_T },
  },
};

function DiplomaMini({ d, onOpen, dim, scale }: { d: Diploma; onOpen: () => void; dim?: boolean; scale?: number }) {
  return (
    <motion.button
      variants={itemV}
      onClick={onOpen}
      aria-label={`Открыть грамоту ${d.title}`}
      className="diploma-ribbon-card group relative w-[168px] shrink-0 overflow-hidden rounded-[16px] bg-gradient-to-b from-white to-[#FFFEF9] p-3 text-left sm:w-[188px]"
      style={{
        boxShadow:
          "0 26px 50px -16px rgba(35,33,29,0.3), 0 10px 24px -10px rgba(140,109,31,0.3), inset 0 1px 0 rgba(255,255,255,1), inset 0 -8px 16px -12px rgba(201,162,39,0.25)",
        filter: dim ? "brightness(0.9) saturate(0.9)" : undefined,
        transform: scale ? `scale(${scale})` : undefined,
      }}
      whileHover={{ y: -8, scale: (scale ?? 1) * 1.04, rotateY: 4 }}
      transition={{ duration: 0.34, ease: [...EASE] }}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 min-h-[32px] text-[12.5px] font-bold leading-tight text-[#23211D]">{d.title}</p>
        {d.isDraft && (
          <span className="shrink-0 rounded-full bg-[#F3EEDF] px-2 py-0.5 text-[10px] font-bold text-[#8C6D1F]">черновик</span>
        )}
      </div>
      {/* грамота в золотой винтажной раме */}
      <div className="relative my-2 aspect-square w-full">
        {d.image ? (
          <img src={d.image} alt="" className="absolute left-1/4 top-1/4 h-1/2 w-1/2 object-cover" loading="lazy" />
        ) : (
          <div className="absolute left-1/4 top-1/4 flex h-1/2 w-1/2 flex-col items-center justify-center bg-[#FFFDF4] text-center">
            <span className="font-calligraphy text-[20px] leading-none" style={{ color: placeColor(d.place) }}>
              {placeLabel(d.place)}
            </span>
            <span className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.12em] text-[#8C6D1F]">{d.subject || "грамота"}</span>
          </div>
        )}
        <img src="/assets/frame-gold.jpg" alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover" loading="lazy" />
      </div>
      <div className="text-center">
        <div className="text-[30px] font-extrabold leading-none" style={{ color: placeColor(d.place) }}>
          {placeLabel(d.place)}
        </div>
        <div className="mt-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#8A8478]">{placeStatusText(d.place)}</div>
      </div>
      <div className="mt-2 pt-1.5 text-[11px] leading-tight text-[#5C574D]" style={{ boxShadow: "0 -1px 0 rgba(201,162,39,0.18)" }}>
        <div className="truncate font-semibold">{d.subject || "—"} · {d.year}</div>
        <div className="truncate capitalize opacity-80">{d.level}</div>
      </div>
    </motion.button>
  );
}

function SubjectPicker({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const list = useMemo(() => SUBJECTS.filter((s) => s.toLowerCase().includes(q.toLowerCase())), [q]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open ]);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="input-atlas flex items-center justify-between text-left">
        <span className={value ? "text-[#23211D]" : "text-[#A39D90]"}>{value || "Выбери предмет…"}</span>
        <span className="text-[#8C6D1F]">▾</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -8, scale: 0.98, filter: "blur(6px)" }}
            transition={{ duration: 0.26, ease: [...EASE] }}
            style={{ transformOrigin: "top center" }}
            className="absolute left-0 right-0 top-[52px] z-30 rounded-[16px] bg-white p-2 shadow-[0_24px_60px_-16px_rgba(35,33,29,0.3)]"
          >
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск предмета…"
              className="input-atlas mb-2"
              aria-label="Поиск предмета"
            />
            <div className="scroll-thin max-h-[220px] overflow-y-auto" role="listbox" aria-label="Предметы">
              {list.map((s) => (
                <button
                  key={s}
                  role="option"
                  aria-selected={value === s}
                  onClick={() => {
                    onChange(s);
                    setOpen(false);
                    setQ("");
                  }}
                  className={`flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-[13.5px] font-medium transition hover:bg-[#FBF4DC] ${value === s ? "bg-[#F8F1D9] text-[#6E5516]" : "text-[#3E3B35]"}`}
                >
                  {s}
                  {value === s && <span className="text-[#B8860B]">✓</span>}
                </button>
              ))}
              {list.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-[#8A8478]">Ничего не найдено</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

interface FormState {
  title: string;
  place: string;
  isParticipant: boolean;
  subject: string;
  image: string | null;
  olympiad: string;
  level: DiplomaLevel;
  year: string;
  date: string;
  comment: string;
}

const emptyForm: FormState = {
  title: "",
  place: "",
  isParticipant: false,
  subject: "",
  image: null,
  olympiad: "",
  level: "школьный",
  year: String(new Date().getFullYear()),
  date: new Date().toISOString().slice(0, 10),
  comment: "",
};

function DiplomaForm({
  initial,
  editingId,
  onSave,
  onDraft,
  onCancel,
}: {
  initial: Partial<FormState>;
  editingId?: string;
  onSave: (d: Diploma) => void;
  onDraft: (d: Diploma) => void;
  onCancel: (dirty: boolean) => void;
}) {
  const [f, setF] = useState<FormState>({ ...emptyForm, ...initial });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [opened, setOpened] = useState(!!editingId);
  const [imgErr, setImgErr] = useState("");
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();

  const set = (k: keyof FormState, v: string | boolean | null) => {
    setF((p) => ({ ...p, [k]: v }));
    setErrors((p) => {
      const n = { ...p };
      delete n[k];
      return n;
    });
  };

  const onTilt = (e: React.MouseEvent) => {
    if (reduce || !cardRef.current || opened) return;
    const r = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ rx: -py * 7, ry: px * 9 });
  };

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!f.title.trim()) e.title = "Придумай название — например, «Олимпиада по математике».";
    if (!f.isParticipant) {
      const n = Number(f.place);
      if (!f.place.trim()) e.place = "Укажи место от 1 до 1000 или выбери «Участник».";
      else if (!Number.isInteger(n) || n < 1 || n > 1000) e.place = "Место — целое число от 1 до 1000.";
    }
    if (!f.subject) e.subject = "Выбери предмет из списка.";
    if (!f.olympiad.trim()) e.olympiad = "Напиши олимпиаду или конкурс.";
    const y = Number(f.year);
    if (!f.year.trim() || !Number.isInteger(y) || y < 2015 || y > 2030) e.year = "Год от 2015 до 2030.";
    if (!f.date) e.date = "Выбери дату получения.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const build = (draft = false): Diploma => ({
    id: editingId ?? uid("dip"),
    title: sanitizeText(f.title, 120) || "Без названия",
    place: f.isParticipant ? "participant" : Number(f.place),
    subject: sanitizeText(f.subject, 60),
    image: f.image,
    olympiad: sanitizeText(f.olympiad, 140),
    level: f.level,
    year: Number(f.year),
    date: f.date,
    comment: sanitizeMultiline(f.comment, 1200),
    isDraft: draft,
    createdAt: Date.now(),
  });

  const dirty =
    f.title.trim() !== "" || f.place !== "" || f.subject !== "" || f.olympiad !== "" || f.comment !== "" || f.image !== null;

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const err = validateImage(file);
    if (err) {
      setImgErr(err);
      return;
    }
    setImgErr("");
    try {
      const url = await fileToDataUrl(file);
      set("image", url);
    } catch {
      setImgErr("Не получилось прочитать файл. Попробуй другой.");
    }
  };

  if (!opened) {
    return (
      <div className="flex flex-col items-center">
        <motion.div
          ref={cardRef}
          onMouseMove={onTilt}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
          transition={{ duration: 0.32, ease: [...EASE] }}
          style={{ transformPerspective: 900 }}
          onClick={() => setOpened(true)}
          role="button"
          tabIndex={0}
          aria-label="Открыть форму создания грамоты"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setOpened(true);
            }
          }}
          className="shine-sweep group flex min-h-[300px] w-full max-w-[560px] cursor-pointer flex-col items-center justify-center rounded-[26px] bg-white px-8 py-12"
        >
          <span className="mb-1 text-[12px] font-bold uppercase tracking-[0.18em] text-[#8C6D1F]">Создать грамоту</span>
          <span className="mt-4 flex h-[92px] w-[92px] items-center justify-center rounded-full bg-gradient-to-br from-[#FFF7DC] to-[#F3E3AC] shadow-[0_18px_40px_-12px_rgba(184,134,11,0.5)] transition-transform duration-300 group-hover:scale-110">
            <Plus size={40} className="text-[#8C6D1F]" strokeWidth={1.6} />
          </span>
          <span className="mt-5 max-w-[340px] text-center text-[13.5px] leading-relaxed text-[#8A8478]">
            Нажми, чтобы открыть поля. Карточка слегка наклоняется за курсором.
          </span>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 24, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.34, ease: [...EASE] }}
      className="mx-auto w-full max-w-[620px] rounded-[26px] bg-white p-6 shadow-[0_30px_80px_-24px_rgba(140,109,31,0.3),0_12px_30px_-12px_rgba(35,33,29,0.14)] sm:p-9"
    >
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-[20px] font-extrabold text-[#23211D]">{editingId ? "Редактировать грамоту" : "Создать грамоту"}</h3>
        <span className="rounded-full bg-[#F6ECD0] px-3 py-1 text-[11.5px] font-bold uppercase tracking-wider text-[#8C6D1F]">шаг за шагом</span>
      </div>
      <div className="space-y-5">
        <div>
          <label className="label-atlas" htmlFor="dip-title">1 · Название грамоты</label>
          <input id="dip-title" className="input-atlas" placeholder="Например, Олимпиада по физике" value={f.title} onChange={(e) => set("title", e.target.value)} />
          {errors.title && <p className="field-error">{errors.title}</p>}
        </div>
        <div>
          <label className="label-atlas" htmlFor="dip-place">2 · Место</label>
          <div className="flex gap-2">
            <input
              id="dip-place"
              inputMode="numeric"
              className="input-atlas"
              placeholder="1–1000"
              value={f.place}
              disabled={f.isParticipant}
              onChange={(e) => set("place", e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
            />
            <button
              type="button"
              onClick={() => set("isParticipant", !f.isParticipant)}
              aria-pressed={f.isParticipant}
              className={`chip shrink-0 !px-5 !py-3 ${f.isParticipant ? "active" : ""}`}
            >
              Участник
            </button>
          </div>
          {errors.place && <p className="field-error">{errors.place}</p>}
        </div>
        <div>
          <label className="label-atlas">3 · Предмет</label>
          <SubjectPicker value={f.subject} onChange={(v) => set("subject", v)} error={errors.subject} />
        </div>
        <div>
          <label className="label-atlas">4 · Изображение грамоты</label>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} aria-label="Загрузить изображение" />
          {!f.image ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-3 rounded-[16px] bg-[#F8F6F0] px-4 py-7 text-[14px] font-semibold text-[#6E5516] transition hover:bg-[#F3EEDF]"
            >
              <ImagePlus size={20} /> Выбрать JPG, PNG или WebP до 10 МБ
            </button>
          ) : (
            <div className="overflow-hidden rounded-[16px] bg-[#F8F6F0] p-3">
              <img src={f.image} alt="Превью грамоты" className="mx-auto max-h-[220px] rounded-[12px] object-contain" />
              <div className="mt-3 flex justify-center gap-2">
                <button type="button" className="btn-soft !py-2 text-[13px]" onClick={() => fileRef.current?.click()}>Заменить</button>
                <button type="button" className="btn-ghost !py-2 text-[13px]" onClick={() => set("image", null)}>Удалить</button>
              </div>
            </div>
          )}
          {imgErr && <p className="field-error">{imgErr}</p>}
        </div>
        <div>
          <label className="label-atlas" htmlFor="dip-olymp">5 · Олимпиада или конкурс</label>
          <input id="dip-olymp" className="input-atlas" placeholder="Например, ВсОШ, «Кванториум», «Большая перемена»" value={f.olympiad} onChange={(e) => set("olympiad", e.target.value)} />
          {errors.olympiad && <p className="field-error">{errors.olympiad}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-atlas" htmlFor="dip-level">6 · Уровень</label>
            <select id="dip-level" className="input-atlas capitalize" value={f.level} onChange={(e) => set("level", e.target.value)}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-atlas" htmlFor="dip-year">7 · Год</label>
            <input id="dip-year" inputMode="numeric" className="input-atlas" value={f.year} onChange={(e) => set("year", e.target.value.replace(/[^\d]/g, "").slice(0, 4))} />
            {errors.year && <p className="field-error">{errors.year}</p>}
          </div>
        </div>
        <div>
          <label className="label-atlas" htmlFor="dip-date">8 · Дата получения</label>
          <input id="dip-date" type="date" className="input-atlas" value={f.date} onChange={(e) => set("date", e.target.value)} />
          {errors.date && <p className="field-error">{errors.date}</p>}
        </div>
        <div>
          <label className="label-atlas" htmlFor="dip-comment">9 · Комментарий <span className="font-medium normal-case text-[#A39D90]">(необязательно)</span></label>
          <textarea id="dip-comment" className="input-atlas" placeholder="Что запомнилось? Что повторить к следующему этапу?" value={f.comment} onChange={(e) => set("comment", e.target.value)} />
        </div>
        <div className="flex flex-col gap-2 pt-2 sm:flex-row">
          <button
            type="button"
            className="btn-gold-solid flex-1"
            onClick={() => {
              if (validate()) onSave(build(false));
            }}
          >
            Сохранить грамоту
          </button>
          <button type="button" className="btn-soft flex-1" onClick={() => onDraft(build(true))}>
            Сохранить черновик
          </button>
          <button type="button" className="btn-ghost" onClick={() => onCancel(dirty)}>
            Отмена
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default function Cabinet({
  store,
  onToast,
}: {
  store: AtlasStore;
  onToast: (t: string) => void;
}) {
  const { diplomas, setDiplomas, notes, setNotes } = store;
  const [mode, setMode] = useState<"idle" | "create" | "success">("idle");
  const [editing, setEditing] = useState<Diploma | null>(null);
  const [viewer, setViewer] = useState<Diploma | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Diploma | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [trophyGone, setTrophyGone] = useState(false);
  const [trophyTilt, setTrophyTilt] = useState({ rx: 0, ry: 0 });
  const trophyHitRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  // Режим коллекции: экран зафиксирован — колесо мыши не листает сайт,
  // камера «застывает» на грамотах. Разблокировка — только кнопкой «Назад».
  const sceneLocked = trophyGone && mode === "idle" && diplomas.length > 0;
  useEffect(() => {
    if (!sceneLocked) return;
    const body = document.body;
    const html = document.documentElement;
    const prevBody = body.style.overflow;
    const prevHtml = html.style.overflow;
    // лочим и body, и html — колесо и тач не листают страницу,
    // а класс гасит меню и логотип плавно, вместе с захватом экрана
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    body.classList.add("atlas-captured");
    return () => {
      body.style.overflow = prevBody;
      html.style.overflow = prevHtml;
      body.classList.remove("atlas-captured");
    };
  }, [sceneLocked]);

  const tiltRaf = useRef(0);
  const onTrophyMove = (e: React.MouseEvent) => {
    if (reduce || !trophyHitRef.current) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(tiltRaf.current);
    tiltRaf.current = requestAnimationFrame(() => {
      const el = trophyHitRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const px = (clientX - r.left) / r.width - 0.5;
      const py = (clientY - r.top) / r.height - 0.5;
      setTrophyTilt({ rx: -py * 11, ry: px * 14 });
    });
  };

  const stats = useMemo(() => {
    const activeGoals = notes.filter((n) => n.type === "goal" && !n.done && !n.archived).length;
    const upcomingMocks = notes.filter((n) => {
      if (n.type !== "mock" || n.archived) return false;
      if (!n.dueDate) return true;
      const d = daysUntil(n.dueDate);
      return d == null || d >= 0;
    }).length;
    const overdue = notes.filter((n) => {
      if (!n.dueDate || n.done || n.archived) return false;
      const d = daysUntil(n.dueDate);
      return d != null && d < 0;
    }).length;
    return { activeGoals, upcomingMocks, overdue };
  }, [notes]);

  // грамоты в веере за кубком — настоящие, из коллекции (максимум 5)
  const fanDiplomas = useMemo(() => diplomas.slice(0, 5), [diplomas]);

  const saveDiploma = (d: Diploma) => {
    if (!allowAction("diploma-save", 12, 60_000)) {
      onToast("Слишком часто. Подожди минуту — это защита от флуда");
      return;
    }
    setDiplomas((p) => {
      const i = p.findIndex((x) => x.id === d.id);
      if (i >= 0) {
        const n = [...p];
        n[i] = d;
        return n;
      }
      return [d, ...p].slice(0, 200);
    });
    setEditing(null);
    setMode("success");
    onToast(editing ? "Грамота обновлена" : "Грамота сохранена");
    setTimeout(() => setMode("idle"), 1600);
  };

  const saveDraft = (d: Diploma) => {
    saveDiploma(d);
    onToast("Черновик сохранён");
  };

  const fromDiplomaToNote = (d: Diploma) => {
    const n: NoteItem = {
      id: uid("note"),
      type: "olympiad",
      title: `Подготовиться к следующему этапу: ${d.olympiad || d.title}`,
      text: `Опора: «${d.title}» (${placeLabel(d.place)}, ${d.subject}, ${d.year}). Что улучшить: разобрать ошибки и потренировать слабые темы.`,
      subject: d.subject,
      tags: ["олимпиада", d.subject].filter(Boolean),
      checklist: [
        { id: uid("c"), text: "Разобрать задания прошлого этапа", done: false, subs: [] },
        { id: uid("c"), text: "Составить план тренировок на 2 недели", done: false, subs: [] },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dueDate: null,
      done: false,
      archived: false,
      linkedDiplomaId: d.id,
      repeat: "none",
    };
    setNotes((p) => [n, ...p]);
    setViewer(null);
    onToast("Заметка создана — смотри раздел «Заметки»");
    document.getElementById("notes")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="pb-10 pt-[92px]">
      <motion.div variants={container} initial="hidden" whileInView="show" viewport={{ once: true, margin: "-60px" }} className="flex flex-col items-center text-center">
        <motion.p variants={itemV} className="max-w-[520px] text-[13px] leading-relaxed text-[#8A8478]">
          Век живи — век учись.
          <span className="mt-0.5 block text-[12px] font-semibold uppercase tracking-[0.14em] text-[#A39D90]">— Луций Анней Сенека</span>
        </motion.p>
        <motion.h1 variants={itemV} className="font-calligraphy gold-text calligraphy-display mt-5 text-[clamp(56px,9vw,100px)]">
          Личный кабинет
        </motion.h1>
        <motion.p variants={itemV} className="mt-2 max-w-[480px] text-[15px] leading-relaxed text-[#5C574D]">
          Собирай грамоты, следи за целями и готовься к поступлению.
        </motion.p>

        {diplomas.length > 0 && (
          <motion.div variants={itemV} className="mt-5 flex flex-wrap items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 shadow-[0_12px_30px_-12px_rgba(35,33,29,0.2)]">
            <Sparkles size={15} className="text-[#B8860B]" />
            <span className="text-[13.5px] font-bold text-[#3E3B35]">
              {stats.activeGoals} активные цели · {stats.upcomingMocks} предстоящих пробника · {stats.overdue} просроченная задача
            </span>
          </motion.div>
        )}
      </motion.div>

      <div className="mt-10">
        {diplomas.length === 0 && mode === "idle" && (
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 22, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.34, ease: [...EASE] }}
            className="flex flex-col items-center py-8 text-center"
          >
            <div className="flex h-[120px] w-[120px] items-center justify-center rounded-full bg-white shadow-[0_20px_50px_-18px_rgba(140,109,31,0.35)]">
              <Trophy size={44} className="text-[#C9A227]" strokeWidth={1.4} />
            </div>
            <p className="mt-6 text-[16px] font-semibold text-[#3E3B35]">Ещё ни одной грамоты не загружено</p>
            <p className="mt-1 max-w-[380px] text-[13.5px] text-[#8A8478]">Твоя коллекция начнётся с первой победы — загрузи фото грамоты за пару минут.</p>
            <button className="btn-calligraphy mt-7" onClick={() => { setEditing(null); setMode("create"); }}>
              Загрузить первую грамоту
            </button>
          </motion.div>
        )}

        {diplomas.length > 0 && mode === "idle" && (
          <div className="relative">
            <p className="text-center text-[13px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]">
              {diplomas.length} {diplomas.length === 1 ? "грамота" : diplomas.length < 5 ? "грамоты" : "грамот"}
            </p>

            {/* СЦЕНА: кубок и грамоты меняются местами. Камера наезжает и фокусируется на грамотах —
                отдалить её можно только кнопкой «Назад». */}
            <motion.div
              animate={reduce ? undefined : { scale: trophyGone ? 1.1 : 1 }}
              transition={{ duration: 0.68, ease: [...EASE] }}
              style={{ transformOrigin: "50% 42%" }}
              className="trophy-stage relative mx-auto mt-2 min-h-[640px] max-w-[1080px] sm:min-h-[780px]"
            >
              <div className="trophy-glow pointer-events-none absolute inset-x-0 top-2 mx-auto h-[420px] w-[min(720px,94%)]" aria-hidden />
              {/* фокусная виньетка при наезде камеры */}
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-0"
                initial={false}
                animate={{ opacity: trophyGone ? 1 : 0 }}
                transition={{ duration: 0.6, ease: [...EASE] }}
                style={{ background: "radial-gradient(60% 52% at 50% 46%, transparent 55%, rgba(140,109,31,0.10) 100%)" }}
              />

              {/* Кнопка «Назад» сцены — плавно появляется только в режиме коллекции */}
              <div className="pointer-events-none absolute left-2 top-1 z-30 sm:left-4">
                <AnimatePresence>
                  {trophyGone && (
                    <motion.button
                      initial={{ opacity: 0, x: reduce ? 0 : -26, filter: "blur(8px)" }}
                      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, x: reduce ? 0 : -18, filter: "blur(6px)" }}
                      transition={{ duration: 0.4, delay: 0.18, ease: [...EASE] }}
                      onClick={() => setTrophyGone(false)}
                      aria-label="Вернуться к кубку"
                      className="back-inline pointer-events-auto"
                    >
                      <span aria-hidden>←</span> Назад
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* СЛОЙ ГРАМОТ: за кубком — ровно ОДНА; в коллекции — витрина по центру */}
              <motion.div
                initial={false}
                animate={
                  trophyGone
                    ? { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", zIndex: 10 }
                    : { opacity: 1, scale: 0.94, y: 26, filter: "blur(0px)", zIndex: 0 }
                }
                transition={{ duration: 0.62, ease: [...EASE] }}
                className="relative"
              >
                {!trophyGone ? (
                  /* Веер настоящих грамот из коллекции — выглядывает из-за кубка */
                  <div className="relative z-0 flex justify-center px-4 pb-10 pt-20">
                    <div className="relative h-[250px] w-full max-w-[980px]">
                      {fanDiplomas.map((d, i) => {
                        const dist = i - (fanDiplomas.length - 1) / 2;
                        const abs = Math.abs(dist);
                        return (
                          <div
                            key={d.id}
                            style={{
                              left: "50%",
                              top: 0,
                              zIndex: 10 - Math.round(abs),
                              transform: `translateX(-50%) translateX(calc(${dist} * min(132px, 12vw))) translateY(${abs * 9}px) rotate(${dist * 6.5}deg) scale(${1 - abs * 0.045})`,
                              transformOrigin: "bottom center",
                            }}
                            className="diploma-behind absolute rounded-[16px]"
                          >
                            <motion.div
                              initial={{ opacity: 0, y: 44, filter: "blur(10px)" }}
                              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                              viewport={{ once: true, margin: "-40px" }}
                              transition={{ duration: 0.5, delay: abs * 0.07, ease: [...EASE] }}
                            >
                              <DiplomaMini d={d} onOpen={() => setViewer(d)} />
                            </motion.div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </motion.div>

              {/* СЛОЙ КУБКА: спереди — большой и ниже; при обмене уходит назад-вверх и тает */}
              <AnimatePresence mode="popLayout">
                {!trophyGone ? (
                  <motion.div
                    key="trophy-front"
                    initial={{ opacity: 0, y: reduce ? 0 : 70, scale: reduce ? 1 : 0.9, filter: "blur(16px)", rotateX: 10 }}
                    animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", rotateX: 0 }}
                    exit={{ opacity: 0, y: reduce ? 0 : -170, scale: reduce ? 1 : 0.68, filter: "blur(22px)", rotateX: -16 }}
                    transition={{ duration: 0.62, ease: [...EASE] }}
                    style={{ transformPerspective: 1000 }}
                    className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-start pt-20"
                  >
                    <div className="pointer-events-auto flex flex-col items-center">
                      <div
                        ref={trophyHitRef}
                        onMouseMove={onTrophyMove}
                        onMouseLeave={() => setTrophyTilt({ rx: 0, ry: 0 })}
                        className={reduce ? "relative" : "animate-float relative"}
                        style={{ cursor: "default" }}
                        aria-hidden={false}
                      >
                        <motion.div
                          animate={reduce ? undefined : { rotateX: trophyTilt.rx, rotateY: trophyTilt.ry, y: -6, scale: 1.015 }}
                          initial={false}
                          transition={{ duration: 0.34, ease: [...EASE] }}
                          style={{ transformPerspective: 950, transformStyle: "preserve-3d" }}
                        >
                          <TrophyImage
                            className="h-[340px] w-auto object-contain sm:h-[440px] lg:h-[470px]"
                            alt="Золотой кубок достижений без фона"
                          />
                          {!reduce && (
                            <div
                              className="pointer-events-none absolute inset-0"
                              aria-hidden
                              style={{
                                background: `radial-gradient(circle at ${50 + trophyTilt.ry * 2.4}% ${42 + trophyTilt.rx * 2.4}%, rgba(255,250,225,0.34), transparent 52%)`,
                                mixBlendMode: "soft-light",
                              }}
                            />
                          )}
                        </motion.div>
                      </div>
                      {/* объёмная деревянная подставка с гравировкой — без каллиграфии */}
                      <div className="wood-stand-wrap w-[340px] sm:w-[440px]">
                        <div className="wood-stand-top mx-3" aria-hidden />
                        <button
                          onClick={() => {
                            if (!clickGuard("trophy-to-grid")) return;
                            setTrophyGone(true);
                          }}
                          aria-label="Показать грамоты"
                          className="wood-stand-front group mt-[-10px] w-full px-6 py-5 text-center sm:py-6"
                        >
                          <span className="wood-engraved block text-[14px] sm:text-[16px]">
                            Показать грамоты
                          </span>
                          <span className="wood-plate-line mx-auto mt-2.5 block w-[72%]" aria-hidden />
                          <span className="wood-engraved-sub mt-1.5 block text-[9.5px] sm:text-[10.5px]">
                            коллекция достижений
                          </span>
                        </button>
                        <div className="trophy-floor-shadow mx-auto mt-3 h-[26px] w-[78%]" aria-hidden />
                      </div>
                      <button onClick={() => { setEditing(null); setMode("create"); }} className="pointer-events-auto mt-4 inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-[13px] font-bold text-[#6E5516] shadow-[0_10px_26px_-10px_rgba(35,33,29,0.3)] backdrop-blur transition hover:-translate-y-0.5">
                        <Plus size={15} /> Добавить грамоту
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="trophy-back"
                    initial={{ opacity: 0, y: 50, scale: 0.7, filter: "blur(18px)" }}
                    animate={{ opacity: 0.3, y: -4, scale: 0.78, filter: "blur(1.5px)" }}
                    exit={{ opacity: 0, y: 40, scale: 0.88, filter: "blur(14px)" }}
                    transition={{ duration: 0.62, ease: [...EASE] }}
                    style={{ transformPerspective: 1000 }}
                    className="pointer-events-none absolute inset-x-0 top-0 z-0 flex justify-center pt-2"
                    aria-hidden
                  >
                    <TrophyImage className="h-[200px] w-auto object-contain opacity-90 sm:h-[260px]" alt="" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* ЗАХВАТ ЭКРАНА: коллекция ровно по центру экрана, плавное приближение.
                Меню и логотип скрыты, страница не листается. Управление — «Назад». */}
            <AnimatePresence>
              {sceneLocked && (
                <motion.div
                  key="collection-takeover"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.3, ease: [...EASE] } }}
                  transition={{ duration: 0.45, ease: [...EASE] }}
                  className="fixed inset-0 z-[75] overflow-hidden"
                  style={{ position: "fixed", inset: 0, zIndex: 75, background: "#FCFBF7" }}
                >
                  {/* мягкая виньетка — фон не выглядит пустым */}
                  <div
                    className="pointer-events-none absolute inset-0"
                    aria-hidden
                    style={{ background: "radial-gradient(64% 56% at 50% 46%, transparent 52%, rgba(140,109,31,0.10) 100%)" }}
                  />

                  {/* Кубок остался здесь: крупный, тёплый и живой — просто позади витрины */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center pt-3" aria-hidden>
                    <div className="relative flex items-center justify-center">
                      <div
                        className="absolute h-[560px] w-[820px] max-w-[96vw] rounded-full"
                        style={{
                          background: "radial-gradient(ellipse at center, rgba(226,185,59,0.22), rgba(226,185,59,0.07) 46%, transparent 72%)",
                          filter: "blur(26px)",
                        }}
                      />
                      <div className={reduce ? "relative" : "animate-float relative"} style={{ opacity: 0.34 }}>
                        <TrophyImage className="h-[340px] w-auto object-contain sm:h-[440px] lg:h-[470px]" alt="" />
                      </div>
                    </div>
                  </div>

                  {/* «Назад» — прямой слой захвата, всегда в левом верхнем углу экрана */}
                  <motion.button
                    initial={{ opacity: 0, x: reduce ? 0 : -18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    transition={{ duration: 0.4, delay: 0.12, ease: [...EASE] }}
                    onClick={() => setTrophyGone(false)}
                    aria-label="Вернуться к кубку"
                    className="back-inline absolute left-4 top-4 z-20"
                  >
                    <span aria-hidden>←</span> Назад
                  </motion.button>

                  {/* витрина плавно приближается ровно из центра экрана */}
                  <motion.div
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.93 }}
                    animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={reduce ? { opacity: 0, transition: { duration: 0.24 } } : { opacity: 0, scale: 0.96, transition: { duration: 0.32, ease: [...EASE] } }}
                    transition={{ duration: 0.8, ease: [...EASE] }}
                    style={{ transformOrigin: "50% 50%" }}
                    className="absolute inset-0 flex flex-col items-center justify-center px-4"
                  >
                    <div
                      id="diploma-grid"
                      className="scroll-thin grid max-h-[62vh] w-full max-w-[980px] grid-cols-2 gap-3 overflow-y-auto pb-1 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4"
                    >
                      {diplomas.map((d, i) => (
                        <motion.button
                          key={d.id}
                          onClick={() => setViewer(d)}
                          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 26, filter: "blur(6px)" }}
                          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                          transition={{ duration: 0.5, delay: 0.3 + i * 0.07, ease: [...EASE] }}
                          whileHover={reduce ? undefined : { y: -6 }}
                          className="group rounded-[18px] bg-white p-3.5 text-left"
                          style={{
                            boxShadow:
                              "0 22px 46px -18px rgba(35,33,29,0.3), 0 8px 20px -10px rgba(140,109,31,0.24), inset 0 0 0 1px rgba(201,162,39,0.28)",
                          }}
                        >
                          <p className="font-serif line-clamp-2 min-h-[34px] text-[13.5px] font-bold leading-snug text-[#23211D]">{d.title}</p>
                          {/* грамота в золотой винтажной раме */}
                          <div className="relative mx-auto mt-2.5 aspect-square w-full max-w-[190px]">
                            {d.image ? (
                              <img src={d.image} alt="" className="absolute left-1/4 top-1/4 h-1/2 w-1/2 object-cover" loading="lazy" />
                            ) : (
                              <div className="absolute left-1/4 top-1/4 flex h-1/2 w-1/2 flex-col items-center justify-center bg-[#FFFDF4] text-center">
                                <span className="font-calligraphy text-[22px] leading-none" style={{ color: placeColor(d.place) }}>{placeLabel(d.place)}</span>
                                <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#8C6D1F]">{d.subject || "грамота"}</span>
                              </div>
                            )}
                            <img src="/assets/frame-gold.jpg" alt="" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full object-cover" loading="lazy" />
                          </div>
                          <div className="mt-2.5 flex items-baseline justify-between gap-2">
                            <span className="font-serif text-[24px] font-bold leading-none" style={{ color: placeColor(d.place) }}>{placeLabel(d.place)}</span>
                            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#8A8478]">{placeStatusText(d.place)}</span>
                          </div>
                          <p className="mt-1.5 truncate text-[11px] font-semibold text-[#5C574D]">{d.subject} · {d.year}</p>
                        </motion.button>
                      ))}
                    </div>

                    {/* гравированная строка под витриной */}
                    <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.3em] text-[#B8A468]">
                      Коллекция · {diplomas.length} {diplomas.length === 1 ? "грамота" : diplomas.length < 5 ? "грамоты" : "грамот"}
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* экран создания */}
      <AnimatePresence>
        {mode === "create" && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(14px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            transition={{ duration: 0.34, ease: [...EASE] }}
            className="fixed inset-0 z-[65] overflow-y-auto"
            style={{ background: "rgba(252,251,247,0.96)" }}
          >
            <BackButton onClick={() => setConfirmCancel(true)} />
            <motion.div
              initial={{ scale: reduce ? 1 : 0.9, y: reduce ? 0 : 60, rotateX: reduce ? 0 : 8, filter: "blur(16px)" }}
              animate={{ scale: 1, y: 0, rotateX: 0, filter: "blur(0px)" }}
              exit={{ scale: reduce ? 1 : 0.93, y: reduce ? 0 : 40, rotateX: reduce ? 0 : 6, filter: "blur(12px)" }}
              transition={{ duration: 0.44, ease: [...EASE] }}
              style={{ transformOrigin: "center top", transformPerspective: 1100 }}
              className="mx-auto max-w-[700px] px-4 pb-20 pt-[120px]"
            >
              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.34, ease: [...EASE] }}
                className="text-center text-[12px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]"
              >
                Новая победа
              </motion.p>
              <motion.h2
                initial={{ opacity: 0, y: 22, scale: 0.96, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                transition={{ delay: 0.18, duration: 0.42, ease: [...EASE] }}
                className="font-calligraphy gold-text calligraphy-display mt-2 text-center text-[clamp(48px,7vw,72px)]"
              >
                Создать грамоту
              </motion.h2>
              <div className="mt-6">
                <DiplomaForm
                  initial={
                    editing
                      ? {
                          title: editing.title,
                          place: editing.place === "participant" ? "" : String(editing.place),
                          isParticipant: editing.place === "participant",
                          subject: editing.subject,
                          image: editing.image,
                          olympiad: editing.olympiad,
                          level: editing.level,
                          year: String(editing.year),
                          date: editing.date,
                          comment: editing.comment,
                        }
                      : {}
                  }
                  editingId={editing?.id}
                  onSave={saveDiploma}
                  onDraft={saveDraft}
                  onCancel={(dirty) => {
                    if (dirty) setConfirmCancel(true);
                    else {
                      setMode("idle");
                      setEditing(null);
                    }
                  }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* успех */}
      <AnimatePresence>
        {mode === "success" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-white/90 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20, filter: "blur(8px)" }}
              animate={{ scale: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.34, ease: [...EASE] }}
              className="flex flex-col items-center rounded-[28px] bg-white px-12 py-10 shadow-[0_30px_80px_-20px_rgba(140,109,31,0.4)]"
            >
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#E2B93B] to-[#8C6D1F] text-[28px] text-white">✓</span>
              <p className="font-calligraphy gold-text mt-4 text-[44px]">Готово</p>
              <p className="text-[14px] text-[#5C574D]">Грамота уже в твоей коллекции</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* просмотр грамоты */}
      <AnimatePresence>
        {viewer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [...EASE] }}
            className="fixed inset-0 z-[65] overflow-y-auto bg-[#FCFBF7]"
          >
            <BackButton onClick={() => setViewer(null)} />
            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 30, scale: reduce ? 1 : 0.97, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduce ? 0 : 20, scale: reduce ? 1 : 0.98, filter: "blur(8px)" }}
              transition={{ duration: 0.34, ease: [...EASE] }}
              className="mx-auto grid max-w-[920px] gap-6 px-4 pb-16 pt-[140px] md:grid-cols-[1.1fr_1fr]"
            >
              <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_24px_60px_-20px_rgba(35,33,29,0.25)]">
                {viewer.image ? (
                  <img src={viewer.image} alt={viewer.title} className="max-h-[520px] w-full object-contain bg-[#F8F6F0]" />
                ) : (
                  <div className="flex min-h-[380px] flex-col items-center justify-center bg-gradient-to-br from-[#FFFDF4] to-[#F3E6BE] p-10 text-center">
                    <span className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]">{viewer.subject}</span>
                    <span className="font-calligraphy mt-2 text-[110px] leading-none" style={{ color: placeColor(viewer.place) }}>{placeLabel(viewer.place)}</span>
                    <span className="mt-1 text-[13px] font-bold uppercase tracking-widest text-[#8A8478]">{placeStatusText(viewer.place)}</span>
                  </div>
                )}
              </div>
              <div className="rounded-[22px] bg-white p-6 shadow-[0_24px_60px_-20px_rgba(35,33,29,0.2)] sm:p-8">
                <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#8C6D1F]">{viewer.level} · {viewer.year}</p>
                <h3 className="mt-2 text-[24px] font-extrabold leading-tight text-[#23211D]">{viewer.title}</h3>
                <div className="mt-4 space-y-2.5 text-[14px] text-[#3E3B35]">
                  <p><span className="font-bold text-[#8A8478]">Предмет: </span>{viewer.subject || "—"}</p>
                  <p><span className="font-bold text-[#8A8478]">Олимпиада: </span>{viewer.olympiad || "—"}</p>
                  <p><span className="font-bold text-[#8A8478]">Место: </span><span className="font-extrabold" style={{ color: placeColor(viewer.place) }}>{placeLabel(viewer.place)} · {placeStatusText(viewer.place)}</span></p>
                  <p className="flex items-center gap-2"><CalendarDays size={15} className="text-[#B8860B]" />{formatDate(viewer.date)}</p>
                  {viewer.comment && <p className="rounded-[14px] bg-[#F8F6F0] p-3 text-[13.5px] leading-relaxed text-[#5C574D]">{viewer.comment}</p>}
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  <button
                    className="btn-gold-solid inline-flex items-center gap-2"
                    onClick={() => {
                      setEditing(viewer);
                      setViewer(null);
                      setMode("create");
                    }}
                  >
                    <Pencil size={15} /> Редактировать
                  </button>
                  <button className="btn-soft inline-flex items-center gap-2" onClick={() => fromDiplomaToNote(viewer)}>
                    <Sparkles size={15} /> В заметку
                  </button>
                  <button className="btn-ghost inline-flex items-center gap-2 !text-[#9A5B1E]" onClick={() => setConfirmDelete(viewer)}>
                    <Trash2 size={15} /> Удалить
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {confirmDelete && (
        <motion.div className="fixed inset-0 z-[90] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[#23211D]/40 backdrop-blur-sm" onClick={() => setConfirmDelete(null)} />
          <div className="relative w-full max-w-[420px] rounded-[22px] bg-white p-7 shadow-2xl">
            <h3 className="text-[18px] font-extrabold">Удалить грамоту?</h3>
            <p className="mt-2 text-[14px] text-[#5C574D]">«{confirmDelete.title}» исчезнет из коллекции. Это действие нельзя отменить.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirmDelete(null)}>Отмена</button>
              <button
                className="btn-gold-solid"
                onClick={() => {
                  setDiplomas((p) => p.filter((d) => d.id !== confirmDelete.id));
                  setViewer(null);
                  setConfirmDelete(null);
                  onToast("Грамота удалена");
                }}
              >
                Удалить
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {confirmCancel && (
        <motion.div className="fixed inset-0 z-[90] flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <div className="absolute inset-0 bg-[#23211D]/40 backdrop-blur-sm" onClick={() => setConfirmCancel(false)} />
          <div className="relative w-full max-w-[420px] rounded-[22px] bg-white p-7 shadow-2xl">
            <h3 className="text-[18px] font-extrabold">Выйти без сохранения?</h3>
            <p className="mt-2 text-[14px] text-[#5C574D]">В форме есть несохранённые данные. Сохрани черновик, чтобы не потерять.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirmCancel(false)}>Остаться</button>
              <button
                className="btn-gold-solid"
                onClick={() => {
                  setConfirmCancel(false);
                  setMode("idle");
                  setEditing(null);
                }}
              >
                Выйти
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {mode === "idle" && diplomas.length > 0 && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={() => { setEditing(null); setMode("create"); }}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13.5px] font-bold text-[#6E5516] shadow-[0_12px_30px_-12px_rgba(35,33,29,0.25)] transition hover:-translate-y-0.5"
          >
            <X size={14} className="rotate-45" /> Новая грамота
          </button>
        </div>
      )}
    </div>
  );
}
