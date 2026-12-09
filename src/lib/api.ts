import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || "";
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || "";
const geminiApiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() || "";

const isValidHttpUrl = /^https?:\/\//i.test(supabaseUrl);
export const hasSupabaseConfig = Boolean(isValidHttpUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export type CardStatus = "new" | "learning" | "mastered";

export interface StructuredAnalysis {
  summary: string;
  keyWords: { text: string; translation: string; note: string }[];
  grammar: string;
  culturalNotes: string;
  examples: { original: string; explanation: string }[];
  suggestedFront: string;
  suggestedBack: string;
  suggestedTags: string[];
}

export type AnalysisMode = "auto" | "demo";

export interface AnalysisRecord {
  id: string;
  created_at: string;
  input_text: string;
  target_language: string;
  analysis: StructuredAnalysis;
  mode?: "demo" | "real";
  notice?: string;
}

export interface Flashcard {
  id: string;
  analysis_id: string | null;
  front: string;
  back: string;
  context_text: string | null;
  tags: string[];
  status: CardStatus;
  created_at: string;
  updated_at: string;
}

export class ApiError extends Error {}

const LOCAL_CARDS_KEY = "contextai_studio_local_flashcards_v1";

function readLocalCards(): Flashcard[] {
  try {
    const raw = localStorage.getItem(LOCAL_CARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCards(cards: Flashcard[]): void {
  try {
    localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(cards));
  } catch {
    // تجاهل أخطاء التخزين المحلي
  }
}

async function handleDb<T>(
  promise: PromiseLike<{ data: T | null; error: { message: string } | null }>,
  fallbackMessage: string,
): Promise<T> {
  const { data, error } = await promise;
  if (error) {
    throw new ApiError(error.message || fallbackMessage);
  }
  if (data === null) {
    throw new ApiError(fallbackMessage);
  }
  return data;
}

function buildDemoAnalysis(text: string, targetLanguage: string, notice?: string): AnalysisRecord {
  const trimmed = text.trim();
  const words = trimmed
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}-]+|[^\p{L}\p{N}-]+$/gu, ""))
    .filter(Boolean);
  const uniqueSample = Array.from(new Set(words)).slice(0, 4);

  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    input_text: text,
    target_language: targetLanguage,
    mode: "demo",
    notice:
      notice ??
      "يعمل الآن بالوضع التجريبي المحلي؛ أضف مفتاح VITE_GEMINI_API_KEY في .env للحصول على تحليل حقيقي.",
    analysis: {
      summary: `ملخص سياقي (${targetLanguage}): ${trimmed}`, keyWords: uniqueSample.map((word) => ({ text: word, translation: `معنى (${word})`,
        note: "ملاحظة سياقية تجريبية",
      })),
      grammar: "تحليل نحوي تجريبي.",
      culturalNotes: "ملاحظات ثقافية تجريبية.",
      examples: [{ original: trimmed, explanation: "مثال من النص المدخل." }],
      suggestedFront: uniqueSample[0] || trimmed,
      suggestedBack: `شرح في السياق: ${trimmed}`,
      suggestedTags: [targetLanguage, "context-ai"],
    },
  };
}

async function analyzeWithGemini(text: string, targetLanguage: string): Promise<AnalysisRecord> {
  const prompt = `حلّل النص التالي واشرحه بلغة (${targetLanguage}). أعد JSON صالح فقط بدون markdown.
المفاتيح المطلوبة:
{"summary":"...","keyWords":[{"text":"...","translation":"...","note":"..."}],"grammar":"...","culturalNotes":"...","examples":[{"original":"...","explanation":"..."}],"suggestedFront":"...","suggestedBack":"...","suggestedTags":["..."]}

النص:
${text}`;

  const model = "gemini-3.5-flash-lite";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("استغرق التحليل وقتاً أطول من المعتاد. جرّبي الضغط على (حلّل النص) مرة أخرى.");
    }
    throw new ApiError("تعذّر الاتصال بخدمة Gemini. تحقق من اتصالك بالإنترنت.");
  } finally {
    clearTimeout(timeoutId);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(`رد غير صالح من Gemini (رمز ${response.status}).`);
  }

  if (!response.ok) {
    const apiErrMsg =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error?: { message?: unknown } }).error?.message === "string"
        ? (data as { error: { message: string } }).error.message
        : `خطأ من Gemini (رمز ${response.status}).`;
    throw new ApiError(apiErrMsg);
  }

  const rawText =
    typeof data === "object" &&
    data !== null &&
    "candidates" in data &&
    Array.isArray((data as { candidates?: unknown[] }).candidates)
      ? (
          data as {
            candidates: Array<{
              content?: { parts?: Array<{ text?: string }> };
            }>;
          }
        ).candidates[0]?.content?.parts?.[0]?.text
      : undefined;

  if (!rawText) {
    throw new ApiError("لم يُرجع Gemini نص التحليل المتوقع.");
  }

  const cleanedJson = rawText
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Partial<StructuredAnalysis>;
  try {
    parsed = JSON.parse(cleanedJson) as Partial<StructuredAnalysis>;
  } catch {
    throw new ApiError("تعذّر قراءة صيغة التحليل العائدة من Gemini. حاول مرة أخرى.");
  }

  const analysis: StructuredAnalysis = {
    summary: typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary : text,
    keyWords: Array.isArray(parsed.keyWords)
      ? parsed.keyWords
          .filter((item) => item && typeof item.text === "string")
          .map((item) => ({
            text: String(item.text),
            translation: String(item.translation ?? ""),
            note: String(item.note ?? ""),
          }))
      : [],
    grammar: typeof parsed.grammar === "string" ? parsed.grammar : "",
    culturalNotes: typeof parsed.culturalNotes === "string" ? parsed.culturalNotes : "",
    examples: Array.isArray(parsed.examples)
      ? parsed.examples
          .filter((ex) => ex && typeof ex.original === "string")
          .map((ex) => ({
            original: String(ex.original),
            explanation: String(ex.explanation ?? ""),
          }))
      : [],
    suggestedFront:
      typeof parsed.suggestedFront === "string" && parsed.suggestedFront.trim()
        ? parsed.suggestedFront
        : text.slice(0, 60),
    suggestedBack:
      typeof parsed.suggestedBack === "string" && parsed.suggestedBack.trim()
        ? parsed.suggestedBack
        : typeof parsed.summary === "string"
          ? parsed.summary
          : text,
    suggestedTags: Array.isArray(parsed.suggestedTags)
      ? parsed.suggestedTags.map((t) => String(t)).filter(Boolean)
      : [targetLanguage],
  };

  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    input_text: text,
    target_language: targetLanguage,
    analysis,
    mode: "real",
  };
}

