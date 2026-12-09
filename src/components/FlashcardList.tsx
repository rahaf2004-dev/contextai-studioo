import { useEffect, useState } from "react";
import {
  Layers, Loader2, AlertCircle, Plus, ChevronDown, ChevronUp,
  Trash2, Check, RotateCcw,
} from "lucide-react";
import type { CardStatus, Flashcard } from "@/lib/api";

const STATUS_META: Record<CardStatus, { label: string; classes: string }> = {
  new: { label: "جديدة", classes: "bg-sky-100 text-sky-800 border-sky-200" },
  learning: { label: "قيد التعلم", classes: "bg-amber-100 text-amber-800 border-amber-200" },
  mastered: { label: "متقنة", classes: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

const STATUS_ORDER: CardStatus[] = ["new", "learning", "mastered"];

interface FlashcardListProps {
  cards: Flashcard[];
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onUpdate: (id: string, changes: Partial<Flashcard>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNewCard: () => void;
}

function FlashcardRow({
  card,
  onUpdate,
  onDelete,
}: Pick<FlashcardListProps, "onUpdate" | "onDelete"> & { card: Flashcard }) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFront(card.front);
    setBack(card.back);
  }, [card.front, card.back]);

  async function handleStatusChange(status: CardStatus) {
    setBusy(true);
    try {
      await onUpdate(card.id, { status });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (front.trim().length === 0 || back.trim().length === 0) return;
    setBusy(true);
    try {
      await onUpdate(card.id, { front: front.trim(), back: back.trim() });
      setEditing(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await onDelete(card.id);
    } finally {
      setBusy(false);
    }
  }

  const meta = STATUS_META[card.status];

  return (
    <li className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-right hover:bg-slate-50 transition"
      >
        <span className="flex-1 min-w-0">
          <span className="block truncate font-medium text-slate-900" dir="auto">{card.front}</span>
          <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.classes}`}>
            {meta.label}
          </span>
        </span>
        {expanded ? <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" /> : <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />}
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-4 py-4 space-y-4">
          {editing ? (
            <div className="space-y-3">
              <textarea
                value={front}
                onChange={(e) => setFront(e.target.value)}
                rows={2}
                aria-label="وجه البطاقة"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                dir="auto"
              />
              <textarea
                value={back}
                onChange={(e) => setBack(e.target.value)}
                rows={3}
                aria-label="ظهر البطاقة"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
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
                  احفظ التعديل
                </button>
                <button
                  type="button"
                  onClick={() => { setEditing(false); setFront(card.front); setBack(card.back); }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  إلغاء
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2" dir="auto">
              <p className="text-slate-900 leading-relaxed">{card.back}</p>
              {card.context_text && (
                <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500 italic leading-relaxed">
                  {card.context_text}
                </p>
              )}
              {card.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {card.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs font-medium text-slate-500">حالة المراجعة:</span>
            {STATUS_ORDER.map((status) => (
              <button
                key={status}
                type="button"
                disabled={busy || card.status === status}
                onClick={() => handleStatusChange(status)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition disabled:opacity-100 ${
                  card.status === status
                    ? STATUS_META[status].classes
                    : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {STATUS_META[status].label}
              </button>
            ))}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {editing ? "إغلاق التعديل" : "تعديل"}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              حذف
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function FlashcardList({
  cards, loading, error, onReload, onUpdate, onDelete, onNewCard,
}: FlashcardListProps) {
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" />
        جارٍ تحميل البطاقات…
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <div className="flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onReload}
          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700"
        >
          أعد المحاولة
        </button>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
        <Layers className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 font-medium text-slate-700">لا توجد بطاقات محفوظة بعد</p>
        <p className="mt-1 text-sm text-slate-500">حلّل نصاً ثم احفظ بطاقة مراجعة لتظهر هنا.</p>
        <button
          type="button"
          onClick={onNewCard}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" />
          ابدأ بتحليل نص
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {actionError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      <ul className="space-y-3">
        {cards.map((card) => (
          <FlashcardRow
            key={card.id}
            card={card}
            onUpdate={async (id, changes) => {
              setActionError(null);
              try {
                await onUpdate(id, changes);
              } catch (err) {
                setActionError(err instanceof Error ? err.message : "تعذّر تحديث البطاقة.");
              }
            }}
            onDelete={async (id) => {
              setActionError(null);
              try {
                await onDelete(id);
              } catch (err) {
                setActionError(err instanceof Error ? err.message : "تعذّر حذف البطاقة.");
              }
            }}
          />
        ))}
      </ul>
    </div>
  );
}
