import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

const safeTrim = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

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
  user_id?: string | null;
  source_analysis_id?: string | null;
  analysis_id?: string | null;
  front: string;
  back: string;
  context_text?: string | null;
  tags: string[];
  status?: CardStatus;
  interval_days?: number | null;
  ease_factor?: number | null;
  next_review_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface DraftFlashcard {
  id: string;
  category: "مفردة" | "قاعدة" | "مثال" | "رئيسية";
  front: string;
  back: string;
  tags: string[];
}

export interface SrsScheduleResult {
  status: CardStatus;
  interval_days: number;
  ease_factor: number;
  next_review_at: string;
}

export interface FlashcardInput {
  source_analysis_id?: string | null;
  analysis_id?: string | null;
  front: string;
  back: string;
  context_text?: string | null;
  tags: string[];
  status?: CardStatus;
}

export class ApiError extends Error {}

const SRS_COLUMN_ERROR_PATTERN =
  /interval_days|ease_factor|next_review_at|column .* does not exist|schema cache/i;

const TRANSIENT_PATTERNS = [
  /high demand/i,
  /overloaded/i,
  /temporarily unavailable/i,
  /rate limit/i,
  /timeout/i,
  /503/,
  /429/,
  /502/,
  /504/,
];

function isTransientError(message: string, status?: number): boolean {
  if (status && [408, 429, 500, 502, 503, 504].includes(status)) {
    return true;
  }
  return TRANSIENT_PATTERNS.some((pattern) => pattern.test(message));
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

async function requireUser() {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new ApiError("يجب تسجيل الدخول أولاً.");
  }

  return user;
}

export function isCardDueForReview(
  card: Pick<Flashcard, "status" | "next_review_at">,
  nowMs: number = Date.now(),
): boolean {
  if (!card.status || card.status === "new") return true;
  if (!card.next_review_at) return true;
  const dueMs = Date.parse(card.next_review_at);
  if (Number.isNaN(dueMs)) return true;
  return dueMs <= nowMs;
}

export function calculateNextReview(
  card: Pick<Flashcard, "status" | "interval_days" | "ease_factor">,
  ratingStatus: CardStatus,
  nowMs: number = Date.now(),
): SrsScheduleResult {
  const currentInterval =
    typeof card.interval_days === "number" && card.interval_days >= 0
      ? card.interval_days
      : 0;
  const currentEase =
    typeof card.ease_factor === "number" && card.ease_factor >= 1.3
      ? card.ease_factor
      : 2.5;

  let nextInterval = 0;
  let nextEase = currentEase;

  if (ratingStatus === "new") {
    nextInterval = 0;
    nextEase = Math.max(1.3, Number((currentEase - 0.2).toFixed(2)));
  } else if (ratingStatus === "learning") {
    nextInterval = 1;
    nextEase = Math.max(1.3, Number((currentEase - 0.05).toFixed(2)));
  } else {
    if (currentInterval === 0) {
      nextInterval = 1;
    } else if (currentInterval === 1) {
      nextInterval = 3;
    } else {
      nextInterval = Math.max(4, Math.round(currentInterval * currentEase));
    }
    nextEase = Math.min(3.0, Number((currentEase + 0.1).toFixed(2)));
  }

  const nextReviewAt = new Date(
    nowMs + nextInterval * 24 * 60 * 60 * 1000,
  ).toISOString();

  return {
    status: ratingStatus,
    interval_days: nextInterval,
    ease_factor: nextEase,
    next_review_at: nextReviewAt,
  };
}

