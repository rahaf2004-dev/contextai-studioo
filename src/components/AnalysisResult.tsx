import { useEffect, useMemo, useState } from "react";
import {
  Save,
  BookOpen,
  GraduationCap,
  Globe,
  Quote,
  Lightbulb,
  Check,
  FlaskConical,
  Zap,
  Sparkles,
  PlusCircle,
  Copy,
  RotateCcw,
  ArrowUpRight,
  Volume2,
  Square,
} from "lucide-react";
import {
  buildDynamicDraftCards,
  createFlashcard,
  type AnalysisRecord,
  type DraftFlashcard,
  type Flashcard,
} from "@/lib/api";
import { speakText, stopSpeaking } from "@/lib/speech";
import { useSettings } from "@/lib/settings";

interface AnalysisResultProps {
  record: AnalysisRecord;
  onSaved: (card: Flashcard) => void;
}

const safeTrim = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

function SpeakButton({
  text,
  id,
  activeId,
  setActiveId,
  label,
}: {
  text: string;
  id: string;
  activeId: string | null;
  setActiveId: (next: string | null) => void;
  label?: string;
}) {
  const { t } = useSettings();
  const resolvedLabel = label ?? t.listen;
  const isSpeaking = activeId === id;

  function handleToggle() {
    if (!text) return;
    if (isSpeaking) {
      stopSpeaking();
      setActiveId(null);
      return;
    }

    const started = speakText(text, {
      onStart: () => setActiveId(id),
      onEnd: () => setActiveId(null),
    });

    if (!started) {
      setActiveId(null);
    }
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={!text}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition disabled:opacity-40 ${
        isSpeaking
          ? "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
      }`}
    >
      {isSpeaking ? (
        <>
          <Square className="h-3 w-3 fill-current" />
          <span>{t.stop}</span>
        </>
      ) : (
        <>
          <Volume2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span>{resolvedLabel}</span>
        </>
      )}
    </button>
  );
}

function CopyAction({ text, label }: { text: string; label?: string }) {
  const { t } = useSettings();
  const resolvedLabel = label ?? t.copy;
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!text}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span className="text-emerald-700 dark:text-emerald-300">
            {t.copied}
          </span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{resolvedLabel}</span>
        </>
      )}
    </button>
  );
}

function Section({
  icon,
  title,
  action,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
          <span className="text-teal-600 dark:text-teal-400">{icon}</span>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function AnalysisResult({ record, onSaved }: AnalysisResultProps) {
  const { lang } = useSettings();

  const analysis = record.analysis ?? ({} as AnalysisRecord["analysis"]);
  const keyWords = Array.isArray(analysis.keyWords) ? analysis.keyWords : [];
  const examples = Array.isArray(analysis.examples) ? analysis.examples : [];
  const suggestedTags = Array.isArray(analysis.suggestedTags)
    ? analysis.suggestedTags
    : [];

  const tagSeparator = lang === "ar" ? "، " : ", ";

  const [front, setFront] = useState(() => safeTrim(analysis.suggestedFront));
  const [back, setBack] = useState(() => safeTrim(analysis.suggestedBack));
  const [tags, setTags] = useState(() =>
    suggestedTags
      .map((itemTag) => safeTrim(itemTag))
      .filter(Boolean)
      .join(tagSeparator),
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const [savedDraftIds, setSavedDraftIds] = useState<string[]>([]);
  const [savingDraftId, setSavingDraftId] = useState<string | null>(null);
  const [savingAllDrafts, setSavingAllDrafts] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const dynamicDrafts = useMemo(() => {
    try {
      const drafts = buildDynamicDraftCards(record);
      return Array.isArray(drafts) ? drafts : [];
    } catch {
      return [];
    }
  }, [record]);

  useEffect(() => {
    const nextAnalysis = record.analysis ?? ({} as AnalysisRecord["analysis"]);
    const nextTags = Array.isArray(nextAnalysis.suggestedTags)
      ? nextAnalysis.suggestedTags
      : [];

    setFront(safeTrim(nextAnalysis.suggestedFront));
    setBack(safeTrim(nextAnalysis.suggestedBack));
    setTags(
      nextTags
        .map((itemTag) => safeTrim(itemTag))
        .filter(Boolean)
        .join(tagSeparator),
    );
    setSaved(false);
    setError(null);
    setSavedDraftIds([]);
    setBulkProgress(null);
    stopSpeaking();
    setSpeakingId(null);
  }, [record.id, record.analysis, tagSeparator]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  function loadIntoMainCard(
    nextFront: string,
    nextBack: string,
    extraTag?: string,
  ) {
    setFront(nextFront);
    setBack(nextBack);
    if (extraTag) {
      const current = safeTrim(tags);
      const parts = current
        ? current
            .split(/[,،]/)
            .map((part) => safeTrim(part))
            .filter(Boolean)
        : [];
      if (!parts.includes(extraTag)) {
        setTags([...parts, extraTag].join(tagSeparator));
      }
    }
    setSaved(false);
    document
      .getElementById("main-card-editor")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetMainCardSuggestion() {
    const baseAnalysis = record.analysis ?? ({} as AnalysisRecord["analysis"]);
    const baseTags = Array.isArray(baseAnalysis.suggestedTags)
      ? baseAnalysis.suggestedTags
      : [];
    setFront(safeTrim(baseAnalysis.suggestedFront));
    setBack(safeTrim(baseAnalysis.suggestedBack));
    setTags(
      baseTags
        .map((itemTag) => safeTrim(itemTag))
        .filter(Boolean)
        .join(tagSeparator),
    );
    setSaved(false);
  }

  async function handleSave() {
    setError(null);
    const cleanFront = safeTrim(front);
    const cleanBack = safeTrim(back);

    if (cleanFront.length === 0 || cleanBack.length === 0) {
      setError(
        lang === "ar"
          ? "وجه البطاقة وظهرها مطلوبان قبل الحفظ."
          : "Both the front and back of the flashcard are required before saving.",
      );
      return;
    }

    setSaving(true);
    try {
      const tagList = safeTrim(tags)
        .split(/[,،]/)
        .map((part) => safeTrim(part))
        .filter(Boolean);

      const card = await createFlashcard({
        analysis_id: record.id,
        front: cleanFront,
        back: cleanBack,
        context_text: safeTrim(record.input_text),
        tags: tagList,
      });
      setSaved(true);
      onSaved(card);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر حفظ البطاقة."
            : "Failed to save flashcard.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveDraft(draft: DraftFlashcard) {
    if (!draft?.id || savedDraftIds.includes(draft.id)) return;
    setError(null);
    setSavingDraftId(draft.id);
    try {
      const card = await createFlashcard({
        analysis_id: record.id,
        front: safeTrim(draft.front),
        back: safeTrim(draft.back),
        context_text: safeTrim(record.input_text),
        tags: Array.isArray(draft.tags)
          ? draft.tags.map((itemTag) => safeTrim(itemTag)).filter(Boolean)
          : [],
      });
      setSavedDraftIds((prev) => [...prev, draft.id]);
      onSaved(card);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر حفظ البطاقة المقترحة."
            : "Failed to save suggested flashcard.",
      );
    } finally {
      setSavingDraftId(null);
    }
  }

  async function handleSaveAllDrafts() {
    const pending = dynamicDrafts.filter(
      (d) => d?.id && !savedDraftIds.includes(d.id),
    );
    if (pending.length === 0) return;
    setError(null);
    setSavingAllDrafts(true);
    setBulkProgress({ done: 0, total: pending.length });
    try {
      let count = 0;
      for (const draft of pending) {
        const card = await createFlashcard({
          analysis_id: record.id,
          front: safeTrim(draft.front),
          back: safeTrim(draft.back),
          context_text: safeTrim(record.input_text),
          tags: Array.isArray(draft.tags)
            ? draft.tags.map((itemTag) => safeTrim(itemTag)).filter(Boolean)
            : [],
        });
        count += 1;
        setBulkProgress({ done: count, total: pending.length });
        setSavedDraftIds((prev) =>
          prev.includes(draft.id) ? prev : [...prev, draft.id],
        );
        onSaved(card);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر حفظ جميع البطاقات."
            : "Failed to save all flashcards.",
      );
    } finally {
      setSavingAllDrafts(false);
      setBulkProgress(null);
    }
  }

  const originalText = safeTrim(record.input_text);
  const summaryText = safeTrim(analysis.summary);
  const grammarText = safeTrim(analysis.grammar);
  const culturalText = safeTrim(analysis.culturalNotes);

  return (
    <div className="space-y-5" dir="auto">
      {record.mode === "demo" && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <FlaskConical className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">
              {lang === "ar" ? "وضع المعاينة التجريبي" : "Demo Preview Mode"}
            </strong>
            {safeTrim(record.notice)
              ? ` — ${safeTrim(record.notice)}`
              : lang === "ar"
                ? " — هذا تحليل من قالب محلي، ويمكنك تعديله وحفظ بطاقته كالمعتاد."
                : " — This analysis uses a local template, and you can edit and save its flashcard as usual."}
          </span>
        </div>
      )}
      {record.mode === "real" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        >
          <Zap className="h-4 w-4 shrink-0" />
          <span>
            {lang === "ar"
              ? "تحليل حقيقي مولّد بالذكاء الاصطناعي."
              : "Live AI-generated analysis."}
          </span>
        </div>
      )}

      <Section
        icon={<BookOpen className="h-4 w-4" />}
        title={lang === "ar" ? "النص الأصلي" : "Original Text"}
        action={
          <div className="flex items-center gap-1">
            <SpeakButton
              text={originalText}
              id="original-text"
              activeId={speakingId}
              setActiveId={setSpeakingId}
            />
            <CopyAction text={originalText} />
          </div>
        }
      >
        <p className="text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 rounded-lg px-4 py-3 dark:bg-slate-800/80 dark:text-slate-200">
          {originalText}
        </p>
      </Section>

      <Section
        icon={<Lightbulb className="h-4 w-4" />}
        title={lang === "ar" ? "المعنى في السياق" : "Meaning in Context"}
        action={summaryText ? <CopyAction text={summaryText} /> : undefined}
      >
        <p className="text-slate-700 leading-relaxed whitespace-pre-line dark:text-slate-200">
          {summaryText ||
            (lang === "ar" ? "لا يوجد ملخص." : "No summary available.")}
        </p>
      </Section>

      {keyWords.length > 0 && (
        <Section
          icon={<Globe className="h-4 w-4" />}
          title={
            lang === "ar" ? "مفردات ومقاطع مفتاحية" : "Key Vocabulary & Phrases"
          }
        >
          <ul className="space-y-3">
            {keyWords.map((word, i) => {
              const wordText = safeTrim(word?.text);
              const wordTranslation = safeTrim(word?.translation);
              const wordNote = safeTrim(word?.note);
              const combinedBack = [
                wordTranslation,
                wordNote
                  ? `${lang === "ar" ? "ملاحظة" : "Note"}: ${wordNote}`
                  : "",
              ]
                .filter(Boolean)
                .join("\n");

              return (
                <li
                  key={i}
                  className="rounded-lg bg-slate-50 px-4 py-3 space-y-1.5 dark:bg-slate-800/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {wordText}
                      {wordTranslation && (
                        <span className="text-teal-700 dark:text-teal-400">
                          {" "}
                          — {wordTranslation}
                        </span>
                      )}
                    </p>
                    <div className="flex items-center gap-1">
                      {wordText && (
                        <SpeakButton
                          text={wordText}
                          id={`keyword-${i}`}
                          activeId={speakingId}
                          setActiveId={setSpeakingId}
                        />
                      )}
                      <CopyAction
                        text={
                          wordTranslation
                            ? `${wordText} — ${wordTranslation}`
                            : wordText
                        }
                      />
                      {wordText && (
                        <button
                          type="button"
                          onClick={() =>
                            loadIntoMainCard(
                              wordText,
                              combinedBack || wordText,
                              lang === "ar" ? "مفردات" : "Vocabulary",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/60"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          <span>
                            {lang === "ar" ? "استخدام كبطاقة" : "Use as Card"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  {wordNote && (
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line dark:text-slate-300">
                      {wordNote}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {grammarText && (
        <Section
          icon={<GraduationCap className="h-4 w-4" />}
          title={lang === "ar" ? "البنية اللغوية" : "Grammar & Structure"}
          action={
            <div className="flex items-center gap-1">
              <CopyAction text={grammarText} />
              <button
                type="button"
                onClick={() =>
                  loadIntoMainCard(
                    lang === "ar"
                      ? "قاعدة / بنية لغوية من النص"
                      : "Grammar / Structure from Text",
                    grammarText,
                    lang === "ar" ? "قواعد" : "Grammar",
                  )
                }
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/60"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>
                  {lang === "ar" ? "استخدام كبطاقة" : "Use as Card"}
                </span>
              </button>
            </div>
          }
        >
          <p className="text-slate-700 leading-relaxed whitespace-pre-line dark:text-slate-200">
            {grammarText}
          </p>
        </Section>
      )}

      {culturalText && (
        <Section
          icon={<Quote className="h-4 w-4" />}
          title={lang === "ar" ? "ملاحظات ثقافية" : "Cultural Notes"}
          action={
            <div className="flex items-center gap-1">
              <CopyAction text={culturalText} />
              <button
                type="button"
                onClick={() =>
                  loadIntoMainCard(
                    lang === "ar"
                      ? "ملاحظة ثقافية من النص"
                      : "Cultural Note from Text",
                    culturalText,
                    lang === "ar" ? "ثقافة" : "Culture",
                  )
                }
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/60"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>
                  {lang === "ar" ? "استخدام كبطاقة" : "Use as Card"}
                </span>
              </button>
            </div>
          }
        >
          <p className="text-slate-700 leading-relaxed whitespace-pre-line dark:text-slate-200">
            {culturalText}
          </p>
        </Section>
      )}

      {examples.length > 0 && (
        <Section
          icon={<BookOpen className="h-4 w-4" />}
          title={lang === "ar" ? "أمثلة مشابهة" : "Similar Examples"}
        >
          <ul className="space-y-3">
            {examples.map((ex, i) => {
              const exOriginal = safeTrim(ex?.original);
              const exExplanation = safeTrim(ex?.explanation);

              return (
                <li
                  key={i}
                  className="rounded-lg bg-slate-50 px-4 py-3 space-y-1.5 dark:bg-slate-800/80"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium text-slate-900 flex-1 whitespace-pre-line dark:text-white">
                      {exOriginal}
                    </p>
                    <div className="flex items-center gap-1">
                      {exOriginal && (
                        <SpeakButton
                          text={exOriginal}
                          id={`example-${i}`}
                          activeId={speakingId}
                          setActiveId={setSpeakingId}
                        />
                      )}
                      <CopyAction text={exOriginal} />
                      {exOriginal && (
                        <button
                          type="button"
                          onClick={() =>
                            loadIntoMainCard(
                              exOriginal,
                              exExplanation || exOriginal,
                              lang === "ar" ? "أمثلة" : "Examples",
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950/60"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          <span>
                            {lang === "ar" ? "استخدام كبطاقة" : "Use as Card"}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                  {exExplanation && (
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line dark:text-slate-300">
                      {exExplanation}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <div id="main-card-editor">
        <Section
          icon={<Save className="h-4 w-4" />}
          title={
            lang === "ar"
              ? "بطاقة المراجعة الرئيسية (قابلة للتعديل)"
              : "Main Flashcard (Editable)"
          }
          action={
            <button
              type="button"
              onClick={resetMainCardSuggestion}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="h-3 w-3" />
              <span>
                {lang === "ar" ? "استعادة المقترح" : "Reset Suggestion"}
              </span>
            </button>
          }
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="card-front"
                className="block text-xs font-medium text-slate-600 mb-1.5 dark:text-slate-300"
              >
                {lang === "ar" ? "وجه البطاقة" : "Card Front"}
              </label>
              <textarea
                id="card-front"
                value={front}
                onChange={(e) => {
                  setFront(e.target.value);
                  setSaved(false);
                }}
                rows={2}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                dir="auto"
              />
            </div>
            <div>
              <label
                htmlFor="card-back"
                className="block text-xs font-medium text-slate-600 mb-1.5 dark:text-slate-300"
              >
                {lang === "ar" ? "ظهر البطاقة" : "Card Back"}
              </label>
              <textarea
                id="card-back"
                value={back}
                onChange={(e) => {
                  setBack(e.target.value);
                  setSaved(false);
                }}
                rows={3}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                dir="auto"
              />
            </div>
            <div>
              <label
                htmlFor="card-tags"
                className="block text-xs font-medium text-slate-600 mb-1.5 dark:text-slate-300"
              >
                {lang === "ar"
                  ? "الوسوم (افصل بفاصلة)"
                  : "Tags (comma separated)"}
              </label>
              <input
                id="card-tags"
                value={tags}
                onChange={(e) => {
                  setTags(e.target.value);
                  setSaved(false);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                dir="auto"
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || saved}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-700"
            >
              {saved ? (
                <>
                  <Check className="h-4 w-4" />
                  {lang === "ar" ? "تم الحفظ في مكتبتك" : "Saved to Your Deck"}
                </>
              ) : saving ? (
                lang === "ar" ? (
                  "جارٍ الحفظ…"
                ) : (
                  "Saving…"
                )
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  {lang === "ar" ? "احفظ البطاقة" : "Save Flashcard"}
                </>
              )}
            </button>
          </div>
        </Section>
      </div>

      {dynamicDrafts.length > 0 && (
        <Section
          icon={<Sparkles className="h-4 w-4" />}
          title={
            lang === "ar"
              ? "بطاقات ذكية مستخرجة تلقائياً من النص"
              : "Smart Flashcards Extracted Automatically"
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === "ar"
                  ? `تم استخراج ${dynamicDrafts.length} بطاقات متنوعة من مفردات وقواعد وأمثلة هذا النص.`
                  : `Extracted ${dynamicDrafts.length} diverse cards from vocabulary, grammar, and examples in this text.`}
              </p>
              <button
                type="button"
                onClick={handleSaveAllDrafts}
                disabled={
                  savingAllDrafts ||
                  savedDraftIds.length === dynamicDrafts.length
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {savedDraftIds.length === dynamicDrafts.length
                  ? lang === "ar"
                    ? "تم حفظ جميع البطاقات"
                    : "All Cards Saved"
                  : savingAllDrafts
                    ? bulkProgress
                      ? lang === "ar"
                        ? `جارٍ حفظ (${bulkProgress.done} / ${bulkProgress.total})…`
                        : `Saving (${bulkProgress.done} / ${bulkProgress.total})…`
                      : lang === "ar"
                        ? "جارٍ حفظ البطاقات…"
                        : "Saving cards…"
                    : lang === "ar"
                      ? "حفظ الكل في بطاقاتي"
                      : "Save All to My Cards"}
              </button>
            </div>

            <ul className="space-y-2.5">
              {dynamicDrafts.map((draft) => {
                const isDraftSaved = savedDraftIds.includes(draft.id);
                const isDraftSaving = savingDraftId === draft.id;

                return (
                  <li
                    key={draft.id}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/70"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block rounded-full bg-teal-100/80 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        {safeTrim(draft.category)}
                      </span>
                      <p className="font-semibold text-slate-900 text-sm dark:text-white">
                        {safeTrim(draft.front)}
                      </p>
                      <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed dark:text-slate-300">
                        {safeTrim(draft.back)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveDraft(draft)}
                      disabled={
                        isDraftSaved || isDraftSaving || savingAllDrafts
                      }
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {isDraftSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          {lang === "ar" ? "محفوظة" : "Saved"}
                        </>
                      ) : isDraftSaving ? (
                        lang === "ar" ? (
                          "جارٍ الحفظ…"
                        ) : (
                          "Saving…"
                        )
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" />
                          {lang === "ar" ? "حفظ" : "Save"}
                        </>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </Section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}
    </div>
  );
}