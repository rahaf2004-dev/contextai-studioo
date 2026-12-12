import { useState } from "react";
import {
  Loader2,
  Sparkles,
  AlertCircle,
  Languages,
  RotateCcw,
  FlaskConical,
  Zap,
  Eraser,
} from "lucide-react";
import { analyzeViaApi, type AnalysisMode, type AnalysisRecord } from "@/lib/api";
import { useSettings } from "@/lib/settings";

const LANGUAGE_OPTIONS = [
  "العربية",
  "English",
  "Français",
  "Español",
  "Deutsch",
  "Türkçe",
];

const SAMPLE_PRESETS = [
  {
    arLabel: "إنجليزي",
    enLabel: "English",
    text: "The teacher let us off with a warning, even though we handed the assignment in late.",
  },
  {
    arLabel: "Deutsch",
    enLabel: "Deutsch",
    text: "Heute habe ich den ganzen Morgen Deutsch gelernt und danach einen Spaziergang im Park gemacht.",
  },
  {
    arLabel: "عربي",
    enLabel: "Arabic",
    text: "أنجزت المشروع في موعده المحدد، رغم أن التحديات التقنية كانت كثيرة في البداية.",
  },
];

interface AnalyzeFormProps {
  onAnalyzed: (record: AnalysisRecord) => void;
}

export default function AnalyzeForm({ onAnalyzed }: AnalyzeFormProps) {
  const { lang } = useSettings();

  const [text, setText] = useState("");
  const [language, setLanguage] = useState(LANGUAGE_OPTIONS[0]);
  const [mode, setMode] = useState<AnalysisMode>("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitText() {
    setError(null);

    if (text.trim().length === 0) {
      setError(
        lang === "ar"
          ? "الرجاء إدخال نص أو جملة للتحليل."
          : "Please enter a text or sentence to analyze.",
      );
      return;
    }

    setLoading(true);
    try {
      const record = await analyzeViaApi(text.trim(), language, mode);
      onAnalyzed(record);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "حدث خطأ غير متوقع."
            : "An unexpected error occurred.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitText();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !loading) {
      e.preventDefault();
      void submitText();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <label
            htmlFor="input-text"
            className="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            {lang === "ar" ? "النص أو الجملة" : "Text or Sentence"}
          </label>
          {text.length > 0 && !loading && (
            <button
              type="button"
              onClick={() => {
                setText("");
                setError(null);
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Eraser className="h-3.5 w-3.5" />
              {lang === "ar" ? "مسح" : "Clear"}
            </button>
          )}
        </div>

        <textarea
          id="input-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={5}
          maxLength={4000}
          placeholder={
            lang === "ar"
              ? "الصق هنا جملة أو فقرة تريد فهمها في سياقها… (Ctrl + Enter للتحليل)"
              : "Paste a sentence or paragraph to understand in context… (Ctrl + Enter to analyze)"
          }
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:placeholder:text-slate-500"
          dir="auto"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
              <RotateCcw className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              {lang === "ar" ? "نصوص جاهزة:" : "Sample texts:"}
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.text}
                type="button"
                onClick={() => {
                  setText(preset.text);
                  setError(null);
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-700 transition hover:border-teal-300 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:text-teal-300 dark:hover:border-teal-700 dark:hover:bg-teal-950/60"
              >
                {lang === "ar" ? preset.arLabel : preset.enLabel}
              </button>
            ))}
          </div>
          <span>{text.length} / 4000</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="target-language"
            className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
          >
            <Languages className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            {lang === "ar" ? "لغة الشرح" : "Explanation Language"}
          </label>
          <select
            id="target-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 shadow-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
          >
            {LANGUAGE_OPTIONS.map((itemLang) => (
              <option key={itemLang} value={itemLang}>
                {itemLang}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">
            {lang === "ar" ? "وضع التحليل" : "Analysis Mode"}
          </span>
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
            role="group"
            aria-label={lang === "ar" ? "وضع التحليل" : "Analysis Mode"}
          >
            {(
              [
                {
                  value: "auto" as const,
                  label: lang === "ar" ? "ربط حقيقي" : "Live AI",
                  icon: Zap,
                  hint:
                    lang === "ar"
                      ? "يستخدم المفتاح المتاح، ويتحول تلقائياً للتجريبي عند الفشل"
                      : "Uses available API key and falls back to demo on failure",
                },
                {
                  value: "demo" as const,
                  label: lang === "ar" ? "تجريبي" : "Demo",
                  icon: FlaskConical,
                  hint:
                    lang === "ar"
                      ? "قالب محلي ثابت دون اتصال بمزود ذكاء اصطناعي"
                      : "Static local template without calling an AI provider",
                },
              ]
            ).map(({ value, label, icon: Icon, hint }) => (
              <button
                key={value}
                type="button"
                title={hint}
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  mode === value
                    ? "bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-300"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            {lang === "ar" ? "جارٍ التحليل…" : "Analyzing…"}
          </>
        ) : (
          <>
            <Sparkles className="h-5 w-5" />
            {lang === "ar" ? "حلّل النص" : "Analyze Text"}
          </>
        )}
      </button>
    </form>
  );
}