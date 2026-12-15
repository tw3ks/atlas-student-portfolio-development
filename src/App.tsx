import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { memo, useCallback, useRef, useState } from "react";
import { Logo, SectionShell, TopMenu } from "./components/atlas-ui";
import { useAtlasStore } from "./hooks/useAtlas";
import Cabinet from "./sections/Cabinet";
import Notes from "./sections/Notes";
import Resume from "./sections/Resume";
import Universities from "./sections/Universities";
import { EASE, LS_KEYS, uid } from "./utils/atlas";
import { allowAction } from "./utils/security";
import type { Diploma, NoteItem } from "./types";

const Toast = memo(function Toast({ text }: { text: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 24, scale: 0.96, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: reduce ? 0 : 12, scale: 0.98, filter: "blur(4px)" }}
      transition={{ duration: 0.3, ease: [...EASE] }}
      className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <div className="flex max-w-[92vw] items-center gap-2 overflow-hidden rounded-full bg-[#23211D]/92 px-5 py-3 text-[13.5px] font-bold text-[#FFF7DC] shadow-[0_18px_44px_-12px_rgba(35,33,29,0.5)] backdrop-blur-md">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C9A227] text-[12px] text-white">✓</span>
        <span className="truncate">{text}</span>
      </div>
    </motion.div>
  );
});

