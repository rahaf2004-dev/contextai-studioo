import { useEffect, useMemo, useState } from "react";
import {
  Layers,
  Loader2,
  AlertCircle,
  Plus,
  ChevronDown,
  ChevronUp,
  Trash2,
  Check,
  RotateCcw,
  Search,
  GraduationCap,
  Download,
  Eye,
  Shuffle,
  X,
  Copy,
  Tag,
  Volume2,
  Square,
  CalendarClock,
} from "lucide-react";
import {
  calculateNextReview,
  isCardDueForReview,
  type CardStatus,
  type Flashcard,
} from "@/lib/api";
import { speakText, stopSpeaking } from "@/lib/speech";
import { useSettings, type TranslationDict } from "@/lib/settings";

function getStatusMeta(
  t: TranslationDict,
): Record<CardStatus, { label: string; classes: string }> {
  return {
    new: {
      label: t.statusNew,
      classes:
        "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800/70",
    },
    learning: {
      label: t.statusLearning,
      classes:
        "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/70",
    },
    mastered: {
      label: t.statusMastered,
      classes:
        "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/70",
    },
  };
}

const STATUS_ORDER: CardStatus[] = ["new", "learning", "mastered"];

const safeStr = (value: unknown): string =>
  typeof value === "string" ? value : "";

const safeTrim = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const safeTags = (tags: unknown): string[] =>
  Array.isArray(tags) ? tags.map((t) => safeTrim(t)).filter(Boolean) : [];

const safeStatus = (status: unknown): CardStatus =>
  status === "new" || status === "learning" || status === "mastered"
    ? status
    : "new";

function formatIntervalHint(days: number, t: TranslationDict): string {
  if (days <= 0) return t.todayHint;
  if (days === 1) return t.tomorrowHint;
  return t.inDays(days);
}

function formatDueBadge(
  card: Flashcard,
  t: TranslationDict,
  nowMs: number = Date.now(),
): {
  label: string;
  isDue: boolean;
} {
  if (isCardDueForReview(card, nowMs)) {
    return { label: t.dueToday, isDue: true };
  }
  if (!card.next_review_at) {
    return { label: t.dueToday, isDue: true };
  }
  const targetMs = Date.parse(card.next_review_at);
  if (Number.isNaN(targetMs)) {
    return { label: t.scheduled, isDue: false };
  }
  const diffDays = Math.max(
    1,
    Math.round((targetMs - nowMs) / (1000 * 60 * 60 * 24)),
  );
  return {
    label: diffDays === 1 ? t.inOneDay : t.inDays(diffDays),
    isDue: false,
  };
}

