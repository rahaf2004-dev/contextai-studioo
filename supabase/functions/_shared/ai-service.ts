// AI Service — the single place where the AI provider is called.
// Everything about prompts, model choice, and response parsing lives here.
// The edge function route only orchestrates: validate input -> call this -> persist.

export interface AnalysisWord {
  text: string;
  translation: string;
  note: string;
}

export interface AnalysisExample {
  original: string;
  explanation: string;
}

export interface StructuredAnalysis {
  summary: string;
  keyWords: AnalysisWord[];
  grammar: string;
  culturalNotes: string;
  examples: AnalysisExample[];
  suggestedFront: string;
  suggestedBack: string;
  suggestedTags: string[];
}

export interface AnalyzeInput {
  text: string;
  targetLanguage: string;
}

export type AnalysisMode = "auto" | "demo";

export interface AnalyzeResult {
  analysis: StructuredAnalysis;
  mode: "demo" | "real";
  notice?: string;
}

export class AiServiceError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "AiServiceError";
    this.status = status;
  }
}

const MAX_TEXT_LENGTH = 4000;

function buildPrompt({ text, targetLanguage }: AnalyzeInput): string {
  return `You are a language-learning tutor. Analyze the following text IN ITS CONTEXT for a language learner.

Text to analyze:
"""
${text}
"""

Write the analysis in this language: ${targetLanguage}. Quote the original text as-is when referring to it.

Respond with ONLY a valid JSON object (no markdown fences, no commentary) with exactly this shape:
{
  "summary": "1-3 sentences explaining what the text means in context",
  "keyWords": [ { "text": "word or phrase from the original text", "translation": "meaning in the target language", "note": "why it matters in this context (nuance, register, idiom)" } ],
  "grammar": "key grammar patterns or structures present in the text, briefly explained",
  "culturalNotes": "any cultural or idiomatic context a learner should know, or empty string if none",
  "examples": [ { "original": "a similar example sentence you construct", "explanation": "how the same pattern is used in it" } ],
  "suggestedFront": "a good flashcard front: the key term or a question",
  "suggestedBack": "a good flashcard back: the concise explanation",
  "suggestedTags": ["short", "topic", "tags"]
}

Include 2-4 items in keyWords and 1-2 in examples.`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

export function parseAnalysis(raw: unknown): StructuredAnalysis {
  if (!isRecord(raw)) {
    throw new AiServiceError("لم يكن رد الذكاء الاصطناعي بصيغة JSON صالحة.");
  }

  const rawKeyWords = Array.isArray(raw.keyWords) ? raw.keyWords : [];
  const keyWords = rawKeyWords
    .filter(isRecord)
    .map((item) => ({
      text: asString(item.text),
      translation: asString(item.translation),
      note: asString(item.note),
    }))
    .filter((item) => item.text.length > 0);

  const rawExamples = Array.isArray(raw.examples) ? raw.examples : [];
  const examples = rawExamples
    .filter(isRecord)
    .map((item) => ({
      original: asString(item.original),
      explanation: asString(item.explanation),
    }))
    .filter((item) => item.original.length > 0);

  return {
    summary: asString(raw.summary),
    keyWords,
    grammar: asString(raw.grammar),
    culturalNotes: asString(raw.culturalNotes),
    examples,
    suggestedFront: asString(raw.suggestedFront),
    suggestedBack: asString(raw.suggestedBack),
    suggestedTags: asStringArray(raw.suggestedTags).slice(0, 6),
  };
}

function pickKeyWords(text: string, targetLanguage: string): AnalysisWord[] {
  const words = text
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{M}'’-]/gu, ""))
    .filter((w) => w.length > 3);
  const unique = [...new Set(words)].slice(0, 4);
  const source = unique.length > 0 ? unique : [text.trim().slice(0, 24)];
  return source.map((word) => ({
    text: word,
    translation: `（ترجمتها في ${targetLanguage}）`,
    note: "وضع تجريبي: هذا وصف عام — اربط مفتاح الذكاء الاصطناعي للحصول على شرح دقيق مرتبط بالسياق.",
  }));
}

export function buildMockAnalysis(input: AnalyzeInput): StructuredAnalysis {
  const firstSentence = input.text.split(/(?<=[.!؟?])\s+/)[0] ?? input.text;
  const excerpt = input.text.length > 120 ? `${input.text.slice(0, 120)}…` : input.text;
  return {
    summary: `وضع المعاينة التجريبي: النص يبدأ بـ «${firstSentence}» ويتناول فكرة يمكن للمتعلم تفكيكها عبر المفردات والبنية أدناه. هذا التحليل مولّد من قالب محلي دون اتصال بمزود ذكاء اصطناعي.`,
    keyWords: pickKeyWords(input.text, input.targetLanguage),
    grammar: "وضع تجريبي: لا يوجد تحليل نحوي حقيقي. عند تفعيل الربط الحقيقي سيُحلل الزمن، تركيب الجملة، وأدوات الربط الموجودة في النص.",
    culturalNotes: "وضع تجريبي: لا توجد ملاحظات ثقافية حقيقية في هذا الوضع.",
    examples: [
      {
        original: input.targetLanguage === "العربية"
          ? "هذه جملة مثال مولّدة محلياً في الوضع التجريبي."
          : "This is a locally generated example sentence in demo mode.",
        explanation: "تُستبدل الأمثلة الحقيقية بعد تفعيل مفتاح الذكاء الاصطناعي.",
      },
    ],
    suggestedFront: excerpt || "بطاقة تجريبية",
    suggestedBack: "ظهر تجريبي للبطاقة — عدّله كما تشاء، ويمكنك حفظه الآن وستُحفظ في قاعدة البيانات كالمعتاد.",
    suggestedTags: ["تجريبي"],
  };
}

function extractJson(content: string): unknown {
  const trimmed = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        // fall through
      }
    }
    throw new AiServiceError("تعذّر تحليل رد الذكاء الاصطناعي. حاول مرة أخرى.");
  }
}

