import { useCallback, useEffect, useRef, useState } from "react";
import type { Diploma, NoteItem, ResumeState, UniProfile } from "../types";
import { DAY_MS, LS_KEYS, load, save, uid } from "../utils/atlas";

const MAX_DIPLOMAS = 200;
const MAX_NOTES = 500;

/** Троттлированная запись: не чаще 1 раза в 350 мс на ключ (оптимизация localStorage). */
function useThrottledPersist<T>(key: string, value: T, ms = 350) {
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<T | null>(null);
  useEffect(() => {
    pending.current = value;
    if (timer.current) return;
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      if (pending.current !== null) save(key, pending.current);
    }, ms);
    return () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [key, value, ms]);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (pending.current !== null) {
        try {
          save(key, pending.current);
        } catch {
          /* noop */
        }
      }
    },
    [key]
  );
}

function useStored<T>(key: string, initial: T, opts?: { cap?: number }) {
  const [value, setValueRaw] = useState<T>(() => {
    const v = load<T>(key, initial);
    // защита от переполнения / битых данных
    if (Array.isArray(v) && opts?.cap && v.length > opts.cap) return v.slice(0, opts.cap) as unknown as T;
    return v;
  });
  useThrottledPersist(key, value);
  const setValue = useCallback(
    (updater: T | ((p: T) => T)) => {
      setValueRaw((p) => {
        const next = typeof updater === "function" ? (updater as (p: T) => T)(p) : updater;
        if (Array.isArray(next) && opts?.cap && next.length > opts.cap) return next.slice(0, opts.cap) as unknown as T;
        return next;
      });
    },
    [opts?.cap]
  );
  const reset = useCallback(() => {
    setValueRaw(initial);
    try {
      localStorage.removeItem(key);
    } catch {
      /* noop */
    }
  }, [key, initial]);
  return [value, setValue, reset] as const;
}

export function seedIfNeeded(setDiplomas: (d: Diploma[]) => void, setNotes: (n: NoteItem[]) => void) {
  try {
    if (localStorage.getItem(LS_KEYS.seeded)) return;
    const hasD = localStorage.getItem(LS_KEYS.diplomas);
    const hasN = localStorage.getItem(LS_KEYS.notes);
    if (hasD || hasN) {
      try {
        localStorage.setItem(LS_KEYS.seeded, "1");
      } catch {
        /* noop */
      }
      return;
    }
    const now = Date.now();
    const diplomas: Diploma[] = [
      {
        id: uid("dip"),
        title: "Городская олимпиада по математике",
        place: 1,
        subject: "Олимпиадная математика",
        image: null,
        olympiad: "Муниципальный этап ВсОШ",
        level: "муниципальный",
        year: 2025,
        date: "2025-12-10",
        comment: "Первый диплом в коллекции. Разобрать задачи на делимость к региону.",
        createdAt: now - DAY_MS * 20,
      },
      {
        id: uid("dip"),
        title: "Конкурс чтецов «Живая классика»",
        place: 2,
        subject: "Литература",
        image: null,
        olympiad: "Школьный конкурс",
        level: "школьный",
        year: 2025,
        date: "2025-11-02",
        comment: "Читал Чехова. Жюри отметило интонацию.",
        createdAt: now - DAY_MS * 40,
      },
      {
        id: uid("dip"),
        title: "Хакатон Junior Code",
        place: 3,
        subject: "Программирование",
        image: null,
        olympiad: "Городской хакатон",
        level: "муниципальный",
        year: 2026,
        date: "2026-01-18",
        comment: "Командный трек: бот-помощник для школы.",
        createdAt: now - DAY_MS * 8,
      },
      {
        id: uid("dip"),
        title: "Научная конференция «Первый шаг»",
        place: "participant",
        subject: "Экология",
        image: null,
        olympiad: "Региональная конференция",
        level: "региональный",
        year: 2025,
        date: "2025-10-14",
        comment: "Проект про раздельный сбор в школе. Есть что улучшить к следующему этапу.",
        createdAt: now - DAY_MS * 60,
      },
    ];
    const notes: NoteItem[] = [
      {
        id: uid("note"),
        type: "goal",
        title: "Подтянуть математику до 75+",
        text: "Раз в неделю — пробник, каждый день — 30 минут задач. Фокус на параметрах и стереометрии.",
        subject: "Математика",
        tags: ["егэ", "математика"],
        checklist: [
          { id: uid("c"), text: "Разобрать параметры", done: true, subs: [{ id: uid("s"), text: "Линейные", done: true }, { id: uid("s"), text: "Квадратные", done: false }] },
          { id: uid("c"), text: "Стереометрия: 5 задач", done: false, subs: [] },
          { id: uid("c"), text: "Пробник №4", done: false, subs: [] },
        ],
        createdAt: now - DAY_MS * 6,
        updatedAt: now - 3_600_000 * 5,
        dueDate: new Date(Date.now() + DAY_MS * 6).toISOString().slice(0, 10),
        done: false,
        archived: false,
        repeat: "weekly",
        isWeekGoal: true,
      },
      {
        id: uid("note"),
        type: "mock",
        title: "Пробник по информатике №3",
        text: "Хорошо пошли 12–15, посыпался 27-й. Разобрать рекурсию.",
        subject: "Информатика",
        tags: ["пробник"],
        checklist: [],
        createdAt: now - DAY_MS * 3,
        updatedAt: now - DAY_MS * 2,
        dueDate: null,
        done: false,
        archived: false,
        mockScore: 68,
        mockMax: 100,
        mockTarget: 80,
        mockKind: "Полный пробник",
        mockErrors: "27 (рекурсия), 24 (обработка строк)",
        repeat: "none",
      },
      {
        id: uid("note"),
        type: "mock",
        title: "Пробник по математике №2",
        text: "Прогресс +6 баллов за неделю.",
        subject: "Математика",
        tags: ["пробник"],
        checklist: [],
        createdAt: now - DAY_MS * 10,
        updatedAt: now - DAY_MS * 9,
        dueDate: null,
        done: false,
        archived: false,
        mockScore: 62,
        mockMax: 100,
        mockTarget: 75,
        mockKind: "Профильная",
        mockErrors: "18 (параметр), 14 (стереометрия)",
        repeat: "none",
      },
      {
        id: uid("note"),
        type: "plan",
        title: "План поступления: ИТМО + ВШЭ",
        text: "Цель: прикладная математика. ЕГЭ: математика, информатика, русский.",
        subject: "Информатика",
        tags: ["поступление"],
        checklist: [
          { id: uid("c"), text: "Добить ЕГЭ до 80+ по каждому", done: false, subs: [] },
          { id: uid("c"), text: "Подать на олимпиаду «Высшая проба»", done: true, subs: [] },
        ],
        createdAt: now - DAY_MS * 12,
        updatedAt: now - DAY_MS * 4,
        dueDate: new Date(Date.now() + DAY_MS * 30).toISOString().slice(0, 10),
        done: false,
        archived: false,
        linkedUniId: "itmo",
        repeat: "none",
      },
      {
        id: uid("note"),
        type: "task",
        title: "Разобрать ошибки пробника №3",
        text: "Перерешать 24 и 27, выписать шаблоны.",
        subject: "Информатика",
        tags: ["задача"],
        checklist: [
          { id: uid("c"), text: "Перерешать №24", done: false, subs: [] },
          { id: uid("c"), text: "Перерешать №27", done: false, subs: [] },
        ],
        createdAt: now - DAY_MS * 2,
        updatedAt: now - DAY_MS * 1,
        dueDate: new Date(Date.now() - DAY_MS * 1).toISOString().slice(0, 10),
        done: false,
        archived: false,
        repeat: "none",
      },
    ];
    setDiplomas(diplomas);
    setNotes(notes);
    save(LS_KEYS.diplomas, diplomas);
    save(LS_KEYS.notes, notes);
    try {
      localStorage.setItem(LS_KEYS.seeded, "1");
    } catch {
      /* noop */
    }
  } catch {
    /* noop */
  }
}