export async function analyzeViaApi(
  text: string,
  targetLanguage: string,
  mode: AnalysisMode = "auto",
): Promise<AnalysisRecord> {
  if (mode === "demo") {
    return buildDemoAnalysis(text, targetLanguage);
  }

  if (geminiApiKey) {
    return analyzeWithGemini(text, targetLanguage);
  }

  if (hasSupabaseConfig && supabaseUrl && supabaseAnonKey) {
    let response: Response;
    try {
      response = await fetch(`${supabaseUrl}/functions/v1/analyze`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${supabaseAnonKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text, targetLanguage, mode }),
      });
    } catch {
      throw new ApiError("تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وحاول مجدداً.");
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new ApiError(`أعاد الخادم رداً غير مفهوم (رمز ${response.status}).`);
    }

    if (!response.ok) {
      const message =
        typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
          ? body.error
          : `فشل الطلب (رمز ${response.status}).`;
      throw new ApiError(message);
    }

    if (
      typeof body !== "object" ||
      body === null ||
      !("id" in body) ||
      !("analysis" in body) ||
      typeof body.analysis !== "object" ||
      body.analysis === null
    ) {
      throw new ApiError("صيغة رد التحليل غير متوقعة. حاول مجدداً.");
    }

    return body as unknown as AnalysisRecord;
  }

  return buildDemoAnalysis(text, targetLanguage);
}

export async function listFlashcards(): Promise<Flashcard[]> {
  if (!supabase) {
    return readLocalCards();
  }

  return handleDb(
    supabase
      .from("flashcards")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
    "تعذّر تحميل البطاقات.",
  );
}

export interface FlashcardInput {
  analysis_id: string | null;
  front: string;
  back: string;
  context_text: string | null;
  tags: string[];
}

export async function createFlashcard(input: FlashcardInput): Promise<Flashcard> {
  if (!supabase) {
    const now = new Date().toISOString();
    const newCard: Flashcard = {
      id: crypto.randomUUID(),
      analysis_id: input.analysis_id,
      front: input.front,
      back: input.back,
      context_text: input.context_text,
      tags: input.tags,
      status: "new",
      created_at: now,
      updated_at: now,
    };
    const cards = [newCard, ...readLocalCards()];
    writeLocalCards(cards);
    return newCard;
  }

  return handleDb(
    supabase.from("flashcards").insert(input).select().single(),
    "تعذّر حفظ البطاقة.",
  );
}

export async function updateFlashcard(
  id: string,
  changes: Partial<Pick<Flashcard, "front" | "back" | "status" | "tags">>,
): Promise<Flashcard> {
  if (!supabase) {
    const cards = readLocalCards();
    const idx = cards.findIndex((c) => c.id === id);
    if (idx === -1) {
      throw new ApiError("البطاقة غير موجودة.");
    }
    const updated: Flashcard = {
      ...cards[idx],
      ...changes,
      updated_at: new Date().toISOString(),
    };
    cards[idx] = updated;
    writeLocalCards(cards);
    return updated;
  }

  return handleDb(
    supabase.from("flashcards").update(changes).eq("id", id).select().single(),
    "تعذّر تحديث البطاقة.",
  );
}

export async function deleteFlashcard(id: string): Promise<void> {
  if (!supabase) {
    const remaining = readLocalCards().filter((c) => c.id !== id);
    writeLocalCards(remaining);
    return;
  }

  const { error } = await supabase.from("flashcards").delete().eq("id", id);
  if (error) {
    throw new ApiError("تعذّر حذف البطاقة.");
  }
}