export default function App() {
  const store = useAtlasStore();
  const [toast, setToast] = useState<string | null>(null);
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const reduce = useReducedMotion();
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((t: string) => {
    const msg = t.slice(0, 120);
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const scrollTo = useCallback(
    (id: string) => {
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    },
    [reduce]
  );

  const restoreDemo = useCallback(() => {
    if (!allowAction("restore-demo", 3, 60_000)) {
      showToast("Подожди минуту перед повтором");
      return;
    }
    try {
      Object.values(LS_KEYS).forEach((k) => {
        try {
          localStorage.removeItem(k);
        } catch {
          /* noop */
        }
      });
    } catch {
      /* noop */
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
        comment: "Первый диплом в коллекции.",
        createdAt: now - 86400000 * 20,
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
        comment: "",
        createdAt: now - 86400000 * 40,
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
        comment: "",
        createdAt: now - 86400000 * 8,
      },
    ];
    const notes: NoteItem[] = [
      {
        id: uid("note"),
        type: "goal",
        title: "Подтянуть математику до 75+",
        text: "Каждый день по 30 минут. Фокус на параметрах.",
        subject: "Математика",
        tags: ["егэ"],
        checklist: [{ id: uid("c"), text: "Пробник №4", done: false, subs: [] }],
        createdAt: now - 86400000 * 6,
        updatedAt: now - 3600000 * 5,
        dueDate: new Date(Date.now() + 86400000 * 6).toISOString().slice(0, 10),
        done: false,
        archived: false,
        repeat: "none",
        isWeekGoal: true,
      },
    ];
    store.setDiplomas(diplomas);
    store.setNotes(notes);
    store.setTrash([]);
    try {
      localStorage.setItem(LS_KEYS.seeded, "1");
    } catch {
      /* noop */
    }
    showToast("Демо-данные восстановлены");
  }, [showToast, store]);

  const isEmpty = store.diplomas.length === 0 && store.notes.length === 0;

  return (
    <div className="min-h-screen overflow-clip">
      {!reduce && (
        <div className="pointer-events-none fixed inset-0 z-0" aria-hidden>
          <motion.div
            className="absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(226,185,59,0.16),transparent_65%)] blur-2xl"
            animate={{ scale: [1, 1.12, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute left-[-140px] top-[38%] h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(201,162,39,0.12),transparent_65%)] blur-2xl"
            animate={{ y: [0, 40, 0], x: [0, 24, 0] }}
            transition={{ duration: 13, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute right-[-140px] top-[64%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(184,134,11,0.1),transparent_65%)] blur-2xl"
            animate={{ y: [0, -36, 0], x: [0, -20, 0] }}
            transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
      )}
      <Logo onHome={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })} />
      <TopMenu
        onCabinet={() => scrollTo("cabinet")}
        onVuz={() => scrollTo("vuz")}
        onNotes={() => scrollTo("notes")}
        onResume={() => scrollTo("resume")}
        onToast={showToast}
      />

      <main>
        <SectionShell id="cabinet">
          <Cabinet store={store} onToast={showToast} />
        </SectionShell>

        <div className="hairline-gold mx-auto w-[min(680px,84%)]" aria-hidden />
        <p className="mt-6 text-center text-[11.5px] font-bold uppercase tracking-[0.26em] text-[#B9B2A3]">Атлас · путь ученика</p>

        <SectionShell id="vuz">
          <Universities store={store} onToast={showToast} />
        </SectionShell>

        <div className="hairline-gold mx-auto w-[min(680px,84%)]" aria-hidden />

        <SectionShell id="notes">
          <Notes store={store} onToast={showToast} />
        </SectionShell>

        <div className="hairline-gold mx-auto w-[min(680px,84%)]" aria-hidden />

        <SectionShell id="resume">
          <Resume store={store} onToast={showToast} />
        </SectionShell>

        {isEmpty && (
          <div className="mx-auto max-w-[520px] px-4 pb-10 text-center">
            <button onClick={restoreDemo} className="rounded-full bg-white px-5 py-2.5 text-[13px] font-bold text-[#8C6D1F] shadow-[0_12px_30px_-12px_rgba(35,33,29,0.25)] transition hover:-translate-y-0.5">
              Вернуть демо-данные для знакомства
            </button>
          </div>
        )}
      </main>

      <footer className="px-4 pb-12 pt-10 text-center">
        <div className="hairline-gold mx-auto mb-8 w-[min(420px,70%)]" aria-hidden />
        <p className="text-[12.5px] font-semibold leading-relaxed text-[#8C6D1F]">Сделано Сагайдаком Русланом, 8 “В” класс</p>
        <p className="mt-1 text-[12px] font-medium text-[#A68A2E]">Пробная версия 1.23</p>
        <p className="mx-auto mt-3 max-w-[480px] text-[11.5px] leading-relaxed text-[#A39D90]">
          Все данные хранятся только в этом браузере и никуда не отправляются. Очистка данных браузера удалит грамоты, заметки и резюме.
        </p>
        <button
          onClick={() => setResetStep(1)}
          className="mx-auto mt-4 block rounded-full px-4 py-2 text-[11.5px] font-semibold text-[#A39D90] underline-offset-4 transition hover:text-[#8C6D1F] hover:underline"
        >
          Сбросить локальные данные…
        </button>
      </footer>

      <AnimatePresence>{toast && <Toast text={toast} />}</AnimatePresence>

      <AnimatePresence>
        {resetStep > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-[#23211D]/45 backdrop-blur-sm" onClick={() => setResetStep(0)} />
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: 16, scale: 0.97, filter: "blur(6px)" }}
              transition={{ duration: 0.3, ease: [...EASE] }}
              className="relative w-full max-w-[440px] rounded-[24px] bg-white p-7 shadow-2xl"
              role="alertdialog"
              aria-modal="true"
              aria-label="Сброс данных"
            >
              {resetStep === 1 ? (
                <>
                  <h3 className="text-[19px] font-extrabold">Сбросить локальные данные?</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#5C574D]">
                    Удалятся грамоты, заметки, профиль подбора, избранное и черновик резюме. Данные хранятся только в этом браузере.
                  </p>
                  <div className="mt-5 flex justify-end gap-2">
                    <button className="btn-ghost" onClick={() => setResetStep(0)} autoFocus>
                      Отмена
                    </button>
                    <button className="btn-gold-solid" onClick={() => setResetStep(2)}>
                      Продолжить
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-[19px] font-extrabold">Точно удалить всё?</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#5C574D]">
                    Это второе и последнее подтверждение. Очистка данных браузера позже также удалит заметки и грамоты без возможности восстановления.
                  </p>
                  <div className="mt-5 flex justify-end gap-2">
                    <button className="btn-ghost" onClick={() => setResetStep(0)} autoFocus>
                      Оставить данные
                    </button>
                    <button
                      className="btn-gold-solid"
                      onClick={() => {
                        store.wipeAll();
                        setResetStep(0);
                        showToast("Все данные очищены");
                        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
                      }}
                    >
                      Да, сбросить всё
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
