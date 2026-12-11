import { useEffect, useMemo, useState } from "react";
import {
  Trash2,
  Edit3,
  Check,
  X,
  Search,
  Layers,
  Volume2,
  Square,
  Copy,
  Play,
  RotateCw,
  CalendarClock,
  Sparkles,
  CheckCircle2,
  Clock,
} from "lucide-react";
import {
  calculateNextReview,
  isCardDueForReview,
  type CardStatus,
  type Flashcard,
} from "@/lib/api";
import { speakText, stopSpeaking } from "@/lib/speech";

interface FlashcardListProps {
  cards: Flashcard[];
  loading: boolean;
  onUpdate: (id: string, changes: Partial<Flashcard>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_META: Record<
  CardStatus,
  { label: string; badgeClass: string; activeBtnClass: string }
> = {
  new: {
    label: "جديدة",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    activeBtnClass: "bg-sky-600 text-white border-sky-600",
  },
  learning: {
    label: "قيد التعلم",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    activeBtnClass: "bg-amber-600 text-white border-amber-600",
  },
  mastered: {
    label: "متقنة",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    activeBtnClass: "bg-emerald-600 text-white border-emerald-600",
  },
};

function normalizeStatus(status: unknown): CardStatus {
  if (status === "learning" || status === "mastered") return status;
  return "new";
}

function formatDueLabel(card: Flashcard, nowMs: number = Date.now()): {
  text: string;
  isDue: boolean;
} {
  const due = isCardDueForReview(card, nowMs);
  if (due) {
    return { text: "مستحقة للمراجعة الآن", isDue: true };
  }

  if (!card.next_review_at) {
    return { text: "مستحقة للمراجعة الآن", isDue: true };
  }

  const targetMs = Date.parse(card.next_review_at);
  if (Number.isNaN(targetMs)) {
    return { text: "مجدولة", isDue: false };
  }

  const diffDays = Math.max(
    1,
    Math.round((targetMs - nowMs) / (1000 * 60 * 60 * 24)),
  );

  if (diffDays === 1) {
    return { text: "القادمة: بعد يوم واحد", isDue: false };
  }
  return { text: `القادمة: بعد ${diffDays} أيام`, isDue: false };
}

function formatIntervalPreview(days: number): string {
  if (days <= 0) return "اليوم";
  if (days === 1) return "غداً (1 يوم)";
  return `بعد ${days} أيام`;
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!text}
      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" />
          <span className="text-emerald-700">تم النسخ</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}

export default function FlashcardList({
  cards,
  loading,
  onUpdate,
  onDelete,
}: FlashcardListProps) {
  const safeCards = Array.isArray(cards) ? cards : [];

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "due" | CardStatus>("all");
  const [selectedTag, setSelectedTag] = useState<string>("all");

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFront, setEditFront] = useState("");
  const [editBack, setEditBack] = useState("");
  const [editTags, setEditTags] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // وضع المراجعة التفاعلي
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [showBackInReview, setShowBackInReview] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    let dueCount = 0;
    let masteredCount = 0;
    let learningCount = 0;
    let newCount = 0;

    for (const card of safeCards) {
      const st = normalizeStatus(card.status);
      if (st === "mastered") masteredCount += 1;
      else if (st === "learning") learningCount += 1;
      else newCount += 1;

      if (isCardDueForReview(card, now)) {
        dueCount += 1;
      }
    }

    const total = safeCards.length;
    const masteryPercent = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

