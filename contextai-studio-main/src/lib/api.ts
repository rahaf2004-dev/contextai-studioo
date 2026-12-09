import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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

export async function analyzeViaApi(
  text: string,
  targetLanguage: string,
  mode: AnalysisMode = "auto",
): Promise<AnalysisRecord> {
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
    typeof body !== "object" || body === null ||
    !("id" in body) || !("analysis" in body) || typeof body.analysis !== "object" || body.analysis === null
  ) {
    throw new ApiError("صيغة رد التحليل غير متوقعة. حاول مجدداً.");
  }

  return body as unknown as AnalysisRecord;
}

export async function listFlashcards(): Promise<Flashcard[]> {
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
  return handleDb(
    supabase.from("flashcards").insert(input).select().single(),
    "تعذّر حفظ البطاقة.",
  );
}

export async function updateFlashcard(
  id: string,
  changes: Partial<Pick<Flashcard, "front" | "back" | "status" | "tags">>,
): Promise<Flashcard> {
  return handleDb(
    supabase.from("flashcards").update(changes).eq("id", id).select().single(),
    "تعذّر تحديث البطاقة.",
  );
}

export async function deleteFlashcard(id: string): Promise<void> {
  const { error } = await supabase.from("flashcards").delete().eq("id", id);
  if (error) {
    throw new ApiError("تعذّر حذف البطاقة.");
  }
}