export function validateAnalyzeInput(body: unknown): AnalyzeInput & { mode: AnalysisMode } {
  if (!isRecord(body)) {
    throw new AiServiceError("الطلب غير صالح.", 400);
  }
  const text = asString(body.text).trim();
  const targetLanguage = asString(body.targetLanguage).trim();
  const mode = body.mode === "demo" ? "demo" : "auto";

  if (text.length === 0) {
    throw new AiServiceError("الرجاء إدخال نص للتحليل.", 400);
  }
  if (text.length > MAX_TEXT_LENGTH) {
    throw new AiServiceError(`النص طويل جداً. الحد الأقصى ${MAX_TEXT_LENGTH} حرف.`, 400);
  }
  if (targetLanguage.length === 0) {
    throw new AiServiceError("الرجاء اختيار لغة الشرح.", 400);
  }
  return { text, targetLanguage, mode };
}

async function callProvider(input: AnalyzeInput, apiKey: string): Promise<StructuredAnalysis> {
  const endpoint =
  `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, 
      {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: buildPrompt(input) }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
        },
      }),
    });
  } catch {
    throw new AiServiceError("تعذّر الاتصال بخدمة الذكاء الاصطناعي. تحقق من الشبكة وحاول مجدداً.", 502);
  }

 if (!response.ok) {
  const errorBody = await response.text().catch(() => "");
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    throw new AiServiceError(
      `مفتاح الذكاء الاصطناعي غير صالح أو غير مفعّل (${response.status}): ${errorBody.slice(0, 180)}`,
      502,
    );
  }
  if (response.status === 429) {
    throw new AiServiceError(
      `تم تجاوز حد الطلبات أو الحصة المجانية (429): ${errorBody.slice(0, 180)}`,
      429,
    );
  }
  throw new AiServiceError(
    `خطأ من خدمة الذكاء الاصطناعي (${response.status}): ${errorBody.slice(0, 180)}`,
    502,
  );
}

  const data = await response.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  const content = Array.isArray(parts)
    ? parts
        .map((part: unknown) => (isRecord(part) ? asString(part.text) : ""))
        .join("\n")
    : "";

  if (content.trim().length === 0) {
    throw new AiServiceError("أعادت خدمة الذكاء الاصطناعي رداً فارغاً.", 502);
  }

  return parseAnalysis(extractJson(content));
}

const DEMO_FALLBACK_NOTICE =
  "يتم الآن عرض تحليل تجريبي من قالب محلي؛ النتيجة الحقيقية تحتاج مفتاح ذكاء اصطناعي صالحاً.";

export async function analyzeText(
  input: AnalyzeInput & { mode: AnalysisMode },
): Promise<AnalyzeResult> {
  if (input.mode === "demo") {
    return { analysis: buildMockAnalysis(input), mode: "demo" };
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return {
      analysis: buildMockAnalysis(input),
      mode: "demo",
      notice: "لم يتم ضبط مفتاح خدمة الذكاء الاصطناعي (GEMINI_API_KEY) في Supabase بعد. " + DEMO_FALLBACK_NOTICE,
    };
  }

  try {
    return { analysis: await callProvider(input, apiKey), mode: "real" };
  } catch (err) {
    if (err instanceof AiServiceError) {
      return {
        analysis: buildMockAnalysis(input),
        mode: "demo",
        notice: `فشل الربط الحقيقي: ${err.message} ` + DEMO_FALLBACK_NOTICE,
      };
    }
    return { analysis: buildMockAnalysis(input), mode: "demo", notice: DEMO_FALLBACK_NOTICE };
  }
}