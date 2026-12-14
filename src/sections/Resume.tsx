import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, FileText, Printer } from "lucide-react";
import { memo, useMemo, useRef, useState } from "react";
import { UNIVERSITIES } from "../data/universities";
import type { AtlasStore } from "../hooks/useAtlas";
import { EASE, checklistProgress, placeLabel, placeStatusText, plural, userAvg1, userTotal3 } from "../utils/atlas";
import { allowAction, clickGuard, sanitizeMultiline, sanitizeText } from "../utils/security";

const STEPS = ["Личные данные", "Цель", "Достижения", "Подготовка", "Просмотр"] as const;

function FolderVisual({ onOpen, reduce }: { onOpen: () => void; reduce: boolean }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [near, setNear] = useState(false);
  const raf = useRef(0);

  const onMove = (e: React.MouseEvent) => {
    if (reduce || !areaRef.current) return;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const r = areaRef.current!.getBoundingClientRect();
      // центр папки — математически точно центр зоны
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const R = Math.max(r.width, r.height) * 0.75; // радиус притяжения
      if (dist < R && dist > 1) {
        const k = 1 - dist / R; // 0..1 — ближе = сильнее
        const pull = Math.min(30, 8 + k * 26); // px
        setShift({ x: (dx / dist) * pull * k, y: (dy / dist) * pull * k });
        setNear(true);
      } else {
        setShift({ x: 0, y: 0 });
        setNear(false);
      }
    });
  };

  return (
    <div
      ref={areaRef}
      onMouseMove={onMove}
      onMouseLeave={() => {
        cancelAnimationFrame(raf.current);
        setShift({ x: 0, y: 0 });
        setNear(false);
      }}
      className="relative flex flex-col items-center"
    >
      <motion.button
        onClick={onOpen}
        aria-label="Открыть и напечатать резюме"
        initial={false}
        animate={{ x: shift.x, y: shift.y, scale: near ? 1.035 : 1, rotate: shift.x * 0.06 }}
        transition={{ type: "spring", stiffness: 210, damping: 19, mass: 0.7 }}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        className="relative cursor-pointer bg-transparent"
        style={{ border: "none" }}
      >
        <motion.img
          src="/assets/folder.png"
          alt="Золотая папка с листами резюме"
          draggable={false}
          loading="lazy"
          decoding="async"
          animate={reduce ? undefined : { y: [0, -7, 0] }}
          transition={reduce ? undefined : { duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="h-auto w-[300px] object-contain sm:w-[360px]"
          style={{ filter: "drop-shadow(0 30px 26px rgba(122,92,18,0.30)) saturate(1.05)", background: "transparent" }}
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
        {/* плоскость = мягкая тень */}
        <motion.div
          aria-hidden
          className="mx-auto -mt-3 h-[26px] w-[72%]"
          animate={{ scaleX: near ? 0.92 : 1, opacity: near ? 0.9 : 0.75 }}
          transition={{ duration: 0.35, ease: [...EASE] }}
          style={{ background: "radial-gradient(ellipse at center, rgba(58,44,8,0.32), transparent 70%)", filter: "blur(6px)" }}
        />
        <span
          className={`pointer-events-none absolute -right-2 top-2 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest transition-opacity duration-300 ${
            near ? "bg-[#8C6D1F] text-white opacity-100" : "bg-white/90 text-[#8C6D1F] opacity-0"
          }`}
          aria-hidden
        >
          печатать
        </span>
      </motion.button>
    </div>
  );
}

const Field = memo(function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  maxLen,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  multiline?: boolean;
  maxLen: number;
}) {
  return (
    <div>
      <label className="label-atlas">{label}</label>
      {multiline ? (
        <textarea className="input-atlas" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.slice(0, maxLen))} rows={3} />
      ) : (
        <input className="input-atlas" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value.slice(0, maxLen))} maxLength={maxLen} />
      )}
    </div>
  );
});