const defaultProfile: UniProfile = {
  direction: "",
  subjects: [
    { subject: "Математика", score: 68 },
    { subject: "Информатика", score: 71 },
    { subject: "Русский язык", score: 78 },
  ],
  cities: "",
  allowPaid: false,
  dormImportant: true,
  studyForm: "Очная",
  olympInterest: true,
  desiredUnis: "",
  updatedAt: Date.now(),
};

const defaultResume: ResumeState = {
  fullName: "",
  grade: "8 «В» класс",
  school: "",
  city: "",
  contact: "",
  goal: "",
  skills: "",
  updatedAt: Date.now(),
};

export function useAtlasStore() {
  const [diplomas, setDiplomas, resetDiplomas] = useStored<Diploma[]>(LS_KEYS.diplomas, [], { cap: MAX_DIPLOMAS });
  const [notes, setNotes, resetNotes] = useStored<NoteItem[]>(LS_KEYS.notes, [], { cap: MAX_NOTES });
  const [trash, setTrash, resetTrash] = useStored<NoteItem[]>(LS_KEYS.trash, [], { cap: 100 });
  const [favs, setFavs, resetFavs] = useStored<string[]>(LS_KEYS.favs, []);
  const [profile, setProfile, resetProfile] = useStored<UniProfile>(LS_KEYS.profile, defaultProfile);
  const [resume, setResume, resetResume] = useStored<ResumeState>(LS_KEYS.resume, defaultResume);

  useEffect(() => {
    seedIfNeeded(setDiplomas, setNotes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const wipeAll = useCallback(() => {
    resetDiplomas();
    resetNotes();
    resetTrash();
    resetFavs();
    resetProfile();
    resetResume();
    try {
      Object.values(LS_KEYS).forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          /* noop */
        }
      });
      Array.from({ length: localStorage.length })
        .map((_, i) => localStorage.key(i))
        .filter((k): k is string => !!k && k.startsWith("atlas_v123_rate_"))
        .forEach((k) => {
          try {
            localStorage.removeItem(k);
          } catch {
            /* noop */
          }
        });
    } catch {
      /* noop */
    }
    setDiplomas([]);
    setNotes([]);
    setTrash([]);
    setFavs([]);
  }, [resetDiplomas, resetNotes, resetTrash, resetFavs, resetProfile, resetResume, setDiplomas, setNotes, setTrash, setFavs]);

  return {
    diplomas,
    setDiplomas,
    notes,
    setNotes,
    trash,
    setTrash,
    favs,
    setFavs,
    profile,
    setProfile,
    resume,
    setResume,
    wipeAll,
  };
}

export type AtlasStore = ReturnType<typeof useAtlasStore>;
