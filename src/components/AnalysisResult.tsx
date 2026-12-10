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
  label = "استماع",
}: {
  text: string;
  id: string;
  activeId: string | null;
  setActiveId: (next: string | null) => void;
  label?: string;
}) {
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
          ? "bg-teal-100 text-teal-800"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      }`}
    >
      {isSpeaking ? (
        <>
          <Square className="h-3 w-3 fill-current" />
          <span>إيقاف</span>
        </>
      ) : (
        <>
          <Volume2 className="h-3.5 w-3.5 text-teal-600" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

function CopyAction({
  text,
  label = "نسخ",
}: {
  text: string;
  label?: string;
}) {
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
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-600" />
          <span className="text-emerald-700">تم النسخ</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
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
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <span className="text-teal-600">{icon}</span>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function AnalysisResult({ record, onSaved }: AnalysisResultProps) {
  const analysis = record.analysis ?? ({} as AnalysisRecord["analysis"]);
  const keyWords = Array.isArray(analysis.keyWords) ? analysis.keyWords : [];
  const examples = Array.isArray(analysis.examples) ? analysis.examples : [];
  const suggestedTags = Array.isArray(analysis.suggestedTags)
    ? analysis.suggestedTags
    : [];

  const [front, setFront] = useState(() => safeTrim(analysis.suggestedFront));
  const [back, setBack] = useState(() => safeTrim(analysis.suggestedBack));
  const [tags, setTags] = useState(() =>
    suggestedTags.map((t) => safeTrim(t)).filter(Boolean).join("، ")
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
    setTags(nextTags.map((t) => safeTrim(t)).filter(Boolean).join("، "));
    setSaved(false);
    setError(null);
    setSavedDraftIds([]);
    setBulkProgress(null);
    stopSpeaking();
    setSpeakingId(null);
  }, [record.id, record.analysis]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  function loadIntoMainCard(
    nextFront: string,
    nextBack: string,
    extraTag?: string
  ) {
    setFront(nextFront);
    setBack(nextBack);
    if (extraTag) {
      const current = safeTrim(tags);
      const parts = current
        ? current
            .split(/[,،]/)
            .map((t) => safeTrim(t))
            .filter(Boolean)
        : [];
      if (!parts.includes(extraTag)) {
        setTags([...parts, extraTag].join("، "));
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
    setTags(baseTags.map((t) => safeTrim(t)).filter(Boolean).join("، "));
    setSaved(false);
  }

  async function handleSave() {
    setError(null);
    const cleanFront = safeTrim(front);
    const cleanBack = safeTrim(back);

    if (cleanFront.length === 0 || cleanBack.length === 0) {
      setError("وجه البطاقة وظهرها مطلوبان قبل الحفظ.");
      return;
    }

    setSaving(true);
    try {
      const tagList = safeTrim(tags)
        .split(/[,،]/)
        .map((t) => safeTrim(t))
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
      setError(err instanceof Error ? err.message : "تعذّر حفظ البطاقة.");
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
          ? draft.tags.map((t) => safeTrim(t)).filter(Boolean)
          : [],
      });
      setSavedDraftIds((prev) => [...prev, draft.id]);
      onSaved(card);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر حفظ البطاقة المقترحة.");
    } finally {
      setSavingDraftId(null);
    }
  }

  async function handleSaveAllDrafts() {
    const pending = dynamicDrafts.filter(
      (d) => d?.id && !savedDraftIds.includes(d.id)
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
            ? draft.tags.map((t) => safeTrim(t)).filter(Boolean)
            : [],
        });
        count += 1;
        setBulkProgress({ done: count, total: pending.length });
        setSavedDraftIds((prev) =>
          prev.includes(draft.id) ? prev : [...prev, draft.id]
        );
        onSaved(card);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر حفظ جميع البطاقات.");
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
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <FlaskConical className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">وضع المعاينة التجريبي</strong>
            {safeTrim(record.notice)
              ? ` — ${safeTrim(record.notice)}`
              : " — هذا تحليل من قالب محلي، ويمكنك تعديله وحفظ بطاقته كالمعتاد."}
          </span>
        </div>
      )}
      {record.mode === "real" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <Zap className="h-4 w-4 shrink-0" />
          <span>تحليل حقيقي مولّد بالذكاء الاصطناعي.</span>
        </div>
      )}

      <Section
        icon={<BookOpen className="h-4 w-4" />}
        title="النص الأصلي"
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
        <p className="text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 rounded-lg px-4 py-3">
          {originalText}
        </p>
      </Section>

      <Section
        icon={<Lightbulb className="h-4 w-4" />}
        title="المعنى في السياق"
        action={summaryText ? <CopyAction text={summaryText} /> : undefined}
      >
        <p className="text-slate-700 leading-relaxed whitespace-pre-line">
          {summaryText || "لا يوجد ملخص."}
        </p>
      </Section>

      {keyWords.length > 0 && (
        <Section icon={<Globe className="h-4 w-4" />} title="مفردات ومقاطع مفتاحية">
          <ul className="space-y-3">
            {keyWords.map((word, i) => {
              const wordText = safeTrim(word?.text);
              const wordTranslation = safeTrim(word?.translation);
              const wordNote = safeTrim(word?.note);
              const combinedBack = [
                wordTranslation,
                wordNote ? `ملاحظة: ${wordNote}` : "",
              ]
                .filter(Boolean)
                .join("\n");

              return (
                <li key={i} className="rounded-lg bg-slate-50 px-4 py-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      {wordText}
                      {wordTranslation && (
                        <span className="text-teal-700"> — {wordTranslation}</span>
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
                              "مفردات"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          <span>استخدام كبطاقة</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {wordNote && (
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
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
          title="البنية اللغوية"
          action={
            <div className="flex items-center gap-1">
              <CopyAction text={grammarText} />
              <button
                type="button"
                onClick={() =>
                  loadIntoMainCard(
                    "قاعدة / بنية لغوية من النص",
                    grammarText,
                    "قواعد"
                  )
                }
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>استخدام كبطاقة</span>
              </button>
            </div>
          }
        >
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">
            {grammarText}
          </p>
        </Section>
      )}

      {culturalText && (
        <Section
          icon={<Quote className="h-4 w-4" />}
          title="ملاحظات ثقافية"
          action={
            <div className="flex items-center gap-1">
              <CopyAction text={culturalText} />
              <button
                type="button"
                onClick={() =>
                  loadIntoMainCard(
                    "ملاحظة ثقافية من النص",
                    culturalText,
                    "ثقافة"
                  )
                }
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50"
              >
                <ArrowUpRight className="h-3 w-3" />
                <span>استخدام كبطاقة</span>
              </button>
            </div>
          }
        >
          <p className="text-slate-700 leading-relaxed whitespace-pre-line">
            {culturalText}
          </p>
        </Section>
      )}

      {examples.length > 0 && (
        <Section icon={<BookOpen className="h-4 w-4" />} title="أمثلة مشابهة">
          <ul className="space-y-3">
            {examples.map((ex, i) => {
              const exOriginal = safeTrim(ex?.original);
              const exExplanation = safeTrim(ex?.explanation);

              return (
                <li key={i} className="rounded-lg bg-slate-50 px-4 py-3 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium text-slate-900 flex-1 whitespace-pre-line">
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
                              "أمثلة"
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-teal-700 transition hover:bg-teal-50"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          <span>استخدام كبطاقة</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {exExplanation && (
                    <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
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
          title="بطاقة المراجعة الرئيسية (قابلة للتعديل)"
          action={
            <button
              type="button"
              onClick={resetMainCardSuggestion}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              <span>استعادة المقترح</span>
            </button>
          }
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="card-front"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                وجه البطاقة
              </label>
              <textarea
                id="card-front"
                value={front}
                onChange={(e) => {
                  setFront(e.target.value);
                  setSaved(false);
                }}
                rows={2}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y"
                dir="auto"
              />
            </div>
            <div>
              <label
                htmlFor="card-back"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                ظهر البطاقة
              </label>
              <textarea
                id="card-back"
                value={back}
                onChange={(e) => {
                  setBack(e.target.value);
                  setSaved(false);
                }}
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y"
                dir="auto"
              />
            </div>
            <div>
              <label
                htmlFor="card-tags"
                className="block text-xs font-medium text-slate-600 mb-1.5"
              >
                الوسوم (افصل بفاصلة)
              </label>
              <input
                id="card-tags"
                value={tags}
                onChange={(e) => {
                  setTags(e.target.value);
                  setSaved(false);
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition"
                dir="auto"
              />
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving || saved}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saved ? (
                <>
                  <Check className="h-4 w-4" />
                  تم الحفظ في مكتبتك
                </>
              ) : saving ? (
                "جارٍ الحفظ…"
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  احفظ البطاقة
                </>
              )}
            </button>
          </div>
        </Section>
      </div>

      {dynamicDrafts.length > 0 && (
        <Section
          icon={<Sparkles className="h-4 w-4" />}
          title="بطاقاتjjjjj ذكية مستخرجة تلقائياً من النص"
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <p className="text-xs text-slate-500">
                تم استخراج {dynamicDrafts.length} بطاقات متنوعة من مفردات وقواعد وأمثلة هذا النص.
              </p>
              <button
                type="button"
                onClick={handleSaveAllDrafts}
                disabled={savingAllDrafts || savedDraftIds.length === dynamicDrafts.length}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                {savedDraftIds.length === dynamicDrafts.length
                  ? "تم حفظ جميع البطاقات"
                  : savingAllDrafts
                    ? bulkProgress
                      ? `جارٍ حفظ (${bulkProgress.done} / ${bulkProgress.total})…`
                      : "جارٍ حفظ البطاقات…"
                    : "حفظ الكل في بطاقاتي"}
              </button>
            </div>

            <ul className="space-y-2.5">
              {dynamicDrafts.map((draft) => {
                const isDraftSaved = savedDraftIds.includes(draft.id);
                const isDraftSaving = savingDraftId === draft.id;

                return (
                  <li
                    key={draft.id}
                    className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="inline-block rounded-full bg-teal-100/80 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                        {safeTrim(draft.category)}
                      </span>
                      <p className="font-semibold text-slate-900 text-sm">
                        {safeTrim(draft.front)}
                      </p>
                      <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                        {safeTrim(draft.back)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveDraft(draft)}
                      disabled={isDraftSaved || isDraftSaving || savingAllDrafts}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60"
                    >
                      {isDraftSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          محفوظة
                        </>
                      ) : isDraftSaving ? (
                        "جارٍ الحفظ…"
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" />
                          حفظ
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
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}
    </div>
  );
}