export async function analyzeViaApi(
  text: string,
  targetLanguage: string,
  mode: AnalysisMode = "auto",
  maxRetries = 3,
): Promise<AnalysisRecord> {
  let attempt = 0;

  while (true) {
    attempt += 1;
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
      if (attempt <= maxRetries) {
        await wait(700 * attempt);
        continue;
      }
      throw new ApiError(
        "تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وحاول مجدداً.",
      );
    }

    let body: unknown;
    try {
      body = await response.json();
    } catch {
      if (attempt <= maxRetries && response.status >= 500) {
        await wait(700 * attempt);
        continue;
      }
      throw new ApiError(`أعاد الخادم رداً غير مفهوم (رمز ${response.status}).`);
    }

    if (!response.ok) {
      const rawMessage =
        typeof body === "object" &&
        body !== null &&
        "error" in body &&
        typeof body.error === "string"
          ? body.error
          : `فشل الطلب (رمز ${response.status}).`;

      if (attempt <= maxRetries && isTransientError(rawMessage, response.status)) {
        await wait(900 * attempt);
        continue;
      }

      if (/high demand/i.test(rawMessage)) {
        throw new ApiError(
          "النموذج يواجه ضغطاً مؤقتاً حالياً رغم إعادة المحاولة. جرّب مرة أخرى بعد قليل أو بدّل إلى الوضع التجريبي مؤقتاً.",
        );
      }

      throw new ApiError(rawMessage);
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
}

export function buildDynamicDraftCards(record: AnalysisRecord): DraftFlashcard[] {
  const analysis = record?.analysis ?? ({} as Partial<StructuredAnalysis>);
  const targetLang = safeTrim(record?.target_language);
  const rawSuggestedTags = Array.isArray(analysis.suggestedTags)
    ? analysis.suggestedTags
    : [];

  const baseTags = Array.from(
    new Set(
      [...rawSuggestedTags, targetLang].map((t) => safeTrim(t)).filter(Boolean),
    ),
  );
  const drafts: DraftFlashcard[] = [];

  const suggestedFront = safeTrim(analysis.suggestedFront);
  const suggestedBack = safeTrim(analysis.suggestedBack);

  if (suggestedFront && suggestedBack) {
    drafts.push({
      id: "main-suggested",
      category: "رئيسية",
      front: suggestedFront,
      back: suggestedBack,
      tags: baseTags,
    });
  }

  const keyWords = Array.isArray(analysis.keyWords) ? analysis.keyWords : [];
  keyWords.slice(0, 4).forEach((item, index) => {
    const wordText = safeTrim(item?.text);
    if (!wordText) return;

    const wordTranslation = safeTrim(item?.translation);
    const wordNote = safeTrim(item?.note);

    const backParts = [
      wordTranslation ? `المعنى: ${wordTranslation}` : "",
      wordNote ? `ملاحظة: ${wordNote}` : "",
    ].filter(Boolean);

    if (backParts.length > 0) {
      drafts.push({
        id: `keyword-${index}`,
        category: "مفردة",
        front: wordText,
        back: backParts.join("\n"),
        tags: Array.from(new Set([...baseTags, "مفردات"])),
      });
    }
  });

  const grammar = safeTrim(analysis.grammar);
  if (grammar) {
    drafts.push({
      id: "grammar-rule",
      category: "قاعدة",
      front: targetLang
        ? `البنية اللغوية في النص (${targetLang})`
        : "البنية اللغوية في النص",
      back: grammar,
      tags: Array.from(new Set([...baseTags, "قواعد"])),
    });
  }

  const examples = Array.isArray(analysis.examples) ? analysis.examples : [];
  examples.slice(0, 2).forEach((ex, index) => {
    const original = safeTrim(ex?.original);
    const explanation = safeTrim(ex?.explanation);
    if (!original || !explanation) return;

    drafts.push({
      id: `example-${index}`,
      category: "مثال",
      front: original,
      back: explanation,
      tags: Array.from(new Set([...baseTags, "أمثلة"])),
    });
  });

  return drafts;
}

export async function listFlashcards(): Promise<Flashcard[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  return handleDb(
    supabase
      .from("flashcards")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
    "تعذّر تحميل البطاقات.",
  );
}

export async function createFlashcard(input: FlashcardInput): Promise<Flashcard> {
  const user = await requireUser();

  const nowIso = new Date().toISOString();
  const basePayload = {
    user_id: user.id,
    front: safeTrim(input.front),
    back: safeTrim(input.back),
    tags: Array.isArray(input.tags)
      ? input.tags.map((t) => safeTrim(t)).filter(Boolean)
      : [],
    source_analysis_id: input.source_analysis_id ?? input.analysis_id ?? null,
    status: input.status ?? "new",
  };

  const fullPayload = {
    ...basePayload,
    interval_days: 0,
    ease_factor: 2.5,
    next_review_at: nowIso,
  };

  const first = await supabase
    .from("flashcards")
    .insert(fullPayload)
    .select()
    .single();

  if (!first.error && first.data) {
    return first.data as Flashcard;
  }

  if (first.error && SRS_COLUMN_ERROR_PATTERN.test(first.error.message || "")) {
    const retry = await supabase
      .from("flashcards")
      .insert(basePayload)
      .select()
      .single();

    if (retry.error || !retry.data) {
      throw new ApiError(retry.error?.message || "تعذّر حفظ البطاقة.");
    }
    return retry.data as Flashcard;
  }

  throw new ApiError(first.error?.message || "تعذّر حفظ البطاقة.");
}

export async function updateFlashcard(
  id: string,
  changes: Partial<
    Pick<
      Flashcard,
      | "front"
      | "back"
      | "status"
      | "tags"
      | "interval_days"
      | "ease_factor"
      | "next_review_at"
    >
  >,
): Promise<Flashcard> {
  const user = await requireUser();

  const first = await supabase
    .from("flashcards")
    .update(changes)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (!first.error && first.data) {
    return first.data as Flashcard;
  }

  if (first.error && SRS_COLUMN_ERROR_PATTERN.test(first.error.message || "")) {
    const fallbackChanges: Partial<
      Pick<Flashcard, "front" | "back" | "status" | "tags">
    > = {
      ...(changes.front !== undefined ? { front: changes.front } : {}),
      ...(changes.back !== undefined ? { back: changes.back } : {}),
      ...(changes.status !== undefined ? { status: changes.status } : {}),
      ...(changes.tags !== undefined ? { tags: changes.tags } : {}),
    };

    const retry = await supabase
      .from("flashcards")
      .update(fallbackChanges)
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (retry.error || !retry.data) {
      throw new ApiError(retry.error?.message || "تعذّر تحديث البطاقة.");
    }
    return retry.data as Flashcard;
  }

  throw new ApiError(first.error?.message || "تعذّر تحديث البطاقة.");
}

export async function deleteFlashcard(id: string): Promise<void> {
  const user = await requireUser();

  const { error } = await supabase
    .from("flashcards")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    throw new ApiError("تعذّر حذف البطاقة.");
  }
}