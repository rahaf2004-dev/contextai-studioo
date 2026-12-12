import { useState, type FormEvent } from "react";
import {
  BrainCircuit,
  Loader2,
  LogIn,
  Mail,
  Lock,
  UserPlus,
  Moon,
  Sun,
  Languages,
} from "lucide-react";
import { supabase } from "@/lib/api";
import { useSettings } from "@/lib/settings";

export function AuthScreen() {
  const { lang, theme, dir, t, toggleLang, toggleTheme } = useSettings();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        if (!data.session) {
          setInfoMsg(
            lang === "ar"
              ? "تم إنشاء الحساب بنجاح! تفقدي بريدكِ الإلكتروني لتأكيد الحساب ثم سجّلي الدخول."
              : "Account created! Please check your email to confirm your account, then sign in.",
          );
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر إتمام العملية"
            : "Could not complete request",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      dir={dir}
      className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100"
    >
      {/* أزرار تبديل اللغة والوضع الداكن أعلى الشاشة */}
      <div className="mb-4 flex w-full max-w-md items-center justify-end gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === "dark" ? t.lightMode : t.darkMode}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              <span>{t.lightMode}</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-slate-600" />
              <span>{t.darkMode}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Languages className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{t.switchLangLabel}</span>
        </button>
      </div>

      <div className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        {/* الشعار والعنوان */}
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
            <BrainCircuit className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              {t.appName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.authSubtitle}
            </p>
          </div>
        </div>

        {/* التبويبات: تسجيل الدخول / حساب جديد */}
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              mode === "login"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            {t.loginTab}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
              mode === "signup"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            {t.signupTab}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.emailLabel}
            </label>
            <div className="relative">
              <Mail
                className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ${
                  dir === "rtl" ? "left-3" : "right-3"
                }`}
              />
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className={`w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 text-sm text-slate-900 transition outline-none focus:border-teal-500 focus:bg-white focus:ring-3 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-teal-400 dark:focus:bg-slate-800 ${
                  dir === "rtl" ? "pr-3 pl-9 text-left" : "pr-9 pl-3 text-left"
                }`}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.passwordLabel}
            </label>
            <div className="relative">
              <Lock
                className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ${
                  dir === "rtl" ? "left-3" : "right-3"
                }`}
              />
              <input
                type="password"
                required
                minLength={6}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className={`w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 text-sm text-slate-900 transition outline-none focus:border-teal-500 focus:bg-white focus:ring-3 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-teal-400 dark:focus:bg-slate-800 ${
                  dir === "rtl" ? "pr-3 pl-9 text-left" : "pr-9 pl-3 text-left"
                }`}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t.processing}
              </>
            ) : mode === "login" ? (
              <>
                <LogIn className="h-4 w-4" />
                {t.loginBtn}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                {t.signupBtn}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
export default AuthScreen;