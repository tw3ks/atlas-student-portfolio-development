import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye, EyeOff, Loader2, LockKeyhole, LogOut, Mail, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { EASE } from "../utils/atlas";
import {
  getSession,
  login,
  logout,
  register,
  validateEmail,
  validateName,
  validatePassword,
  type AuthSession,
} from "../utils/auth";

type Tab = "login" | "register";

const initial = (name: string) => (name.trim()[0] ?? "?").toUpperCase();

function Field({
  id,
  label,
  icon,
  type = "text",
  value,
  onChange,
  error,
  placeholder,
  autoComplete,
  trailing,
  autoFocus,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
  autoComplete?: string;
  trailing?: React.ReactNode;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="label-atlas">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#A39D90]" aria-hidden>
          {icon}
        </span>
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          className="input-atlas !pl-11 !pr-11"
        />
        {trailing && <div className="absolute right-3 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/**
 * Кнопка профиля в шапке: вход/регистрация в локальный аккаунт АТЛАСА
 * (данные и сессия хранятся только в этом браузере).
 */
export function ProfileButton({ onToast }: { onToast?: (t: string) => void }) {
  const reduce = useReducedMotion();
  const [session, setSession] = useState<AuthSession | null>(() => getSession());
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<"" | "in" | "up">("");

  // блокируем прокрутку страницы и закрываем по Escape, пока открыто окно
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const resetForm = () => {
    setName("");
    setPassword("");
    setConfirm("");
    setShowPass(false);
    setErrors({});
    setFormError("");
    setBusy(false);
    setSuccess("");
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    resetForm();
  };

  const close = () => {
    setOpen(false);
    setTimeout(resetForm, 260);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFormError("");

    const next: typeof errors = {};
    if (tab === "register") {
      const nameError = validateName(name);
      if (nameError) next.name = nameError;
      if (confirm !== password) next.confirm = "Пароли не совпадают";
    }
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    const passError = validatePassword(password);
    if (passError) next.password = passError;
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setBusy(true);
    try {
      const result =
        tab === "login"
          ? await login(email, password)
          : await register({ name, email, password });
      if (!result.ok) {
        setFormError(result.error);
        return;
      }
      setSession(result.session);
      setSuccess(tab === "login" ? "in" : "up");
      onToast?.(tab === "login" ? `Вы вошли, ${result.session.name}` : "Аккаунт создан — добро пожаловать!");
      window.setTimeout(() => {
        setOpen(false);
        setTimeout(resetForm, 260);
      }, 900);
    } finally {
      setBusy(false);
    }
  };

  const doLogout = () => {
    logout();
    setSession(null);
    setOpen(false);
    onToast?.("Вы вышли из аккаунта");
    setTimeout(resetForm, 260);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={session ? `Аккаунт: ${session.name}` : "Войти в аккаунт"}
        title={session ? `${session.name} · ${session.email}` : "Войти"}
        className={`flex h-11 w-11 items-center justify-center rounded-full shadow-[0_10px_30px_-10px_rgba(35,33,29,0.3)] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#C9A227]/45 ${
          session
            ? "bg-gradient-to-br from-[#8C6D1F] via-[#B8860B] to-[#E2B93B] text-[#FFFDF4] ring-1 ring-white/50"
            : "bg-white/90 text-[#3E3B35] hover:text-[#8C6D1F]"
        }`}
      >
        {session ? (
          <span className="text-[15px] font-extrabold leading-none">{initial(session.name)}</span>
        ) : (
          <UserRound size={19} strokeWidth={2.1} />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[85] flex items-end justify-center p-3 sm:items-center sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [...EASE] }}
          >
            <div className="absolute inset-0 bg-[#23211D]/40 backdrop-blur-[6px]" onClick={close} aria-hidden />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={session ? "Аккаунт" : tab === "login" ? "Вход" : "Регистрация"}
              initial={{ opacity: 0, y: reduce ? 0 : 30, scale: reduce ? 1 : 0.96, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduce ? 0 : 20, scale: reduce ? 1 : 0.97, filter: "blur(8px)" }}
              transition={{ duration: 0.32, ease: [...EASE] }}
              style={{ transformOrigin: "center bottom" }}
              className="card-no-border relative w-full max-w-[420px] max-h-[90vh] overflow-y-auto scroll-thin p-6 sm:p-7"
            >
              <button
                onClick={close}
                aria-label="Закрыть"
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-[#A39D90] transition hover:bg-[#F3EEDF] hover:text-[#3E3B35]"
              >
                <span aria-hidden className="text-[17px] leading-none">
                  ×
                </span>
              </button>

              {/* ——— успех (показывается даже при уже установленной сессии) ——— */}
              {success ? (
                <motion.div
                  initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: [...EASE] }}
                  className="flex flex-col items-center px-4 py-8 text-center"
                >
                  <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-[#F8F1D9]">
                    <span className="text-[30px] leading-none text-[#8C6D1F]">✓</span>
                  </div>
                  <h3 className="font-calligraphy gold-text mt-4 text-[32px] leading-none">
                    {success === "in" ? "Добро пожаловать!" : "Аккаунт создан!"}
                  </h3>
                  <p className="mt-2 text-[13.5px] text-[#5C574D]">
                    {success === "in" ? "Ты вошёл в АТЛАС." : "Можно закрывать это окно."}
                  </p>
                </motion.div>
              ) : session ? (
                <div className="flex flex-col items-center pt-2 text-center">
                  <div className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-br from-[#8C6D1F] via-[#B8860B] to-[#E2B93B] text-[30px] font-extrabold text-[#FFFDF4] shadow-[0_16px_36px_-14px_rgba(140,109,31,0.7)] ring-4 ring-[#F3E6BE]">
                    {initial(session.name)}
                  </div>
                  <h3 className="font-calligraphy gold-text mt-4 text-[34px] leading-none">{session.name}</h3>
                  <p className="mt-1.5 text-[13.5px] font-semibold text-[#8A8478]">{session.email}</p>
                  <p className="mt-0.5 text-[12px] text-[#A39D90]">
                    Аккаунт в этом браузере с {new Date(session.since).toLocaleDateString("ru-RU")}
                  </p>
                  <div className="mt-5 flex w-full flex-col gap-2">
                    <button className="btn-gold-solid w-full" onClick={close}>
                      Продолжить
                    </button>
                    <button
                      className="btn-ghost mx-auto inline-flex items-center gap-2 !text-[#8A5A1A] hover:!bg-[#FBEDCF]"
                      onClick={doLogout}
                    >
                      <LogOut size={15} /> Выйти из аккаунта
                    </button>
                  </div>
                </div>
              ) : (
                /* ——— вход / регистрация ——— */
                <>
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F1D9] text-[#8C6D1F]">
                      <LockKeyhole size={21} strokeWidth={2} />
                    </div>
                    <h3 className="font-calligraphy gold-text mt-3 text-[36px] leading-none">
                      {tab === "login" ? "Вход в АТЛАС" : "Новый аккаунт"}
                    </h3>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#8A8478]">
                      {tab === "login"
                        ? "С возвращением! Продолжай собирать грамоты."
                        : "Придумай доступ — он сохранится в этом браузере."}
                    </p>
                  </div>

                  {/* переключатель режима */}
                  <div
                    role="tablist"
                    aria-label="Режим"
                    className="mt-5 flex rounded-[14px] bg-[#F6F2E7] p-1 shadow-[inset_0_2px_8px_-4px_rgba(35,33,29,0.16)]"
                  >
                    {(["login", "register"] as Tab[]).map((t) => (
                      <button
                        key={t}
                        role="tab"
                        aria-selected={tab === t}
                        onClick={() => switchTab(t)}
                        className={`relative flex-1 rounded-[11px] px-4 py-2.5 text-[13.5px] font-bold transition ${
                          tab === t ? "text-[#8C6D1F]" : "text-[#A39D90] hover:text-[#5C574D]"
                        }`}
                      >
                        {tab === t && (
                          <motion.span
                            layoutId="auth-tab"
                            className="absolute inset-0 rounded-[11px] bg-white shadow-[0_6px_16px_-8px_rgba(35,33,29,0.3)]"
                            transition={{ duration: 0.3, ease: [...EASE] }}
                          />
                        )}
                        <span className="relative">
                          {t === "login" ? "Вход" : "Регистрация"}
                        </span>
                      </button>
                    ))}
                  </div>

                  <form onSubmit={submit} className="mt-5 flex flex-col gap-3.5" noValidate>
                    {tab === "register" && (
                      <Field
                        id="auth-name"
                        label="Имя"
                        icon={<UserRound size={16} />}
                        value={name}
                        onChange={(v) => {
                          setName(v);
                          setErrors((e) => ({ ...e, name: undefined }));
                        }}
                        error={errors.name}
                        placeholder="Как тебя зовут"
                        autoComplete="name"
                        autoFocus
                      />
                    )}
                    <Field
                      id="auth-email"
                      label="Email"
                      icon={<Mail size={16} />}
                      type="email"
                      value={email}
                      onChange={(v) => {
                        setEmail(v);
                        setErrors((e) => ({ ...e, email: undefined }));
                      }}
                      error={errors.email}
                      placeholder="you@example.com"
                      autoComplete={tab === "login" ? "email" : "username"}
                      autoFocus={tab === "login"}
                    />
                    <Field
                      id="auth-password"
                      label="Пароль"
                      icon={<LockKeyhole size={16} />}
                      type={showPass ? "text" : "password"}
                      value={password}
                      onChange={(v) => {
                        setPassword(v);
                        setErrors((e) => ({ ...e, password: undefined }));
                      }}
                      error={errors.password}
                      placeholder="Минимум 6 символов"
                      autoComplete={tab === "login" ? "current-password" : "new-password"}
                      trailing={
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? "Скрыть пароль" : "Показать пароль"}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#A39D90] transition hover:bg-[#F3EEDF] hover:text-[#8C6D1F]"
                        >
                          {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                    />
                    {tab === "register" && (
                      <Field
                        id="auth-confirm"
                        label="Повтори пароль"
                        icon={<LockKeyhole size={16} />}
                        type={showPass ? "text" : "password"}
                        value={confirm}
                        onChange={(v) => {
                          setConfirm(v);
                          setErrors((e) => ({ ...e, confirm: undefined }));
                        }}
                        error={errors.confirm}
                        placeholder="Ещё раз"
                        autoComplete="new-password"
                      />
                    )}

                    {formError && (
                      <motion.p
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-[12px] bg-[#FBEDCF] px-4 py-3 text-[13px] font-semibold text-[#8A5A1A]"
                        role="alert"
                      >
                        {formError}
                      </motion.p>
                    )}

                    <button type="submit" disabled={busy} className="btn-gold-solid mt-1 w-full !py-3.5">
                      {busy ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin" /> Подожди…
                        </span>
                      ) : tab === "login" ? (
                        "Войти"
                      ) : (
                        "Создать аккаунт"
                      )}
                    </button>
                  </form>

                  <p className="mt-4 text-center text-[11.5px] leading-relaxed text-[#A39D90]">
                    Аккаунт хранится только в этом браузере — без серверов и отправки данных.
                  </p>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
