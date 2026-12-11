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
} from "lucide-react";
import AnalyzeForm from "@/components/AnalyzeForm";
import AnalysisResult from "@/components/AnalysisResult";
import FlashcardList from "@/components/FlashcardList";
import AuthScreen from "@/components/AuthScreen";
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
        err instanceof ApiError ? err.message : "تعذّر تحميل البطاقات.",
      );
    } finally {
      setCardsLoading(false);
    }
  }, []);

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
        className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100 flex items-center justify-center text-slate-600 gap-2 text-sm"
        dir="rtl"
      >
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        <span>جارٍ التحقق من الجلسة…</span>
      </div>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  const userEmail = session.user.email || "حساب مسجّل";

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100"
      dir="rtl"
    >
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shrink-0">
              <BrainCircuit className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                ContextAI Studio
              </h1>
              <p className="text-xs text-slate-500 truncate">
                افهم النصوص في سياقها واحفظ بطاقات مراجعة ذكية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              title={userEmail}
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 max-w-[180px] truncate"
            >
              <UserCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
              <span className="truncate">{userEmail}</span>
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-red-50 hover:border-red-200 hover:text-red-700 disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        <nav
          className="mx-auto flex max-w-3xl gap-1 px-4"
          aria-label="التنقل الرئيسي"
        >
          {(
            [
              { id: "analyze" as Tab, label: "تحليل نص", icon: Sparkles },
              {
                id: "cards" as Tab,
                label: `بطاقاتي${cards.length > 0 ? ` (${cards.length})` : ""}`,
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
                  ? "border-teal-600 text-teal-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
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
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <AnalyzeForm onAnalyzed={handleAnalyzed} />
            </div>

            {history.length > 1 && (
              <section
                aria-label="سجل التحليلات الأخيرة"
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <History className="h-4 w-4 text-teal-600" />
                    تحليلات الجلسة الأخيرة ({history.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setHistory(record ? [record] : [])}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                    مسح السجل
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {history.map((item, idx) => {
                    const isSelected = record?.id === item.id;
                    const preview = safeTextPreview(item.input_text);
                    const shortLabel =
                      preview.length > 42
                        ? `${preview.slice(0, 42)}…`
                        : preview || `تحليل #${idx + 1}`;

                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        onClick={() => setRecord(item)}
                        dir="auto"
                        className={`max-w-full truncate rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isSelected
                            ? "border-teal-600 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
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
              <section aria-label="نتيجة التحليل">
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

      <footer className="mx-auto max-w-3xl px-4 pb-8 pt-2 text-center text-xs text-slate-400">
        ContextAI Studio — منصة ذكية لفهم النصوص ومراجعة البطاقات
      </footer>

      {cardsLoading && tab === "cards" && (
        <div className="fixed inset-x-0 bottom-4 flex justify-center pointer-events-none">
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-2 text-xs text-white">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            تحديث…
          </span>
        </div>
      )}
    </div>
  );
}