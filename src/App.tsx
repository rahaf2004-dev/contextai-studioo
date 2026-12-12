import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  BrainCircuit,
  Layers,
  Sparkles,
  Loader2,
  History,
  Trash2,
  LogOut,
  UserCheck,
  Moon,
  Sun,
  Languages,
} from "lucide-react";
import AnalyzeForm from "@/components/AnalyzeForm";
import AnalysisResult from "@/components/AnalysisResult";
import FlashcardList from "@/components/FlashcardList";
import AuthScreen from "@/components/AuthScreen";
import { useSettings } from "@/lib/settings";
import {
  supabase,
  listFlashcards,
  updateFlashcard,
  deleteFlashcard,
  ApiError,
  type AnalysisRecord,
  type Flashcard,
} from "@/lib/api";

type Tab = "analyze" | "cards";

const MAX_HISTORY = 8;

const safeTextPreview = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

export default function App() {
  const { lang, theme, dir, t, toggleLang, toggleTheme } = useSettings();

  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [tab, setTab] = useState<Tab>("analyze");
  const [record, setRecord] = useState<AnalysisRecord | null>(null);
  const [history, setHistory] = useState<AnalysisRecord[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [cardsError, setCardsError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadCards = useCallback(async () => {
    setCardsLoading(true);
    setCardsError(null);
    try {
      const data = await listFlashcards();
      setCards(data);
    } catch (err) {
      setCardsError(
        err instanceof ApiError
          ? err.message
          : lang === "ar"
            ? "تعذّر تحميل البطاقات."
            : "Failed to load flashcards.",
      );
    } finally {
      setCardsLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        setSession((prev) => {
          const prevUserId = prev?.user?.id ?? null;
          const nextUserId = nextSession?.user?.id ?? null;
          if (prevUserId !== nextUserId) {
            setRecord(null);
            setHistory([]);
            setCards([]);
            setCardsError(null);
            setTab("analyze");
          }
          return nextSession ?? null;
        });
        setAuthLoading(false);
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      setCards([]);
      setCardsLoading(false);
      return;
    }
    void loadCards();
  }, [session?.user?.id, loadCards]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } finally {
      setSigningOut(false);
    }
  }

  function handleAnalyzed(newRecord: AnalysisRecord) {
    setRecord(newRecord);
    setHistory((prev) => {
      const withoutDup = prev.filter((item) => item.id !== newRecord.id);
      return [newRecord, ...withoutDup].slice(0, MAX_HISTORY);
    });
  }

  function handleCardSaved(newCard: Flashcard) {
    setCards((prev) => {
      if (newCard?.id && prev.some((c) => c.id === newCard.id)) {
        return prev.map((c) => (c.id === newCard.id ? newCard : c));
      }
      return [newCard, ...prev];
    });
  }

  async function handleUpdate(id: string, changes: Partial<Flashcard>) {
    const updated = await updateFlashcard(id, changes);
    setCards((prev) => prev.map((c) => (c.id === id ? updated : c)));
  }

  async function handleDelete(id: string) {
    await deleteFlashcard(id);
    setCards((prev) => prev.filter((c) => c.id !== id));
  }

  if (authLoading) {
    return (
      <div
        className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 gap-2 text-sm"
        dir={dir}
      >
        <Loader2 className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
        <span>{t.checkingSession}</span>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const userEmail =
    session.user.email || (lang === "ar" ? "حساب مسجّل" : "Signed-in account");

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 text-slate-900 transition-colors dark:from-slate-950 dark:to-slate-900 dark:text-slate-100"
      dir={dir}
    >
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10 dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shrink-0">
              <BrainCircuit className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {t.appName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              title={userEmail}
              className="hidden md:inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[160px] truncate"
            >
              <UserCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
              <span className="truncate">{userEmail}</span>
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? t.lightMode : t.darkMode}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">{t.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span className="hidden sm:inline">{t.darkMode}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Languages className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>{t.switchLangLabel}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-red-950/60 dark:hover:border-red-900 dark:hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>

        <nav
          className="mx-auto flex max-w-3xl gap-1 px-4"
          aria-label={lang === "ar" ? "التنقل الرئيسي" : "Main navigation"}
        >
          {(
            [
              { id: "analyze" as Tab, label: t.analyzeTab, icon: Sparkles },
              {
                id: "cards" as Tab,
                label: `${t.cardsTab}${cards.length > 0 ? ` (${cards.length})` : ""}`,
                icon: Layers,
              },
            ]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                tab === id
                  ? "border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-300"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {tab === "analyze" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <AnalyzeForm onAnalyzed={handleAnalyzed} />
            </div>

            {history.length > 1 && (
              <section
                aria-label={t.recentHistory}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <History className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    {t.recentHistory} ({history.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHistory(record ? [record] : [])}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3 w-3" />
                    {t.clearHistory}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {history.map((item, idx) => {
                    const isSelected = record?.id === item.id;
                    const preview = safeTextPreview(item.input_text);
                    const fallbackLabel =
                      lang === "ar" ? `تحليل #${idx + 1}` : `Analysis #${idx + 1}`;
                    const shortLabel =
                      preview.length > 42
                        ? `${preview.slice(0, 42)}…`
                        : preview || fallbackLabel;

                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => setRecord(item)}
                        dir="auto"
                        className={`max-w-full truncate rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isSelected
                            ? "border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {record && (
              <section
                aria-label={lang === "ar" ? "نتيجة التحليل" : "Analysis Result"}
              >
                <AnalysisResult record={record} onSaved={handleCardSaved} />
              </section>
            )}
          </div>
        )}

        {tab === "cards" && (
          <FlashcardList
            cards={cards}
            loading={cardsLoading}
            error={cardsError}
            onReload={loadCards}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onNewCard={() => setTab("analyze")}
          />
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-8 pt-2 text-center text-xs text-slate-400 dark:text-slate-500">
        {t.footerText}
      </footer>

      {cardsLoading && tab === "cards" && (
        <div className="fixed inset-x-0 bottom-4 flex justify-center pointer-events-none">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-2 text-xs text-white dark:bg-slate-800">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {t.updating}
          </span>
        </div>
      )}
    </div>
  );
}