    return {
      total,
      dueCount,
      masteredCount,
      learningCount,
      newCount,
      masteryPercent,
    };
  }, [safeCards]);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const card of safeCards) {
      if (Array.isArray(card.tags)) {
        for (const t of card.tags) {
          const clean = typeof t === "string" ? t.trim() : "";
          if (clean) tagSet.add(clean);
        }
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, "ar"));
  }, [safeCards]);

  const filteredCards = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return safeCards.filter((card) => {
      const st = normalizeStatus(card.status);

      if (statusFilter === "due" && !isCardDueForReview(card, now)) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        statusFilter !== "due" &&
        st !== statusFilter
      ) {
        return false;
      }

      if (selectedTag !== "all") {
        const cardTags = Array.isArray(card.tags) ? card.tags : [];
        if (!cardTags.includes(selectedTag)) return false;
      }

      if (q) {
        const frontMatch = (card.front || "").toLowerCase().includes(q);
        const backMatch = (card.back || "").toLowerCase().includes(q);
        const tagMatch = Array.isArray(card.tags)
          ? card.tags.some((t) => (t || "").toLowerCase().includes(q))
          : false;
        if (!frontMatch && !backMatch && !tagMatch) return false;
      }

      return true;
    });
  }, [safeCards, searchQuery, statusFilter, selectedTag]);

  function toggleSpeak(text: string, id: string) {
    if (!text.trim()) return;
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }

    const ok = speakText(text, {
      onStart: () => setSpeakingId(id),
      onEnd: () => setSpeakingId(null),
    });
    if (!ok) setSpeakingId(null);
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function startEdit(card: Flashcard) {
    setEditingId(card.id);
    setEditFront(card.front || "");
    setEditBack(card.back || "");
    setEditTags(Array.isArray(card.tags) ? card.tags.join("، ") : "");
    setExpandedIds((prev) => ({ ...prev, [card.id]: true }));
    setFeedbackError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditFront("");
    setEditBack("");
    setEditTags("");
  }

  async function handleSaveEdit(id: string) {
    const cleanFront = editFront.trim();
    const cleanBack = editBack.trim();
    if (!cleanFront || !cleanBack) {
      setFeedbackError("وجه البطاقة وظهرها مطلوبان.");
      return;
    }

    setBusyId(id);
    setFeedbackError(null);
    try {
      const parsedTags = editTags
        .split(/[,،]/)
        .map((t) => t.trim())
        .filter(Boolean);

      await onUpdate(id, {
        front: cleanFront,
        back: cleanBack,
        tags: parsedTags,
      });
      setEditingId(null);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "تعذّر حفظ تعديلات البطاقة.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRateCard(card: Flashcard, nextStatus: CardStatus) {
    setBusyId(card.id);
    setFeedbackError(null);
    try {
      const schedule = calculateNextReview(card, nextStatus);
      await onUpdate(card.id, {
        status: schedule.status,
        interval_days: schedule.interval_days,
        ease_factor: schedule.ease_factor,
        next_review_at: schedule.next_review_at,
      });
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "تعذّر تحديث جدول المراجعة.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteCard(id: string) {
    setBusyId(id);
    setFeedbackError(null);
    try {
      await onDelete(id);
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : "تعذّر حذف البطاقة.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function startReviewSession(onlyDue: boolean) {
    const now = Date.now();
    const pool = onlyDue
      ? safeCards.filter((c) => isCardDueForReview(c, now))
      : filteredCards.length > 0
        ? filteredCards
        : safeCards;

    if (pool.length === 0) return;

    stopSpeaking();
    setSpeakingId(null);
    setReviewQueue(pool.map((c) => c.id));
    setReviewIndex(0);
    setShowBackInReview(false);
    setReviewOpen(true);
    setFeedbackError(null);
  }

  function closeReviewSession() {
    stopSpeaking();
    setSpeakingId(null);
    setReviewOpen(false);
    setShowBackInReview(false);
  }

  const activeReviewCard = useMemo(() => {
    if (!reviewOpen || reviewQueue.length === 0) return null;
    const targetId = reviewQueue[reviewIndex];
    return safeCards.find((c) => c.id === targetId) ?? null;
  }, [reviewOpen, reviewQueue, reviewIndex, safeCards]);

  async function handleReviewRating(nextStatus: CardStatus) {
    if (!activeReviewCard) return;
    await handleRateCard(activeReviewCard, nextStatus);
    setShowBackInReview(false);
    if (reviewIndex + 1 < reviewQueue.length) {
      setReviewIndex((prev) => prev + 1);
    } else {
      closeReviewSession();
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
        جارٍ تحميل بطاقاتك الذكية…
      </div>
    );
  }

  if (safeCards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center space-y-2">
        <Layers className="mx-auto h-8 w-8 text-slate-400" />
        <p className="text-base font-semibold text-slate-800">
          لا توجد بطاقات محفوظة بعد
        </p>
        <p className="text-sm text-slate-500">
          حلّل نصاً من تبويب «تحليل نص» ثم احفظ البطاقة الرئيسية أو البطاقات الذكية لتبدأ مراجعتها بنظام التكرار المتباعد.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5" dir="auto">
      {/* لوحة إحصائيات التكرار المتباعد */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal-600" />
              مكتبة البطاقات والتكرار المتباعد (SRS)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              نسبة الإتقان الكلية: <strong className="text-slate-800">{stats.masteryPercent}%</strong> ({stats.masteredCount} من {stats.total})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startReviewSession(true)}
              disabled={stats.dueCount === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              مراجعة المستحقة اليوم ({stats.dueCount})
            </button>

            <button
              type="button"
              onClick={() => startReviewSession(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCw className="h-3.5 w-3.5" />
              جلسة مراجعة للمعروض ({filteredCards.length})
            </button>
          </div>
        </div>

        {/* شريط التقدم */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${stats.masteryPercent}%` }}
          />
        </div>

        {/* بطاقات الأرقام السريعة */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl border border-teal-100 bg-teal-50/60 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs text-teal-800 font-medium">
              <span>مستحقة اليوم</span>
              <Clock className="h-3.5 w-3.5 text-teal-600" />
            </div>
            <p className="text-xl font-bold text-teal-950 mt-1">{stats.dueCount}</p>
          </div>

          <div className="rounded-xl border border-sky-100 bg-sky-50/60 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs text-sky-800 font-medium">
              <span>جديدة</span>
              <Sparkles className="h-3.5 w-3.5 text-sky-600" />
            </div>
            <p className="text-xl font-bold text-sky-950 mt-1">{stats.newCount}</p>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs text-amber-800 font-medium">
              <span>قيد التعلم</span>
              <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <p className="text-xl font-bold text-amber-950 mt-1">{stats.learningCount}</p>
          </div>

          <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-xs text-emerald-800 font-medium">
              <span>متقنة</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <p className="text-xl font-bold text-emerald-950 mt-1">{stats.masteredCount}</p>
          </div>
        </div>
      </div>

      {/* نافذة / لوحة جلسة المراجعة التفاعلية */}
      {reviewOpen && activeReviewCard && (
        <div className="rounded-2xl border-2 border-teal-500/40 bg-white p-6 shadow-md space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
              <span className="rounded-full bg-teal-100 px-2.5 py-1">
                بطاقة {reviewIndex + 1} من {reviewQueue.length}
              </span>
              <span className="text-slate-500">
                معامل السهولة: {(activeReviewCard.ease_factor ?? 2.5).toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={closeReviewSession}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
              إنهاء الجلسة
            </button>
          </div>

          <div className="space-y-4 text-center py-2">
            <div className="space-y-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                وجه البطاقة
              </span>
              <p className="text-xl font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                {activeReviewCard.front}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    toggleSpeak(activeReviewCard.front, `review-front-${activeReviewCard.id}`)
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {speakingId === `review-front-${activeReviewCard.id}` ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current text-teal-600" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                      <span>نطق الوجه</span>
                    </>
                  )}
                </button>
                <CopyButton text={activeReviewCard.front} label="نسخ الوجه" />
              </div>
            </div>

            {!showBackInReview ? (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowBackInReview(true)}
                  className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  إظهار الإجابة والظهر
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-right">
                <span className="text-[11px] font-semibold text-teal-700">
                  الظهر / الشرح
                </span>
                <p className="text-base text-slate-800 leading-relaxed whitespace-pre-line">
                  {activeReviewCard.back}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      toggleSpeak(activeReviewCard.back, `review-back-${activeReviewCard.id}`)
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {speakingId === `review-back-${activeReviewCard.id}` ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current text-teal-600" />
                        <span>إيقاف</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                        <span>نطق الظهر</span>
                      </>
                    )}
                  </button>
                  <CopyButton text={activeReviewCard.back} label="نسخ الظهر" />
                </div>
              </div>
            )}
          </div>

          {/* أزرار تقييم التكرار المتباعد */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {(["new", "learning", "mastered"] as CardStatus[]).map((st) => {
              const preview = calculateNextReview(activeReviewCard, st);
              return (
                <button
                  key={st}
                  type="button"
                  disabled={busyId === activeReviewCard.id}
                  onClick={() => handleReviewRating(st)}
                  className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center transition hover:border-teal-400 hover:bg-teal-50/40 disabled:opacity-50"
                >
                  <span className="text-xs font-bold text-slate-900">
                    {STATUS_META[st].label}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-0.5">
                    {formatIntervalPreview(preview.interval_days)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* شريط البحث والفلترة */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في وجه البطاقة أو ظهرها أو الوسوم…"
              className="w-full rounded-xl border border-slate-300 pr-9 pl-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          {allTags.length > 0 && (
            <select
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value)}
              aria-label="تصفية حسب الوسم"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">جميع الوسوم</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `الكل (${stats.total})` },
              { key: "due", label: `مستحقة اليوم (${stats.dueCount})` },
              { key: "new", label: `جديدة (${stats.newCount})` },
              { key: "learning", label: `قيد التعلم (${stats.learningCount})` },
              { key: "mastered", label: `متقنة (${stats.masteredCount})` },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedbackError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {feedbackError}
        </div>
      )}

      {/* قائمة البطاقات */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          لا توجد بطاقات مطابقة للبحث أو الفلتر الحالي.
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredCards.map((card) => {
            const st = normalizeStatus(card.status);
            const meta = STATUS_META[st];
            const dueInfo = formatDueLabel(card);
            const isExpanded = Boolean(expandedIds[card.id]);
            const isEditing = editingId === card.id;
            const isBusy = busyId === card.id;
            const cardTags = Array.isArray(card.tags) ? card.tags : [];

            return (
              <li
                key={card.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm transition hover:border-slate-300 space-y-3"
              >
                {/* رأس البطاقة */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleExpand(card.id)}
                    className="flex-1 min-w-[200px] text-right space-y-1.5"
                  >
                    <p className="text-base font-bold text-slate-900 leading-relaxed whitespace-pre-line">
                      {card.front}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          dueInfo.isDue
                            ? "border-teal-200 bg-teal-50 text-teal-800"
                            : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" />
                        {dueInfo.text}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => startEdit(card)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>

                {/* المحتوى الموسّع أو وضع التعديل */}
                {(isExpanded || isEditing) && (
                  <div className="border-t border-slate-100 pt-3 space-y-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            وجه البطاقة
                          </label>
                          <textarea
                            value={editFront}
                            onChange={(e) => setEditFront(e.target.value)}
                            rows={2}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            ظهر البطاقة / الشرح
                          </label>
                          <textarea
                            value={editBack}
                            onChange={(e) => setEditBack(e.target.value)}
                            rows={3}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            الوسوم (مفصولة بفاصلة)
                          </label>
                          <input
                            type="text"
                            value={editTags}
                            onChange={(e) => setEditTags(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(card.id)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>حفظ التعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>إلغاء</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-500">
                            الشرح والإجابة
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                toggleSpeak(card.front, `front-${card.id}`)
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              {speakingId === `front-${card.id}` ? (
                                <>
                                  <Square className="h-3.5 w-3.5 fill-current text-teal-600" />
                                  <span>إيقاف</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                                  <span>نطق الوجه</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                toggleSpeak(card.back, `back-${card.id}`)
                              }
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              {speakingId === `back-${card.id}` ? (
                                <>
                                  <Square className="h-3.5 w-3.5 fill-current text-teal-600" />
                                  <span>إيقاف</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5 text-teal-600" />
                                  <span>نطق الظهر</span>
                                </>
                              )}
                            </button>

                            <CopyButton text={card.front} label="نسخ الوجه" />
                            <CopyButton text={card.back} label="نسخ الظهر" />
                          </div>
                        </div>

                        <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                          {card.back}
                        </p>

                        {cardTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {cardTags.map((tag, idx) => (
                              <span
                                key={`${tag}-${idx}`}
                                className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-800"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* أزرار تقييم حالة التكرار المتباعد */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                  <span className="text-xs font-medium text-slate-500">
                    تقييم المراجعة (SRS):
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["new", "learning", "mastered"] as CardStatus[]).map(
                      (targetSt) => {
                        const isCurrent = st === targetSt;
                        const nextPreview = calculateNextReview(card, targetSt);
                        return (
                          <button
                            key={targetSt}
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRateCard(card, targetSt)}
                            title={`الموعد التالي: ${formatIntervalPreview(nextPreview.interval_days)}`}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                              isCurrent
                                ? STATUS_META[targetSt].activeBtnClass
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {STATUS_META[targetSt].label}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}