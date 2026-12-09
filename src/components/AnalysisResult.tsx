import { useState } from "react";
import { Save, BookOpen, GraduationCap, Globe, Quote, Lightbulb, Check, FlaskConical, Zap, Info } from "lucide-react";
import type { AnalysisRecord, Flashcard } from "@/lib/api";

interface AnalysisResultProps {
  record: AnalysisRecord;
  onSaved: (card: Flashcard) => void;
}

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-3">
        <span className="text-teal-600">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export default function AnalysisResult({ record, onSaved }: AnalysisResultProps) {
  const analysis = record.analysis;
  const [front, setFront] = useState(analysis.suggestedFront);
  const [back, setBack] = useState(analysis.suggestedBack);
  const [tags, setTags] = useState(analysis.suggestedTags.join("، "));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    if (front.trim().length === 0 || back.trim().length === 0) {
      setError("وجه البطاقة وظهرها مطلوبان قبل الحفظ.");
      return;
    }
    setSaving(true);
    try {
      const { createFlashcard } = await import("@/lib/api");
      const tagList = tags
        .split(/[,،]/)
        .map((t) => t.trim())
        .filter(Boolean);
      const card = await createFlashcard({
        analysis_id: record.id,
        front: front.trim(),
        back: back.trim(),
        context_text: record.input_text,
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

  return (
    <div className="space-y-5" dir="auto">
      {record.mode === "demo" && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <FlaskConical className="h-4 w-4 mt-0.5 shrink-0" />
          <span>
            <strong className="font-semibold">وضع المعاينة التجريبي</strong>
            {record.notice ? ` — ${record.notice}` : " — هذا تحليل من قالب محلي، ويمكنك تعديله وحفظ بطاقته كالمعتاد."}
          </span>
        </div>
      )}
      {record.mode === "real" && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <Zap className="h-4 w-4 shrink-0" />
          <span>تحليل حقيقي مولّد بالذكاء الاصطناعي.</span>
        </div>
      )}
      <Section icon={<BookOpen className="h-4 w-4" />} title="النص الأصلي">
        <p className="text-slate-700 leading-relaxed bg-slate-50 rounded-lg px-4 py-3">{record.input_text}</p>
      </Section>

      <Section icon={<Lightbulb className="h-4 w-4" />} title="المعنى في السياق">
        <p className="text-slate-700 leading-relaxed">{analysis.summary || "لا يوجد ملخص."}</p>
      </Section>

      {analysis.keyWords.length > 0 && (
        <Section icon={<Globe className="h-4 w-4" />} title="مفردات ومقاطع مفتاحية">
          <ul className="space-y-3">
            {analysis.keyWords.map((word, i) => (
              <li key={i} className="rounded-lg bg-slate-50 px-4 py-3">
                <p className="font-semibold text-slate-900">
                  {word.text}
                  {word.translation && <span className="text-teal-700"> — {word.translation}</span>}
                </p>
                {word.note && <p className="mt-1 text-sm text-slate-600 leading-relaxed">{word.note}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {analysis.grammar && (
        <Section icon={<GraduationCap className="h-4 w-4" />} title="البنية اللغوية">
          <p className="text-slate-700 leading-relaxed">{analysis.grammar}</p>
        </Section>
      )}

      {analysis.culturalNotes && (
        <Section icon={<Quote className="h-4 w-4" />} title="ملاحظات ثقافية">
          <p className="text-slate-700 leading-relaxed">{analysis.culturalNotes}</p>
        </Section>
      )}

      {analysis.examples.length > 0 && (
        <Section icon={<BookOpen className="h-4 w-4" />} title="أمثلة مشابهة">
          <ul className="space-y-3">
            {analysis.examples.map((ex, i) => (
              <li key={i} className="rounded-lg bg-slate-50 px-4 py-3">
                <p className="font-medium text-slate-900">{ex.original}</p>
                {ex.explanation && <p className="mt-1 text-sm text-slate-600 leading-relaxed">{ex.explanation}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section icon={<Save className="h-4 w-4" />} title="بطاقة المراجعة (قابلة للتعديل)">
        <div className="space-y-4">
          <div>
            <label htmlFor="card-front" className="block text-xs font-medium text-slate-600 mb-1.5">وجه البطاقة</label>
            <textarea
              id="card-front"
              value={front}
              onChange={(e) => { setFront(e.target.value); setSaved(false); }}
              rows={2}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y"
              dir="auto"
            />
          </div>
          <div>
            <label htmlFor="card-back" className="block text-xs font-medium text-slate-600 mb-1.5">ظهر البطاقة</label>
            <textarea
              id="card-back"
              value={back}
              onChange={(e) => { setBack(e.target.value); setSaved(false); }}
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition resize-y"
              dir="auto"
            />
          </div>
          <div>
            <label htmlFor="card-tags" className="block text-xs font-medium text-slate-600 mb-1.5">الوسوم (افصل بفاصلة)</label>
            <input
              id="card-tags"
              value={tags}
              onChange={(e) => { setTags(e.target.value); setSaved(false); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition"
              dir="auto"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}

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
  );
}
