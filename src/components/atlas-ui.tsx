import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FileText, GraduationCap, Home, Menu, NotebookPen, X } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { EASE } from "../utils/atlas";
import { ProfileButton } from "./Auth";

export const Logo = memo(function Logo({ onHome }: { onHome: () => void }) {
  return (
    <button
      className="logo-fixed"
      onClick={onHome}
      aria-label="АТЛАС — наверх"
      title="АТЛАС — наверх"
    >
      <span className="logo-word">АТЛАС</span>
    </button>
  );
});

export const TopMenu = memo(function TopMenu({
  onCabinet,
  onVuz,
  onNotes,
  onResume,
  onToast,
}: {
  onCabinet: () => void;
  onVuz: () => void;
  onNotes: () => void;
  onResume: () => void;
  onToast?: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open ]);

  useEffect(() => {
    if (open) {
      const first = panelRef.current?.querySelector<HTMLElement>("button");
      first?.focus();
    }
  }, [open]);

  const go = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  return (
    <div className="topmenu-fixed">
      <div className="hidden md:flex items-center gap-2 rounded-full bg-white/85 px-2 py-1.5 shadow-[0_10px_30px_-12px_rgba(35,33,29,0.25)] backdrop-blur-md">
        <button onClick={onCabinet} className="chip" aria-label="Перейти в кабинет">
          <Home size={15} /> Кабинет
        </button>
        <button onClick={onVuz} className="chip" aria-label="Перейти к вузам">
          <GraduationCap size={15} /> ВУЗЫ
        </button>
        <button onClick={onNotes} className="chip" aria-label="Перейти к заметкам">
          <NotebookPen size={15} /> Заметки
        </button>
        <button onClick={onResume} className="chip active" aria-label="Составить резюме" title="Составить резюме">
          <FileText size={14} /> Составить резюме
        </button>
      </div>
      <div className="md:hidden relative">
        <button
          ref={btnRef}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label="Меню"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 shadow-[0_10px_30px_-10px_rgba(35,33,29,0.3)] backdrop-blur-md"
        >
          {open ? <X size={20} className="text-[#3E3B35]" /> : <Menu size={20} className="text-[#3E3B35]" />}
        </button>
        <AnimatePresence>
          {open && (
            <motion.div
              ref={panelRef}
              role="menu"
              initial={{ opacity: 0, y: reduce ? 0 : -8, scale: reduce ? 1 : 0.96, filter: "blur(6px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduce ? 0 : -8, scale: reduce ? 1 : 0.96, filter: "blur(6px)" }}
              transition={{ duration: 0.28, ease: [...EASE] }}
              style={{ transformOrigin: "top right" }}
              className="topmenu-panel absolute right-0 top-[52px]"
            >
              <button role="menuitem" className="topmenu-item" onClick={go(onCabinet)}>Кабинет</button>
              <button role="menuitem" className="topmenu-item" onClick={go(onVuz)}>ВУЗЫ</button>
              <button role="menuitem" className="topmenu-item" onClick={go(onNotes)}>Заметки</button>
              <div className="hairline-gold my-1.5" />
              <button role="menuitem" className="topmenu-item" onClick={go(onResume)}>Составить резюме</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <ProfileButton onToast={onToast} />
    </div>
  );
});

export function TrophyImage({
  src = "/assets/trophy.png",
  className = "",
  alt = "Золотой кубок",
}: {
  src?: string;
  className?: string;
  alt?: string;
}) {
  const [err, setErr] = useState(false);
  if (err) {
    return (
      <svg viewBox="0 0 220 300" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#E2B93B" />
            <stop offset="0.5" stopColor="#C9A227" />
            <stop offset="1" stopColor="#8C6D1F" />
          </linearGradient>
        </defs>
        <ellipse cx="110" cy="40" rx="78" ry="18" fill="#8C6D1F" opacity="0.9" />
        <ellipse cx="110" cy="34" rx="78" ry="18" fill="url(#tg)" />
        <ellipse cx="110" cy="32" rx="64" ry="12" fill="#6E5516" opacity="0.55" />
        <path d="M32 40 C34 120 66 150 110 158 C154 150 186 120 188 40 L176 44 C174 108 148 132 110 140 C72 132 46 108 44 44 Z" fill="url(#tg)" />
        <rect x="92" y="158" width="36" height="34" rx="8" fill="url(#tg)" />
        <path d="M80 192 h60 l-10 52 h-40 Z" fill="url(#tg)" />
        <ellipse cx="110" cy="252" rx="52" ry="16" fill="url(#tg)" />
        <rect x="58" y="258" width="104" height="30" rx="4" fill="#EDE8DC" />
        <rect x="58" y="258" width="104" height="8" rx="4" fill="#D8D0BE" />
      </svg>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      loading="lazy"
      decoding="async"
      fetchPriority="high"
      onError={() => setErr(true)}
      className={`trophy-cutout ${className}`}
      style={{ background: "transparent" }}
    />
  );
}

export function UniversityImage({
  src = "/assets/university.png",
  className = "",
  alt = "Здание университета",
}: {
  src?: string;
  className?: string;
  alt?: string;
}) {
  const [err, setErr] = useState(false);
  if (err) {
    return (
      <svg viewBox="0 0 800 360" className={className} role="img" aria-label={alt}>
        <defs>
          <linearGradient id="ug" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#F3EEDF" />
            <stop offset="1" stopColor="#D9C892" />
          </linearGradient>
        </defs>
        <rect x="120" y="120" width="560" height="200" rx="6" fill="url(#ug)" />
        <rect x="330" y="60" width="140" height="80" rx="6" fill="#E6D9B5" />
        <path d="M310 60 h180 l-20 -30 h-140 Z" fill="#8C6D1F" opacity="0.75" />
        {Array.from({ length: 9 }).map((_, i) => (
          <rect key={i} x={150 + i * 58} y={160} width={34} height={70} rx={16} fill="#8C6D1F" opacity="0.28" />
        ))}
        {Array.from({ length: 3 }).map((_, i) => (
          <rect key={i} x={330 + i * 50} y={250} width={34} height={70} rx={16} fill="#5C4A12" opacity="0.45" />
        ))}
      </svg>
    );
  }
  return <img src={src} alt={alt} draggable={false} loading="lazy" decoding="async" onError={() => setErr(true)} className={className} />;
}

export const BackButton = memo(function BackButton({ onClick, label = "Назад" }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="back-fab left-3 top-[86px] sm:left-4 md:left-6" aria-label={label}>
      <span aria-hidden>←</span> {label}
    </button>
  );
});

export function Modal({
  open,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.26, ease: [...EASE] }}
        >
          <div className="absolute inset-0 bg-[#23211D]/35 backdrop-blur-[6px]" onClick={onClose} aria-hidden />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: reduce ? 0 : 28, scale: reduce ? 1 : 0.96, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: reduce ? 0 : 18, scale: reduce ? 1 : 0.97, filter: "blur(6px)" }}
            transition={{ duration: 0.32, ease: [...EASE] }}
            style={{ transformOrigin: "center bottom" }}
            className={`relative w-full ${wide ? "max-w-3xl" : "max-w-lg"} card-no-border max-h-[88vh] overflow-y-auto scroll-thin p-6 sm:p-8`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Confirm({
  open,
  title,
  text,
  confirmLabel = "Удалить",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  text: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel}>
      <h3 className="text-[19px] font-800 font-extrabold text-[#23211D]">{title}</h3>
      <p className="mt-2 text-[14.5px] leading-relaxed text-[#5C574D]">{text}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button className="btn-ghost" onClick={onCancel} autoFocus>
          Отмена
        </button>
        <button className="btn-gold-solid" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function SectionShell({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="cv-auto relative mx-auto w-full max-w-[1180px] scroll-mt-24 px-4 sm:px-6 md:px-8">
      {children}
    </section>
  );
}

export function GoldDivider() {
  return <div className="hairline-gold mx-auto my-2 w-[min(560px,80%)]" aria-hidden />;
}