export default function Resume({ store, onToast }: { store: AtlasStore; onToast: (t: string) => void }) {
  const { diplomas, notes, profile, favs, resume, setResume } = store;
  const [step, setStep] = useState(0);
  const [includeIds, setIncludeIds] = useState<string[] | null>(null);
  const reduce = useReducedMotion();

  const set = (patch: Partial<typeof resume>) => setResume((p) => ({ ...p, ...patch, updatedAt: Date.now() }));

  // --- точные агрегаты ---
  const agg = useMemo(() => {
    const sorted = [...diplomas].sort((a, b) => {
      const rank = (d: (typeof diplomas)[number]) => (d.place === "participant" ? 999 : (d.place as number));
      return rank(a) - rank(b) || b.year - a.year || b.createdAt - a.createdAt;
    });
    const mocks = notes.filter((n) => n.type === "mock" && n.mockScore != null);
    const bestBySubject = new Map<string, number>();
    for (const m of mocks) {
      if (!m.subject || m.mockScore == null) continue;
      bestBySubject.set(m.subject, Math.max(bestBySubject.get(m.subject) ?? 0, m.mockScore));
    }
    const total3 = userTotal3(profile.subjects.map((s) => s.score));
    const avg1 = userAvg1(profile.subjects.map((s) => s.score));
    const activeGoals = notes.filter((n) => (n.type === "goal" || n.type === "olympiad") && !n.done && !n.archived);
    const donePct = notes.length
      ? Math.round((notes.filter((n) => n.done).length / notes.length) * 100)
      : 0;
    const checklist = notes.reduce(
      (a, n) => {
        const p = checklistProgress(n);
        return { done: a.done + p.done, total: a.total + p.total };
      },
      { done: 0, total: 0 }
    );
    const favUnis = UNIVERSITIES.filter((u) => favs.includes(u.id));
    return { sorted, mocks, bestBySubject, total3, avg1, activeGoals, donePct, checklist, favUnis };
  }, [diplomas, notes, profile, favs]);

  const chosen = includeIds == null ? agg.sorted.slice(0, 5) : agg.sorted.filter((d) => includeIds.includes(d.id));

  const toggleInclude = (id: string) => {
    setIncludeIds((prev) => {
      const base = prev == null ? agg.sorted.slice(0, 5).map((d) => d.id) : [...prev];
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id].slice(0, 8);
    });
  };

  const fullName = sanitizeText(resume.fullName, 80);
  const readyPct = useMemo(() => {
    let got = 0;
    const total = 5;
    if (fullName.trim()) got++;
    if (sanitizeText(resume.goal, 300).trim() || profile.direction) got++;
    if (chosen.length > 0) got++;
    if (agg.total3 != null || agg.mocks.length > 0) got++;
    if (sanitizeText(resume.contact, 120).trim() || sanitizeText(resume.city, 60).trim()) got++;
    return Math.round((got / total) * 100);
  }, [fullName, resume.goal, resume.contact, resume.city, profile.direction, chosen.length, agg.total3, agg.mocks.length]);

  const doPrint = () => {
    if (!clickGuard("resume-print", 800)) return;
    if (!allowAction("resume-print", 6, 60_000)) {
      onToast("Печать ограничена: не чаще 6 раз в минуту");
      return;
    }
    document.body.classList.add("printing-resume");
    setTimeout(() => window.print(), 60);
    setTimeout(() => document.body.classList.remove("printing-resume"), 1200);
  };

  const openFromFolder = () => {
    if (!fullName.trim()) {
      setStep(0);
      document.getElementById("resume-form")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      onToast("Сначала подпиши резюме — шаг 1");
      return;
    }
    setStep(4);
    setTimeout(() => {
      document.getElementById("resume-preview")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }, 250);
  };

  const next = () => {
    if (!clickGuard("resume-step")) return;
    if (step === 0 && !fullName.trim()) {
      onToast("Укажи имя — без него резюме не соберётся");
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  return (
    <div className="mx-auto w-full max-w-[920px] pb-6 pt-14">
      <div className="flex flex-col items-center text-center">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.26em] text-[#B9B2A3]">Атлас · итог пути</p>
        <h2 className="font-calligraphy gold-text calligraphy-display mt-2 w-full text-[clamp(50px,8vw,84px)]">Напечатать резюме</h2>
        <p className="mt-5 max-w-[520px] text-[15px] leading-relaxed text-[#5C574D]">
          Соберём деловой документ из твоих грамот, пробников и целей. Резюме растёт поэтапно — чем больше данных, тем оно полнее.
        </p>
        <div className="mt-3 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[12px] font-bold text-[#8C6D1F] shadow-[0_10px_26px_-12px_rgba(35,33,29,0.25)]">
          <FileText size={13} /> Готовность: {readyPct}% · {diplomas.length} {plural(diplomas.length, ["грамота", "грамоты", "грамот"])}
        </div>
      </div>

      <div className="mt-8 grid items-start gap-5 md:grid-cols-[380px_1fr]">
        {/* Папка */}
        <div className="card-premium flex flex-col items-center p-6">
          <FolderVisual onOpen={openFromFolder} reduce={!!reduce} />
          <p className="mt-4 max-w-[300px] text-center text-[13px] leading-relaxed text-[#8A8478]">
            Подведи курсор — папка потянется к нему. Нажми — откроется просмотр и печать.
          </p>
          <button
            className="btn-gold-solid mt-4 inline-flex w-full items-center justify-center gap-2"
            onClick={() => {
              setStep(0);
              setTimeout(() => document.getElementById("resume-form")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }), 120);
            }}
          >
            Составить резюме <ArrowRight size={15} />
          </button>
          <button className="btn-soft mt-2 inline-flex w-full items-center justify-center gap-2" onClick={doPrint}>
            <Printer size={15} /> Печать
          </button>
        </div>

        {/* Пошаговая форма */}
        <div id="resume-form" className="card-premium scroll-mt-32 p-6 sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#8C6D1F]">
              Шаг {step + 1} из {STEPS.length} · {STEPS[step]}
            </p>
            <span className="text-[11.5px] font-bold text-[#8A8478]">{readyPct}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#F3EEDF]">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#8C6D1F] to-[#E2B93B]"
              initial={false}
              animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              transition={{ duration: 0.45, ease: [...EASE] }}
            />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {STEPS.map((s, i) => (
              <button
                key={s}
                onClick={() => setStep(i)}
                aria-current={i === step}
                className={`rounded-full px-3 py-1.5 text-[11.5px] font-bold transition ${i === step ? "bg-[#8C6D1F] text-white" : i < step ? "bg-[#F6ECD0] text-[#6E5516]" : "bg-[#F8F6F0] text-[#8A8478]"}`}
              >
                {i < step ? "✓ " : ""}
                {s}
              </button>
            ))}
          </div>

          <div className="mt-5 min-h-[280px]">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step}
                initial={{ opacity: 0, x: reduce ? 0 : 34, filter: "blur(10px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: reduce ? 0 : -26, filter: "blur(8px)" }}
                transition={{ duration: 0.36, ease: [...EASE] }}
              >
                {step === 0 && (
                  <div className="space-y-4">
                    <Field label="Фамилия и имя" value={resume.fullName} onChange={(v) => set({ fullName: v })} placeholder="Например, Сагайдак Руслан" maxLen={80} />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Класс" value={resume.grade} onChange={(v) => set({ grade: v })} placeholder="8 «В» класс" maxLen={40} />
                      <Field label="Школа" value={resume.school} onChange={(v) => set({ school: v })} placeholder="Школа №…" maxLen={120} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Город" value={resume.city} onChange={(v) => set({ city: v })} placeholder="Город" maxLen={60} />
                      <Field label="Контакт" value={resume.contact} onChange={(v) => set({ contact: v })} placeholder="Телефон или e-mail (необязательно)" maxLen={120} />
                    </div>
                  </div>
                )}
                {step === 1 && (
                  <div className="space-y-4">
                    <Field
                      label="Профессиональная цель"
                      value={resume.goal}
                      onChange={(v) => set({ goal: v })}
                      placeholder="Например, поступить на прикладную математику, усилить олимпиадный профиль…"
                      multiline
                      maxLen={600}
                    />
                    <div className="rounded-[14px] bg-[#F8F6F0] p-4 text-[13px] leading-relaxed text-[#5C574D]">
                      Подсказка из профиля: <b>{profile.direction || "направление пока не выбрано"}</b>
                      {agg.total3 != null && (
                        <>
                          {" "}· сумма за 3 предмета <b>{agg.total3}</b> (средний <b>{agg.avg1}</b>)
                        </>
                      )}
                      . Цель попадёт в шапку резюме официально-деловым языком.
                    </div>
                    <Field label="Ключевые навыки" value={resume.skills} onChange={(v) => set({ skills: v })} placeholder="Например, Python, анализ данных, публичные выступления" multiline maxLen={600} />
                  </div>
                )}
                {step === 2 && (
                  <div>
                    <p className="text-[13px] font-bold text-[#3E3B35]">Выбери до 8 достижений — они встанут в резюме по старшинству награды.</p>
                    {agg.sorted.length === 0 ? (
                      <p className="mt-3 rounded-[14px] bg-[#F8F6F0] p-4 text-[13px] text-[#8A8478]">Грамот пока нет — добавь первую в «Личном кабинете», и она подтянется сюда сама.</p>
                    ) : (
                      <ul className="mt-3 max-h-[260px] space-y-2 overflow-y-auto scroll-thin pr-1">
                        {agg.sorted.map((d) => {
                          const on = (includeIds == null ? agg.sorted.slice(0, 5).map((x) => x.id) : includeIds).includes(d.id);
                          return (
                            <li key={d.id}>
                              <button
                                onClick={() => toggleInclude(d.id)}
                                aria-pressed={on}
                                className={`flex w-full items-center gap-3 rounded-[14px] p-3 text-left transition ${on ? "bg-[#FFF3C9]" : "bg-[#F8F6F0] hover:bg-[#F3EEDF]"}`}
                              >
                                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${on ? "bg-[#B8860B] text-white" : "bg-white text-[#B8860B]"}`}>
                                  {on ? "✓" : ""}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[13.5px] font-extrabold text-[#23211D]">
                                    {placeLabel(d.place)} · {d.title}
                                  </span>
                                  <span className="block truncate text-[12px] text-[#8A8478]">
                                    {d.subject} · {d.olympiad} · {d.year}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
                {step === 3 && (
                  <div className="space-y-3 text-[13.5px] leading-relaxed text-[#3E3B35]">
                    <div className="rounded-[14px] bg-[#F8F6F0] p-4">
                      <p className="font-extrabold">ЕГЭ и пробники (автоматически)</p>
                      {profile.subjects.filter((s) => s.score != null).length === 0 && agg.mocks.length === 0 ? (
                        <p className="mt-1 text-[#8A8478]">Баллов пока нет — заполни профиль в «ВУЗах» и добавь пробник в «Заметках».</p>
                      ) : (
                        <ul className="mt-2 space-y-1">
                          {profile.subjects.map((s, i) => (
                            <li key={i}>
                              {s.subject}: <b>{s.score ?? "—"}</b>
                              {agg.bestBySubject.get(s.subject) != null && <span className="text-[#8A8478]"> · лучший пробник {agg.bestBySubject.get(s.subject)}</span>}
                            </li>
                          ))}
                          {agg.total3 != null && (
                            <li>
                              Сумма за 3 предмета: <b>{agg.total3}</b> · средний <b>{agg.avg1}</b>
                            </li>
                          )}
                        </ul>
                      )}
                    </div>
                    <div className="rounded-[14px] bg-[#F8F6F0] p-4">
                      <p className="font-extrabold">Цели и вузы (автоматически)</p>
                      <p className="mt-1">
                        {agg.activeGoals.length > 0 ? (
                          <>
                            Активных целей: <b>{agg.activeGoals.length}</b> — «{agg.activeGoals[0].title}»
                          </>
                        ) : (
                          "Активных целей пока нет."
                        )}
                      </p>
                      <p className="mt-1">
                        {agg.favUnis.length > 0 ? (
                          <>
                            В избранном: <b>{agg.favUnis.map((u) => u.short).join(", ")}</b>
                          </>
                        ) : (
                          "Избранных вузов пока нет."
                        )}
                      </p>
                    </div>
                  </div>
                )}
                {step === 4 && (
                  <div>
                    <p className="text-[13px] font-bold text-[#3E3B35]">Финальный просмотр — именно этот лист уйдёт на печать.</p>
                    <div id="resume-preview" className="scroll-mt-32">
                      <ResumePaper
                        resume={{ ...resume, fullName, goal: sanitizeMultiline(resume.goal, 600), skills: sanitizeMultiline(resume.skills, 600) }}
                        chosen={chosen}
                        agg={agg}
                        profileDirection={profile.direction}
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-5 flex gap-2">
            {step > 0 && (
              <button className="btn-ghost" onClick={() => setStep((s) => Math.max(0, s - 1))}>
                Назад
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button className="btn-gold-solid flex-1" onClick={next}>
                Далее · {STEPS[step + 1]}
              </button>
            ) : (
              <button
                className="btn-gold-solid flex-1 inline-flex items-center justify-center gap-2"
                onClick={() => {
                  if (!allowAction("resume-save-print", 10, 60_000)) {
                    onToast("Слишком часто. Пауза 1 минута");
                    return;
                  }
                  doPrint();
                }}
              >
                <Printer size={15} /> Напечатать резюме
              </button>
            )}
          </div>
        </div>
      </div>

      {/* дублирующий предпросмотр вне шагов — для печати */}
      <div className="hidden">
        <div id="resume-print-root">
          <ResumePaper
            resume={{ ...resume, fullName, goal: sanitizeMultiline(resume.goal, 600), skills: sanitizeMultiline(resume.skills, 600) }}
            chosen={chosen}
            agg={agg}
            profileDirection={profile.direction}
          />
        </div>
      </div>
    </div>
  );
}

export const ResumePaper = memo(function ResumePaper({
  resume,
  chosen,
  agg,
  profileDirection,
}: {
  resume: { fullName: string; grade: string; school: string; city: string; contact: string; goal: string; skills: string };
  chosen: { title: string; place: string | number | "participant"; subject: string; olympiad: string; level: string; year: number; date: string }[];
  agg: { total3: number | null; avg1: number | null; bestBySubject: Map<string, number>; activeGoals: { title: string }[]; favUnis: { short: string; city: string }[]; checklist: { done: number; total: number }; donePct: number };
  profileDirection: string;
}) {
  const today = new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const goalText =
    resume.goal.trim() ||
    (profileDirection ? `Поступление по направлению «${profileDirection}», системная подготовка к ЕГЭ и развитие олимпиадного профиля.` : "Системная подготовка к ЕГЭ, развитие олимпиадного профиля и поступление на выбранное направление.");
  return (
    <article className="resume-paper mt-4 rounded-[18px] bg-white p-7 text-left shadow-[0_24px_60px_-24px_rgba(35,33,29,0.3)] sm:p-9" aria-label="Предпросмотр резюме">
      <header>
        <p className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#8C6D1F]">Резюме ученика · АТЛАС</p>
        <h3 className="mt-1 font-serif text-[30px] font-bold leading-tight text-[#23211D]">{resume.fullName.trim() || "Фамилия Имя"}</h3>
        <p className="mt-1 text-[13px] font-semibold text-[#5C574D]">
          {[resume.grade.trim(), resume.school.trim(), resume.city.trim()].filter(Boolean).join(" · ") || "Класс · школа · город"}
        </p>
        {resume.contact.trim() && <p className="mt-0.5 text-[13px] text-[#5C574D]">Контакт: {resume.contact.trim()}</p>}
        <div className="hairline-gold my-4" aria-hidden />
      </header>
      <section>
        <h4 className="resume-h">Профессиональная цель</h4>
        <p className="resume-p">{goalText}</p>
      </section>
      <section className="mt-4">
        <h4 className="resume-h">Образование и подготовка</h4>
        <ul className="resume-list">
          <li>
            Обучение: {resume.grade.trim() || "—"}
            {resume.school.trim() ? `, ${resume.school.trim()}` : ""}. Профиль — {profileDirection || "определяется"}.
          </li>
          {agg.total3 != null ? (
            <li>
              Текущая сумма за три предмета — {agg.total3} из 300 (средний балл {agg.avg1}). Расчёт: среднее × 3, округление до целого.
            </li>
          ) : (
            <li>Баллы ЕГЭ вносятся в разделе «ВУЗЫ» и автоматически подтягиваются в резюме.</li>
          )}
          {agg.bestBySubject.size > 0 && <li>Лучшие пробники: {[...agg.bestBySubject.entries()].map(([k, v]) => `${k} — ${v}`).join("; ")}.</li>}
        </ul>
      </section>
      <section className="mt-4">
        <h4 className="resume-h">Достижения и олимпиады ({chosen.length})</h4>
        {chosen.length === 0 ? (
          <p className="resume-p">Раздел пополняется автоматически из «Личного кабинета» после добавления первой грамоты.</p>
        ) : (
          <ol className="resume-list">
            {chosen.map((d, i) => (
              <li key={i}>
                <b>
                  {typeof d.place === "string" ? d.place : `Место ${d.place}`} · {d.title}
                </b>{" "}
                — {d.subject}, {d.olympiad}, уровень {d.level}, {d.year} г. Статус: {typeof d.place === "string" ? d.place : placeStatusText(d.place as never)}.
              </li>
            ))}
          </ol>
        )}
      </section>
      <section className="mt-4">
        <h4 className="resume-h">Цели и поступление</h4>
        <ul className="resume-list">
          <li>
            {agg.activeGoals.length > 0 ? (
              <>
                В работе {agg.activeGoals.length} {plural(agg.activeGoals.length, ["цель", "цели", "целей"])}; ближайшая — «{agg.activeGoals[0].title}».
              </>
            ) : (
              "Индивидуальные цели фиксируются в разделе «Заметки»."
            )}
          </li>
          <li>
            {agg.favUnis.length > 0 ? (
              <>
                Рассматриваемые вузы: {agg.favUnis.map((u) => `${u.short} (${u.city})`).join(", ")}.
              </>
            ) : (
              "Целевые вузы подбираются в разделе «ВУЗЫ»."
            )}
          </li>
          {agg.checklist.total > 0 && (
            <li>
              Исполнительская дисциплина: выполнено {agg.checklist.done} из {agg.checklist.total} учебных пунктов ({Math.round((agg.checklist.done / agg.checklist.total) * 100)}%).
            </li>
          )}
        </ul>
      </section>
      {(resume.skills.trim() || true) && (
        <section className="mt-4">
          <h4 className="resume-h">Ключевые навыки</h4>
          <p className="resume-p">{resume.skills.trim() || "Заполняются на шаге «Цель»: предметные, цифровые и гибкие навыки."}</p>
        </section>
      )}
      <footer className="mt-5 flex items-center justify-between border-t border-[#F1EDE2] pt-3 text-[11px] text-[#8A8478]">
        <span>Сформировано в «АТЛАС», пробная версия 1.23 · {today}</span>
        <span className="inline-flex items-center gap-1 font-bold text-[#8C6D1F]">
          <Check size={12} /> данные только в этом браузере
        </span>
      </footer>
    </article>
  );
});