interface FlashcardListProps {
  cards: Flashcard[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onUpdate: (id: string, changes: Partial<Flashcard>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNewCard: () => void;
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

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
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition disabled:opacity-40 ${
        isSpeaking
          ? "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300"
          : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
      }`}
    >
      {isSpeaking ? (
        <>
          <Square className="h-3.5 w-3.5 fill-current" />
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

function CopyButton({ text, label }: { text: string; label?: string }) {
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
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="text-emerald-700 dark:text-emerald-300">
            {t.copied}
          </span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{resolvedLabel}</span>
        </>
      )}
    </button>
  );
}

function StudyDeckModal({
  cards,
  onClose,
  onUpdate,
  onError,
}: {
  cards: Flashcard[];
  onClose: () => void;
  onUpdate: (id: string, changes: Partial<Flashcard>) => Promise<void>;
  onError?: (msg: string | null) => void;
}) {
  const { lang, t } = useSettings();
  const statusMeta = useMemo(() => getStatusMeta(t), [t]);

  const [deck, setDeck] = useState<Flashcard[]>(() =>
    Array.isArray(cards) ? cards : [],
  );
  const [index, setIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    setDeck((prev) => {
      const incoming = Array.isArray(cards) ? cards : [];
      if (prev.length === 0) return incoming;
      const incomingMap = new Map(incoming.map((c) => [c.id, c]));
      const merged = prev
        .filter((c) => incomingMap.has(c.id))
        .map((c) => ({ ...c, ...incomingMap.get(c.id) }));
      return merged.length > 0 ? merged : incoming;
    });
  }, [cards]);

  useEffect(() => {
    stopSpeaking();
    setSpeakingId(null);
  }, [index, showBack]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const safeIndex = deck.length > 0 ? index % deck.length : 0;
  const current = deck[safeIndex];
  const currentFront = safeStr(current?.front);
  const currentBack = safeStr(current?.back);
  const currentContext = safeTrim(current?.context_text);
  const currentStatus = safeStatus(current?.status);

  function handleShuffle() {
    stopSpeaking();
    setSpeakingId(null);
    const copy = [...deck];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setDeck(copy);
    setIndex(0);
    setShowBack(false);
  }

  async function handleRate(status: CardStatus) {
    if (!current?.id || busy) return;
    stopSpeaking();
    setSpeakingId(null);
    setBusy(true);
    onError?.(null);
    try {
      const schedule = calculateNextReview(current, status);
      const nextChanges: Partial<Flashcard> = {
        status: schedule.status,
        interval_days: schedule.interval_days,
        ease_factor: schedule.ease_factor,
        next_review_at: schedule.next_review_at,
      };
      await onUpdate(current.id, nextChanges);
      setDeck((prev) =>
        prev.map((c) => (c.id === current.id ? { ...c, ...nextChanges } : c)),
      );
      setShowBack(false);
      setIndex((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
    } catch (err) {
      onError?.(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر تحديث حالة البطاقة."
            : "Failed to update card status.",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        stopSpeaking();
        onClose();
        return;
      }
      if (busy || !current) return;
      if (!showBack && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setShowBack(true);
        return;
      }
      if (e.key === "1") {
        e.preventDefault();
        void handleRate("new");
      } else if (e.key === "2") {
        e.preventDefault();
        void handleRate("learning");
      } else if (e.key === "3") {
        e.preventDefault();
        void handleRate("mastered");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (deck.length === 0 || !current) return null;

  const progressPct = Math.round(((safeIndex + 1) / deck.length) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.studySessionTitle}
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-wrap">
              <GraduationCap className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              <h2 className="font-bold text-slate-900 dark:text-white">
                {t.studySessionTitle}
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {safeIndex + 1} / {deck.length}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta[currentStatus].classes}`}
              >
                {statusMeta[currentStatus].label}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleShuffle}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Shuffle className="h-3.5 w-3.5" />
                {t.shuffle}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onClose();
                }}
                aria-label={t.cancel}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full bg-teal-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 min-h-[180px] flex flex-col justify-between space-y-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="space-y-2" dir="auto">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                {t.frontLabel}
              </span>
              <div className="flex items-center gap-1">
                <SpeakButton
                  text={currentFront}
                  id="study-front"
                  activeId={speakingId}
                  setActiveId={setSpeakingId}
                />
                <CopyButton text={currentFront} />
              </div>
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-white leading-relaxed whitespace-pre-line">
              {currentFront}
            </p>
          </div>

          {showBack ? (
            <div
              className="border-t border-slate-200 pt-3 space-y-2 dark:border-slate-800"
              dir="auto"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.backLabel}
                </span>
                <div className="flex items-center gap-1">
                  <SpeakButton
                    text={currentBack}
                    id="study-back"
                    activeId={speakingId}
                    setActiveId={setSpeakingId}
                  />
                  <CopyButton text={currentBack} />
                </div>
              </div>
              <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                {currentBack}
              </p>
              {currentContext && (
                <p className="rounded-lg bg-white px-3 py-2 text-xs text-slate-500 border border-slate-200/70 whitespace-pre-line dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800">
                  {currentContext}
                </p>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowBack(true)}
              className="self-start inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700"
            >
              <Eye className="h-3.5 w-3.5" />
              {t.showAnswer}
            </button>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium">{t.ratePrompt}</span>
            <span className="hidden sm:inline">{t.shortcutsHint}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {STATUS_ORDER.map((status, idx) => {
              const preview = calculateNextReview(current, status);
              return (
                <button
                  key={status}
                  type="button"
                  disabled={busy}
                  onClick={() => handleRate(status)}
                  className={`flex flex-col items-center rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-60 ${statusMeta[status].classes}`}
                >
                  <span>
                    {statusMeta[status].label} ({idx + 1})
                  </span>
                  <span className="text-[10px] opacity-80 mt-0.5">
                    {formatIntervalHint(preview.interval_days, t)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function FlashcardRow({
  card,
  onUpdate,
  onDelete,
  speakingId,
  setSpeakingId,
  onError,
}: Pick<FlashcardListProps, "onUpdate" | "onDelete"> & {
  card: Flashcard;
  speakingId: string | null;
  setSpeakingId: (next: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const { lang, dir, t } = useSettings();
  const statusMeta = useMemo(() => getStatusMeta(t), [t]);

  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [front, setFront] = useState(() => safeStr(card?.front));
  const [back, setBack] = useState(() => safeStr(card?.back));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFront(safeStr(card?.front));
    setBack(safeStr(card?.back));
  }, [card?.front, card?.back]);

  async function handleStatusChange(status: CardStatus) {
    if (!card?.id || busy) return;
    setBusy(true);
    onError(null);
    try {
      const schedule = calculateNextReview(card, status);
      await onUpdate(card.id, {
        status: schedule.status,
        interval_days: schedule.interval_days,
        ease_factor: schedule.ease_factor,
        next_review_at: schedule.next_review_at,
      });
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر تحديث حالة البطاقة."
            : "Failed to update card status.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!card?.id || busy) return;
    const cleanFront = safeTrim(front);
    const cleanBack = safeTrim(back);
    if (cleanFront.length === 0 || cleanBack.length === 0) return;
    setBusy(true);
    onError(null);
    try {
      await onUpdate(card.id, { front: cleanFront, back: cleanBack });
      setEditing(false);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر حفظ التعديل."
            : "Failed to save changes.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!card?.id || busy) return;
    setBusy(true);
    onError(null);
    try {
      await onDelete(card.id);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : lang === "ar"
            ? "تعذّر حذف البطاقة."
            : "Failed to delete card.",
      );
    } finally {
      setBusy(false);
    }
  }

  const cardStatus = safeStatus(card?.status);
  const meta = statusMeta[cardStatus];
  const dueBadge = formatDueBadge(card, t);
  const cardFront = safeStr(card?.front);
  const cardBack = safeStr(card?.back);
  const cardContext = safeTrim(card?.context_text);
  const tags = safeTags(card?.tags);
  const rowKey = card?.id || cardFront;

  return (
    <li className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className={`flex w-full items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 transition dark:hover:bg-slate-800/60 ${
          dir === "rtl" ? "text-right" : "text-left"
        }`}
      >
        <span className="flex-1 min-w-0">
          <span
            className="block truncate font-medium text-slate-900 dark:text-white"
            dir="auto"
          >
            {cardFront}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <span
              className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.classes}`}
            >
              {meta.label}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                dueBadge.isDue
                  ? "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800/70 dark:bg-teal-950/70 dark:text-teal-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <CalendarClock className="h-3 w-3" />
              {dueBadge.label}
            </span>
            {tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {tag}
              </span>
            ))}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 py-4 space-y-4 dark:border-slate-800">
          {editing ? (
            <div className="space-y-3">
              <textarea
                value={front}
                onChange={(e) => setFront(e.target.value)}
                rows={2}
                aria-label={t.frontLabel}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                dir="auto"
              />
              <textarea
                value={back}
                onChange={(e) => setBack(e.target.value)}
                rows={3}
                aria-label={t.backLabel}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                dir="auto"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {t.saveEdit}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setFront(cardFront);
                    setBack(cardBack);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2" dir="auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                  {t.answerAndExplanation}
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  <SpeakButton
                    text={cardFront}
                    id={`row-front-${rowKey}`}
                    activeId={speakingId}
                    setActiveId={setSpeakingId}
                    label={t.speakFront}
                  />
                  <SpeakButton
                    text={cardBack}
                    id={`row-back-${rowKey}`}
                    activeId={speakingId}
                    setActiveId={setSpeakingId}
                    label={t.speakBack}
                  />
                  <CopyButton text={cardFront} label={t.copyFront} />
                  <CopyButton text={cardBack} label={t.copyBack} />
                </div>
              </div>
              <p className="text-slate-900 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                {cardBack}
              </p>
              {cardContext && (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500 italic leading-relaxed whitespace-pre-line dark:bg-slate-800/70 dark:text-slate-400">
                  {cardContext}
                </p>
              )}
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-medium text-teal-800 dark:bg-teal-950/60 dark:border-teal-800/70 dark:text-teal-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.reviewStatusLabel}
            </span>
            {STATUS_ORDER.map((status) => {
              const preview = calculateNextReview(card, status);
              return (
                <button
                  key={status}
                  type="button"
                  disabled={busy}
                  onClick={() => handleStatusChange(status)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition hover:opacity-90 ${
                    cardStatus === status
                      ? statusMeta[status].classes
                      : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/70"
                  }`}
                >
                  {statusMeta[status].label} ·{" "}
                  {formatIntervalHint(preview.interval_days, t)}
                </button>
              );
            })}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {editing ? t.closeEdit : t.edit}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.delete}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function FlashcardList({
  cards,
  loading,
  error,
  onReload,
  onUpdate,
  onDelete,
  onNewCard,
}: FlashcardListProps) {
  const { dir, t } = useSettings();
  const statusMeta = useMemo(() => getStatusMeta(t), [t]);

  const safeCards = useMemo(
    () => (Array.isArray(cards) ? cards : []),
    [cards],
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "due" | CardStatus
  >("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [studying, setStudying] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const counts = useMemo(() => {
    const now = Date.now();
    return {
      all: safeCards.length,
      due: safeCards.filter((c) => isCardDueForReview(c, now)).length,
      new: safeCards.filter((c) => safeStatus(c?.status) === "new").length,
      learning: safeCards.filter((c) => safeStatus(c?.status) === "learning")
        .length,
      mastered: safeCards.filter((c) => safeStatus(c?.status) === "mastered")
        .length,
    };
  }, [safeCards]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    safeCards.forEach((c) => safeTags(c?.tags).forEach((t) => set.add(t)));
    return Array.from(set);
  }, [safeCards]);

  const filteredCards = useMemo(() => {
    const now = Date.now();
    const q = safeTrim(query).toLowerCase();
    return safeCards.filter((card) => {
      const cardStatus = safeStatus(card?.status);
      if (statusFilter === "due" && !isCardDueForReview(card, now)) return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "due" &&
        cardStatus !== statusFilter
      ) {
        return false;
      }

      const tags = safeTags(card?.tags);
      if (selectedTag && !tags.includes(selectedTag)) return false;

      if (!q) return true;

      const front = safeStr(card?.front).toLowerCase();
      const back = safeStr(card?.back).toLowerCase();
      const contextText = safeStr(card?.context_text).toLowerCase();

      return (
        front.includes(q) ||
        back.includes(q) ||
        contextText.includes(q) ||
        tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [safeCards, query, statusFilter, selectedTag]);

  function handleExportMarkdown() {
    const md = filteredCards
      .map((c, i) => {
        const st = safeStatus(c?.status);
        const front = safeStr(c?.front);
        const back = safeStr(c?.back).replace(/\n+/g, " | ");
        const tags = safeTags(c?.tags);
        return `### ${i + 1}. ${front}\n- **${t.reviewStatusLabel}** ${statusMeta[st].label}\n- **${t.answerAndExplanation}:** ${back}${
          tags.length ? `\n- **${t.tagsLabel}** ${tags.join(", ")}` : ""
        }`;
      })
      .join("\n\n");
    downloadFile("contextai-flashcards.md", md, "text/markdown;charset=utf-8");
  }

  function handleExportJson() {
    downloadFile(
      "contextai-flashcards.json",
      JSON.stringify(filteredCards, null, 2),
      "application/json;charset=utf-8",
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-slate-500 dark:text-slate-400">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t.loadingCards}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
        <div className="flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          {t.retry}
        </button>
      </div>
    );
  }

  if (safeCards.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900/60">
        <Layers className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
        <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">
          {t.noCardsTitle}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {t.noCardsHint}
        </p>
        <button
          type="button"
          onClick={onNewCard}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          {t.startAnalyzeBtn}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label={t.cancel}
            className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className={`h-4 w-4 text-slate-400 absolute top-1/2 -translate-y-1/2 pointer-events-none ${
                dir === "rtl" ? "right-3" : "left-3"
              }`}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className={`w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 text-sm text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800 ${
                dir === "rtl" ? "pr-9 pl-3" : "pl-9 pr-3"
              }`}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setSpeakingId(null);
                setStudying(true);
              }}
              disabled={filteredCards.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-700 disabled:opacity-50"
            >
              <GraduationCap className="h-4 w-4" />
              {t.studyMode} ({filteredCards.length})
            </button>
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={filteredCards.length === 0}
              title="Markdown"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              MD
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={filteredCards.length === 0}
              title="JSON"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              JSON
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `${t.allFilter} (${counts.all})` },
              { id: "due", label: `${t.dueFilter} (${counts.due})` },
              { id: "new", label: `${t.newFilter} (${counts.new})` },
              {
                id: "learning",
                label: `${t.learningFilter} (${counts.learning})`,
              },
              {
                id: "mastered",
                label: `${t.masteredFilter} (${counts.mastered})`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                statusFilter === item.id
                  ? "bg-slate-900 text-white dark:bg-teal-600 dark:text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {availableTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              <Tag className="h-3 w-3" />
              {t.tagsLabel}
            </span>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag ? null : tag))
                }
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  selectedTag === tag
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {tag}
              </button>
            ))}
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="text-[11px] text-red-600 hover:underline dark:text-red-400"
              >
                {t.clearTag}
              </button>
            )}
          </div>
        )}
      </div>

      {filteredCards.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          {t.noMatchingCards}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {filteredCards.map((card, index) => (
            <FlashcardRow
              key={card.id || `${safeStr(card.front)}-${index}`}
              card={card}
              onUpdate={onUpdate}
              onDelete={onDelete}
              speakingId={speakingId}
              setSpeakingId={setSpeakingId}
              onError={setActionError}
            />
          ))}
        </ul>
      )}

      {studying && filteredCards.length > 0 && (
        <StudyDeckModal
          cards={filteredCards}
          onClose={() => setStudying(false)}
          onUpdate={onUpdate}
          onError={setActionError}
        />
      )}
    </div>
  );
}