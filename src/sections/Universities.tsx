import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, BedDouble, Building2, Coins, Heart, MapPin, Search, SlidersHorizontal, Sparkles, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { BackButton, UniversityImage } from "../components/atlas-ui";
import { DIRECTIONS, SUBJECTS } from "../data/subjects";
import { UNIVERSITIES } from "../data/universities";
import type { AtlasStore } from "../hooks/useAtlas";
import type { NoteItem, University } from "../types";
import { EASE, calcChance, chanceText, uid, userAvg1, userTotal3 } from "../utils/atlas";

function avgScore(store: AtlasStore): number | null {
  return userTotal3(store.profile.subjects.map((x) => x.score));
}
function avgOne(store: AtlasStore): number | null {
  return userAvg1(store.profile.subjects.map((x) => x.score));
}

export default function Universities({ store, onToast }: { store: AtlasStore; onToast: (t: string) => void }) {
  const { profile, setProfile, favs, setFavs, setNotes } = store;
  const [stage, setStage] = useState<"hero" | "profile" | "list">("hero");
  const [detail, setDetail] = useState<University | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("Все города");
  const [dir, setDir] = useState("Все направления");
  const [onlyDorm, setOnlyDorm] = useState(false);
  const [onlyBudgetFit, setOnlyBudgetFit] = useState(false);
  const [formF, setFormF] = useState("Любая");
  const [maxCost, setMaxCost] = useState(600000);
  const [sort, setSort] = useState<"score" | "cost" | "places">("score");
  const [onlyFav, setOnlyFav] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const reduce = useReducedMotion();

  const cities = useMemo(() => ["Все города", ...Array.from(new Set(UNIVERSITIES.map((u) => u.city)))], []);
  const dirs = useMemo(() => ["Все направления", ...Array.from(new Set(UNIVERSITIES.flatMap((u) => u.directions)))], []);

  // Математически точно: total3 — сумма трёх ЕГЭ (0–300), avg1 — средний балл (0–100).
  const userAvg = avgScore(store);
  const userOne = avgOne(store);

  const filtered = useMemo(() => {
    let arr = [...UNIVERSITIES];
    if (q.trim()) {
      const s = q.trim().toLowerCase().slice(0, 80);
      arr = arr.filter((u) => (u.name + u.short + u.city + u.directions.join(" ")).toLowerCase().includes(s));
    }
    if (city !== "Все города") arr = arr.filter((u) => u.city === city);
    if (dir !== "Все направления") arr = arr.filter((u) => u.directions.includes(dir));
    if (onlyDorm) arr = arr.filter((u) => u.dorm);
    if (formF !== "Любая") arr = arr.filter((u) => u.forms.includes(formF));
    arr = arr.filter((u) => u.cost <= maxCost);
    if (onlyFav) arr = arr.filter((u) => favs.includes(u.id));
    if (onlyBudgetFit && userAvg != null) arr = arr.filter((u) => userAvg + 12 >= u.passingScore);
    if (sort === "score") arr.sort((a, b) => b.passingScore - a.passingScore);
    if (sort === "cost") arr.sort((a, b) => a.cost - b.cost);
    if (sort === "places") arr.sort((a, b) => b.budgetPlaces - a.budgetPlaces);
    // лёгкое ранжирование под профиль
    if (profile.direction) {
      arr.sort((a, b) => {
        const as = a.directions.includes(profile.direction) ? 0 : 1;
        const bs = b.directions.includes(profile.direction) ? 0 : 1;
        return as - bs;
      });
    }
    return arr;
  }, [q, city, dir, onlyDorm, formF, maxCost, onlyFav, onlyBudgetFit, sort, favs, profile.direction, userAvg]);

  const openList = () => {
    setLoading(true);
    setStage("list");
    setTimeout(() => setLoading(false), 750);
  };

  const toggleFav = (id: string) => {
    setFavs((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const toggleCompare = (id: string) => {
    setCompare((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (p.length >= 3) {
        onToast("Можно сравнить не больше 3 вузов");
        return p;
      }
      return [...p, id];
    });
  };

  const createPlan = (u: University) => {
    const exams = u.programs[0]?.exams ?? ["Математика", "Русский язык"];
    const n: NoteItem = {
      id: uid("note"),
      type: "plan",
      title: `План подготовки: ${u.short}`,
      text: `Цель — ${u.directions[0]} в ${u.short} (${u.city}). Проходной ${u.passingScore} (${u.passingYear}). Готовлю: ${exams.join(", ")}.`,
      subject: exams[1] ?? exams[0] ?? "Математика",
      tags: ["поступление", u.short],
      checklist: [
        ...exams.map((e) => ({ id: uid("c"), text: `Довести ${e} до 75+`, done: false, subs: [] as never[] })),
        { id: uid("c"), text: "Следить за датами подачи документов", done: false, subs: [] },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dueDate: null,
      done: false,
      archived: false,
      linkedUniId: u.id,
      repeat: "none",
    };
    setNotes((p) => [n, ...p]);
    onToast("План подготовки создан в «Заметках»");
    setDetail(null);
    document.getElementById("notes")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <div className="pb-14 pt-16">
      {stage === "hero" && (
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 26, filter: "blur(8px)" }}
          whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.36, ease: [...EASE] }}
          className="flex flex-col items-center text-center"
        >
          <p className="text-[12px] font-bold uppercase tracking-[0.24em] text-[#8C6D1F]">Раздел 2 · Выбор пути</p>
          <h2 className="font-calligraphy mt-3 max-w-[720px] text-[clamp(40px,6.5vw,72px)] leading-[1.08] text-[#23211D]">
            <span className="gold-text">Поступление в вуз —</span>
            <br />
            <span className="gold-text">путь к цели</span>
          </h2>

          <div className="cv-auto relative mt-6 w-full max-w-[1020px]">
            <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-[120px] w-[70%] rounded-full bg-[#F3E6BE]/60 blur-3xl" aria-hidden />
            <UniversityImage
              alt="Светлое здание университета"
              className="relative mx-auto h-auto w-full max-w-[1040px] object-cover drop-shadow-[0_44px_54px_rgba(140,109,31,0.3)] [mix-blend-mode:multiply]"
            />
            <div className="pointer-events-none absolute inset-x-6 bottom-3 mx-auto h-8 rounded-full bg-[#3a2f12]/10 blur-xl" aria-hidden />
          </div>

          <div className="mt-8 flex w-full max-w-[880px] flex-col items-center justify-between gap-6 md:flex-row md:text-left">
            <div>
              <p className="text-[22px] font-extrabold text-[#23211D]">Найти подходящий вуз?</p>
              <p className="mt-1 max-w-[420px] text-[14px] leading-relaxed text-[#5C574D]">
                Рекомендации учитывают направление, баллы, город, бюджет и предпочтения.
              </p>
            </div>
            <div className="flex flex-col items-center md:items-end">
              <button className="btn-calligraphy !text-[clamp(28px,3.6vw,38px)]" onClick={() => setStage("profile")}>
                Подобрать вузы
              </button>
              <p className="mt-3 max-w-[320px] text-center text-[12.5px] leading-relaxed text-[#8A8478] md:text-right">
                Подбор — демонстрационный, на данных прошлых лет.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {stage === "profile" && (
        <motion.div
          initial={{ opacity: 0, y: reduce ? 0 : 26, scale: reduce ? 1 : 0.98, filter: "blur(8px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.34, ease: [...EASE] }}
          className="mx-auto max-w-[640px]"
        >
          <BackButton onClick={() => setStage("hero")} />
          <p className="pt-[136px] text-center text-[12px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]">Твои предпочтения</p>
          <h3 className="font-calligraphy gold-text mt-1 text-center text-[clamp(40px,6vw,60px)]">Профиль для подбора</h3>
          <div className="mt-6 rounded-[24px] bg-white p-6 shadow-[0_28px_70px_-24px_rgba(140,109,31,0.3)] sm:p-8">
            <ProfileForm
              profile={profile}
              onChange={(p) => setProfile({ ...p, updatedAt: Date.now() })}
              onSubmit={openList}
              onBack={() => setStage("hero")}
            />
          </div>
        </motion.div>
      )}

      {stage === "list" && (
        <motion.div
          initial={{ opacity: 0, scale: reduce ? 1 : 0.97, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.36, ease: [...EASE] }}
        >
          <BackButton onClick={() => setStage("hero")} />
          <div className="mx-auto max-w-[1080px] pt-[136px]">
            <div className="flex flex-col items-center text-center">
              <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]">Рекомендации · демо</p>
              <h3 className="font-calligraphy gold-text mt-1 text-[clamp(40px,6vw,62px)]">Подходящие вузы</h3>
              <p className="mt-2 max-w-[560px] text-[13.5px] leading-relaxed text-[#5C574D]">
                Оценка основана на проходных баллах прошлых лет и не гарантирует результат.
                {userAvg != null && (
                  <span className="font-bold text-[#6E5516]"> Твоя сумма за 3 предмета: {userAvg} · средний {userOne}.</span>
                )}
              </p>
            </div>

            <div className="mt-6 rounded-[22px] bg-white p-4 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)] sm:p-5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <label className="flex flex-1 items-center gap-2 rounded-[14px] bg-[#F8F6F0] px-3.5 py-2.5">
                  <Search size={16} className="shrink-0 text-[#8C6D1F]" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Поиск: название, город, направление…"
                    className="w-full bg-transparent text-[14px] outline-none placeholder:text-[#A39D90]"
                    aria-label="Поиск вузов"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={sort} onChange={(e) => setSort(e.target.value as never)} className="chip !cursor-pointer" aria-label="Сортировка">
                    <option value="score">Сначала с высоким баллом</option>
                    <option value="cost">Сначала дешевле</option>
                    <option value="places">Больше бюджетных мест</option>
                  </select>
                  <button className={`chip ${onlyFav ? "active" : ""}`} onClick={() => setOnlyFav((v) => !v)} aria-pressed={onlyFav}>
                    <Heart size={14} /> Избранное ({favs.length})
                  </button>
                  {compare.length > 0 && (
                    <button className="chip active" onClick={() => setShowCompare(true)}>
                      Сравнить ({compare.length})
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-[#8A8478]">
                  <SlidersHorizontal size={13} /> Фильтры
                </span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="chip !cursor-pointer" aria-label="Город">
                  {cities.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select value={dir} onChange={(e) => setDir(e.target.value)} className="chip !cursor-pointer" aria-label="Направление">
                  {dirs.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <select value={formF} onChange={(e) => setFormF(e.target.value)} className="chip !cursor-pointer" aria-label="Форма обучения">
                  {["Любая", "Очная", "Очно-заочная", "Заочная"].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                <button className={`chip ${onlyDorm ? "active" : ""}`} onClick={() => setOnlyDorm((v) => !v)} aria-pressed={onlyDorm}>
                  <BedDouble size={14} /> С общежитием
                </button>
                <button className={`chip ${onlyBudgetFit ? "active" : ""}`} onClick={() => setOnlyBudgetFit((v) => !v)} aria-pressed={onlyBudgetFit}>
                  Прохожу по баллам
                </button>
                <label className="chip !cursor-default">
                  <Wallet size={14} /> до {Math.round(maxCost / 1000)} тыс.
                  <input
                    type="range"
                    min={150000}
                    max={600000}
                    step={10000}
                    value={maxCost}
                    onChange={(e) => setMaxCost(Number(e.target.value))}
                    className="w-[90px] accent-[#B8860B]"
                    aria-label="Максимальная стоимость"
                  />
                </label>
              </div>
            </div>

            {loading ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="rounded-[20px] bg-white p-4 shadow-[0_16px_40px_-18px_rgba(35,33,29,0.2)]">
                    <div className="skeleton h-[150px] w-full" />
                    <div className="skeleton mt-4 h-[18px] w-3/4" />
                    <div className="skeleton mt-2 h-[14px] w-1/2" />
                    <div className="skeleton mt-3 h-[40px] w-full" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="mx-auto mt-8 max-w-[460px] rounded-[24px] bg-white p-10 text-center shadow-[0_24px_60px_-24px_rgba(35,33,29,0.25)]">
                <Building2 size={36} className="mx-auto text-[#C9A227]" strokeWidth={1.4} />
                <p className="mt-4 text-[17px] font-extrabold">Ничего не подошло</p>
                <p className="mt-1 text-[13.5px] text-[#8A8478]">Попробуй смягчить фильтры или изменить запрос.</p>
                <button
                  className="btn-soft mt-5"
                  onClick={() => {
                    setQ("");
                    setCity("Все города");
                    setDir("Все направления");
                    setOnlyDorm(false);
                    setOnlyFav(false);
                    setOnlyBudgetFit(false);
                    setMaxCost(600000);
                  }}
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((u, i) => (
                  <UniCard
                    key={u.id}
                    u={u}
                    index={i}
                    chance={calcChance(userAvg, u.passingScore)}
                    diff={userAvg != null ? userAvg - u.passingScore : null}
                    fav={favs.includes(u.id)}
                    inCompare={compare.includes(u.id)}
                    onFav={() => toggleFav(u.id)}
                    onCompare={() => toggleCompare(u.id)}
                    onOpen={() => setDetail(u)}
                  />
                ))}
              </div>
            )}
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {detail && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: [...EASE] }}
            className="fixed inset-0 z-[65] overflow-y-auto bg-[#FCFBF7]"
          >
            <BackButton onClick={() => setDetail(null)} />
            <UniDetail u={detail} userAvg={userAvg} onPlan={() => createPlan(detail)} onFav={() => toggleFav(detail.id)} fav={favs.includes(detail.id)} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCompare && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center">
            <div className="absolute inset-0 bg-[#23211D]/40 backdrop-blur-sm" onClick={() => setShowCompare(false)} />
            <motion.div
              initial={{ y: 40, scale: 0.97, filter: "blur(8px)" }}
              animate={{ y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ y: 30, scale: 0.98, filter: "blur(6px)" }}
              transition={{ duration: 0.32, ease: [...EASE] }}
              className="relative max-h-[86vh] w-full max-w-[760px] overflow-y-auto scroll-thin rounded-[24px] bg-white p-6 sm:p-8"
              role="dialog"
              aria-modal="true"
              aria-label="Сравнение вузов"
            >
              <h3 className="font-calligraphy gold-text text-[42px]">Сравнение</h3>
              {compare.length < 2 ? (
                <p className="mt-2 text-[14px] text-[#5C574D]">Выбери ещё хотя бы один вуз — сравнивать можно 2–3.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-[13.5px]">
                    <thead>
                      <tr>
                        <th className="py-2 pr-3 font-bold text-[#8A8478]">Параметр</th>
                        {compare.map((id) => {
                          const u = UNIVERSITIES.find((x) => x.id === id)!;
                          return (
                            <th key={id} className="px-3 py-2 font-extrabold text-[#23211D]">
                              {u.short}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="[&_td]:shadow-[0_-1px_0_rgba(201,162,39,0.16)] [&_th]:shadow-[0_-1px_0_rgba(201,162,39,0.16)]">
                      {(
                        [
                          ["Город", (u: University) => u.city],
                          ["Проходной (бюджет)", (u: University) => `${u.budgetScore} · ${u.budgetYear}`],
                          ["Бюджетных мест", (u: University) => String(u.budgetPlaces)],
                          ["Стоимость", (u: University) => `${u.cost.toLocaleString("ru-RU")} ₽`],
                          ["Общежитие", (u: University) => (u.dorm ? "Есть" : "Нет")],
                          ["Конкурс", (u: University) => `${u.contest} чел/место`],
                        ] as [string, (u: University) => string][]
                      ).map(([label, fn]) => (
                        <tr key={label}>
                          <th className="py-2.5 pr-3 font-semibold text-[#8A8478]">{label}</th>
                          {compare.map((id) => (
                            <td key={id} className="px-3 py-2.5 font-semibold text-[#3E3B35]">
                              {fn(UNIVERSITIES.find((x) => x.id === id)!)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button className="btn-ghost" onClick={() => setCompare([])}>Очистить</button>
                <button className="btn-gold-solid" onClick={() => setShowCompare(false)}>Готово</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileForm({
  profile,
  onChange,
  onSubmit,
  onBack,
}: {
  profile: AtlasStore["profile"];
  onChange: (p: AtlasStore["profile"]) => void;
  onSubmit: () => void;
  onBack: () => void;
}) {
  const [err, setErr] = useState("");
  const set = (patch: Partial<AtlasStore["profile"]>) => onChange({ ...profile, ...patch });

  const setSubj = (i: number, patch: Partial<{ subject: string; score: number | null }>) => {
    const arr = [...profile.subjects];
    arr[i] = { ...arr[i], ...patch };
    set({ subjects: arr });
  };

  return (
    <div className="space-y-5">
      <div>
        <label className="label-atlas" htmlFor="prof-dir">Желаемое направление *</label>
        <select
          id="prof-dir"
          className="input-atlas"
          value={profile.direction}
          onChange={(e) => {
            set({ direction: e.target.value });
            setErr("");
          }}
        >
          <option value="">Выбери направление…</option>
          {DIRECTIONS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        {err && <p className="field-error">{err}</p>}
      </div>
      <div>
        <span className="label-atlas">Предметы ЕГЭ и примерные баллы</span>
        <div className="space-y-2">
          {profile.subjects.map((s, i) => (
            <div key={i} className="flex gap-2">
              <select value={s.subject} onChange={(e) => setSubj(i, { subject: e.target.value })} className="input-atlas flex-1" aria-label={`Предмет ${i + 1}`}>
                {SUBJECTS.slice(0, 60).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input
                inputMode="numeric"
                placeholder="Балл"
                value={s.score ?? ""}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d]/g, "").slice(0, 3);
                  setSubj(i, { score: v === "" ? null : Math.min(100, Number(v)) });
                }}
                className="input-atlas !w-[92px] text-center"
                aria-label={`Балл ${i + 1}`}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label-atlas" htmlFor="prof-city">Город / регионы</label>
          <input id="prof-city" className="input-atlas" placeholder="Например, Москва" value={profile.cities} onChange={(e) => set({ cities: e.target.value })} />
        </div>
        <div>
          <label className="label-atlas" htmlFor="prof-form">Формат обучения</label>
          <select id="prof-form" className="input-atlas" value={profile.studyForm} onChange={(e) => set({ studyForm: e.target.value })}>
            {["Очная", "Очно-заочная", "Заочная", "Любая"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={`chip ${profile.allowPaid ? "active" : ""}`} onClick={() => set({ allowPaid: !profile.allowPaid })} aria-pressed={profile.allowPaid}>
          <Wallet size={14} /> Готов платно
        </button>
        <button className={`chip ${profile.dormImportant ? "active" : ""}`} onClick={() => set({ dormImportant: !profile.dormImportant })} aria-pressed={profile.dormImportant}>
          <BedDouble size={14} /> Важно общежитие
        </button>
        <button className={`chip ${profile.olympInterest ? "active" : ""}`} onClick={() => set({ olympInterest: !profile.olympInterest })} aria-pressed={profile.olympInterest}>
          <Sparkles size={14} /> Интерес к олимпиадам
        </button>
      </div>
      <div>
        <label className="label-atlas" htmlFor="prof-desired">Желаемые вузы</label>
        <input id="prof-desired" className="input-atlas" placeholder="Например, ИТМО, ВШЭ" value={profile.desiredUnis} onChange={(e) => set({ desiredUnis: e.target.value })} />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          className="btn-gold-solid flex-1"
          onClick={() => {
            if (!profile.direction) {
              setErr("Выбери направление — это единственное обязательное поле.");
              return;
            }
            onSubmit();
          }}
        >
          Подобрать вузы
        </button>
        <button className="btn-ghost" onClick={onBack}>
          Назад
        </button>
      </div>
    </div>
  );
}

export function UniCard({
  u,
  index,
  chance,
  diff,
  fav,
  inCompare,
  onFav,
  onCompare,
  onOpen,
}: {
  u: University;
  index: number;
  chance: ReturnType<typeof calcChance>;
  diff: number | null;
  fav: boolean;
  inCompare: boolean;
  onFav: () => void;
  onCompare: () => void;
  onOpen: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.article
      initial={{ opacity: 0, y: reduce ? 0 : 24, scale: reduce ? 1 : 0.97, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.32, delay: Math.min(0.24, index * 0.06), ease: [...EASE] }}
      whileHover={reduce ? undefined : { y: -7 }}
      className="group overflow-hidden rounded-[20px] bg-white"
      style={{ boxShadow: "0 18px 48px -18px rgba(35,33,29,0.22), 0 8px 22px -10px rgba(140,109,31,0.18)" }}
    >
      <div className="relative h-[150px] overflow-hidden bg-[#F3EEDF]">
        <img
          src={u.image}
          alt={u.short}
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/assets/university.png";
          }}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex gap-1.5">
          <span className="rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-bold text-[#6E5516] backdrop-blur">{u.city}</span>
        </div>
        <button
          onClick={onFav}
          aria-label={fav ? "Убрать из избранного" : "В избранное"}
          aria-pressed={fav}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur transition ${fav ? "bg-[#B8860B] text-white" : "bg-white/92 text-[#8C6D1F] hover:scale-110"}`}
        >
          <Heart size={16} fill={fav ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C6D1F]">{u.short} · {u.kind.split("·")[0]}</p>
        <h4 className="mt-1 line-clamp-2 min-h-[40px] text-[15px] font-extrabold leading-snug text-[#23211D]">{u.name}</h4>
        <p className="mt-1 flex items-center gap-1 text-[12.5px] font-semibold text-[#5C574D]">
          <MapPin size={13} className="text-[#B8860B]" /> {u.city} · {u.directions[0]}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-[12px] bg-[#F8F6F0] p-2.5">
            <p className="font-bold text-[#8A8478]">Проходной</p>
            <p className="text-[15px] font-extrabold text-[#23211D]">{u.passingScore} <span className="text-[11px] font-bold text-[#8A8478]">{u.passingYear}</span></p>
          </div>
          <div className="rounded-[12px] bg-[#F8F6F0] p-2.5">
            <p className="font-bold text-[#8A8478]">Бюджет · мест</p>
            <p className="text-[15px] font-extrabold text-[#23211D]">{u.budgetPlaces}</p>
          </div>
          <div className="rounded-[12px] bg-[#F8F6F0] p-2.5">
            <p className="flex items-center gap-1 font-bold text-[#8A8478]"><Coins size={11} /> Платное</p>
            <p className="text-[13px] font-extrabold text-[#23211D]">{u.cost.toLocaleString("ru-RU")} ₽</p>
          </div>
          <div className="rounded-[12px] bg-[#F8F6F0] p-2.5">
            <p className="font-bold text-[#8A8478]">Общежитие</p>
            <p className="text-[13px] font-extrabold text-[#23211D]">{u.dorm ? "Есть" : "Нет"}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-[12px] bg-gradient-to-r from-[#FFF7DC] to-[#FFFDF4] px-3 py-2">
          <span className={`text-[12.5px] font-extrabold ${chance === "high" ? "text-[#5F7A1E]" : chance === "mid" ? "text-[#8C6D1F]" : chance === "low" ? "text-[#9A5B1E]" : "text-[#8A8478]"}`}>
            ● {chanceText(chance)}
          </span>
          {diff != null && <span className="text-[11.5px] font-bold text-[#8A8478]">{diff >= 0 ? `+${diff}` : diff} к баллу</span>}
        </div>
        <div className="mt-3 flex gap-2">
          <button onClick={onOpen} className="btn-gold-solid flex-1 !py-2.5 !text-[13.5px]">
            Подробнее
          </button>
          <button onClick={onCompare} aria-pressed={inCompare} className={`chip !px-3.5 ${inCompare ? "active" : ""}`} title="В сравнение">
            {inCompare ? "✓" : "+"}
          </button>
        </div>
        <p className="mt-2 text-[11.5px] text-[#8A8478]">{u.forms.join(" · ")} · {u.programsCount} программ</p>
      </div>
    </motion.article>
  );
}

function UniDetail({ u, userAvg, onPlan, onFav, fav }: { u: University; userAvg: number | null; onPlan: () => void; onFav: () => void; fav: boolean }) {
  const chance = calcChance(userAvg, u.passingScore);
  const diff = userAvg != null ? userAvg - u.passingScore : null;
  const maxScore = Math.max(...u.scoreHistory.map((s) => s.score));
  return (
    <div className="mx-auto max-w-[920px] px-4 pb-20 pt-[140px]">
      <p className="text-center text-[12px] font-bold uppercase tracking-[0.2em] text-[#8C6D1F]">{u.city} · {u.kind}</p>
      <h2 className="mx-auto mt-2 max-w-[720px] text-center text-[clamp(24px,4vw,38px)] font-extrabold leading-tight text-[#23211D]">{u.name}</h2>
      <p className="mx-auto mt-3 max-w-[640px] text-center text-[14.5px] leading-relaxed text-[#5C574D]">{u.description}</p>

      <div className="mt-6 overflow-hidden rounded-[26px] bg-white shadow-[0_30px_80px_-28px_rgba(35,33,29,0.3)]">
        <img
          src={u.image}
          alt={u.name}
          onError={(e) => {
            (e.target as HTMLImageElement).src = "/assets/university.png";
          }}
          className="h-[260px] w-full object-cover sm:h-[360px]"
        />
        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4 sm:p-7">
          {[
            ["Бюджетных мест", String(u.budgetPlaces)],
            ["Стоимость", `${u.cost.toLocaleString("ru-RU")} ₽`],
            ["Программ", String(u.programsCount)],
            ["Общежитие", u.dorm ? "Есть" : "Нет"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[16px] bg-[#F8F6F0] p-4 text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8478]">{k}</p>
              <p className="mt-1 text-[19px] font-extrabold text-[#23211D]">{v}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)]">
          <h4 className="text-[15px] font-extrabold">Мои шансы</h4>
          <p className="mt-2 text-[13.5px] text-[#5C574D]">
            Направление: <b>{u.directions[0]}</b>
            <br />
            Твоя сумма за 3 предмета: <b>{userAvg ?? "—"}</b> · Проходной {u.passingScore} ({u.passingYear})
          </p>
          <p className="mt-3 inline-block rounded-full bg-[#FFF3C9] px-3.5 py-1.5 text-[13px] font-extrabold text-[#6E5516]">
            {chanceText(chance)}{diff != null ? ` · ${diff >= 0 ? `+${diff}` : diff} баллов` : ""}
          </p>
          <p className="mt-3 text-[12px] text-[#8A8478]">Оценка основана на проходных баллах прошлых лет и не гарантирует результат.</p>
          {diff != null && diff < 0 && (
            <p className="mt-2 rounded-[12px] bg-[#F8F6F0] p-3 text-[13px] font-semibold text-[#6E5516]">
              Осталось {Math.abs(diff)} баллов до цели. Следующий шаг: разобрать ошибки пробников.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn-gold-solid" onClick={onPlan}>Создать план подготовки</button>
            <button className={fav ? "btn-gold-solid" : "btn-soft"} onClick={onFav}>{fav ? "♥ В избранном" : "♡ В избранное"}</button>
          </div>
        </div>
        <div className="rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)]">
          <h4 className="text-[15px] font-extrabold">Динамика баллов · демо</h4>
          <div className="mt-4 flex h-[120px] items-end gap-2">
            {u.scoreHistory.map((s) => (
              <div key={s.year} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="text-[11px] font-extrabold text-[#6E5516]">{s.score}</span>
                <div
                  className="mock-bar w-full rounded-t-[8px] bg-gradient-to-t from-[#8C6D1F] to-[#E2B93B]"
                  style={{ height: `${46 + ((s.score - 200) / (maxScore - 195)) * 60}px` }}
                />
                <span className="text-[10.5px] font-bold text-[#8A8478]">{s.year}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12.5px] text-[#5C574D]">Конкурс {u.contest} чел/место · доля бюджета {u.budgetShare}% (2025, демо).</p>
        </div>
      </div>

      <div className="mt-4 rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)] sm:p-7">
        <h4 className="text-[15px] font-extrabold">Программы</h4>
        <div className="mt-3 space-y-2.5">
          {u.programs.map((p) => (
            <div key={p.name} className="rounded-[14px] bg-[#F8F6F0] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-extrabold text-[14px]">{p.name}</p>
                <p className="text-[13px] font-extrabold text-[#8C6D1F]">{p.score} · {p.year}</p>
              </div>
              <p className="mt-1 text-[12.5px] text-[#5C574D]">Мест: {p.places} · {p.cost.toLocaleString("ru-RU")} ₽ · ЕГЭ: {p.exams.join(", ")}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)]">
          <h4 className="text-[15px] font-extrabold">Кампус и жизнь</h4>
          <ul className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-[#3E3B35]">
            <li><b>Общежития:</b> {u.dormInfo}</li>
            <li><b>Стипендии:</b> {u.scholarship}</li>
            <li><b>Спорт:</b> {u.sport}</li>
            <li><b>Мир:</b> {u.international}</li>
          </ul>
          <div className="mt-4 space-y-2">
            {u.reviews.map((r) => (
              <p key={r.author} className="rounded-[12px] bg-[#F8F6F0] p-3 text-[13px] text-[#5C574D]">
                <b className="text-[#3E3B35]">{r.author}:</b> {r.text}
              </p>
            ))}
          </div>
        </div>
        <div className="rounded-[22px] bg-white p-6 shadow-[0_20px_50px_-20px_rgba(35,33,29,0.2)]">
          <h4 className="text-[15px] font-extrabold">Контакты и сроки</h4>
          <ul className="mt-3 space-y-2 text-[13.5px] text-[#3E3B35]">
            <li><b>Сайт:</b> {u.site}</li>
            <li><b>Приёмная:</b> {u.admission}</li>
            <li><b>Адрес:</b> {u.address}</li>
            <li><b>Телефон:</b> {u.phone}</li>
            <li><b>Даты:</b> {u.dates}</li>
          </ul>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#8A8478]">
            <ArrowLeft size={15} /> Все цифры — демонстрационные (демо-данные для прототипа)
          </p>
        </div>
      </div>
    </div>
  );
}

export function useScrollToUni() {
  useEffect(() => {
    /* noop for anchors */
  }, []);
}
