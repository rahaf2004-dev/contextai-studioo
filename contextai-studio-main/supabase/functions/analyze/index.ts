import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import {
  analyzeText,
  AiServiceError,
  validateAnalyzeInput,
} from "../_shared/ai-service.ts";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function errorResponse(message: string, status: number): Response {
  return json({ error: message }, status);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return errorResponse("الطريقة غير مدعومة.", 405);
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return errorResponse("صيغة الطلب غير صالحة.", 400);
    }

    const input = validateAnalyzeInput(body);
    const { analysis, mode, notice } = await analyzeText(input);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase
      .from("analysis_results")
      .insert({
        input_text: input.text,
        target_language: input.targetLanguage,
        analysis,
      })
      .select("id, created_at")
      .single();

    if (error || !data) {
      console.error("Failed to persist analysis:", error);
      return errorResponse("تم التحليل لكن تعذّر حفظ النتيجة. حاول مجدداً.", 500);
    }

    return json({ id: data.id, created_at: data.created_at, analysis, mode, notice });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return errorResponse(err.message, err.status);
    }
    console.error("Unexpected error in analyze function:", err);
    return errorResponse("حدث خطأ غير متوقع. حاول مرة أخرى.", 500);
  }
});
