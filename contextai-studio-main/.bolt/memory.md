# Project memory

## Product intent & audience

- **ContextAI Studio** — MVP web platform helping language learners understand texts in context and create review flashcards.
- Core flows: (1) input text/sentence + choose explanation language → structured contextual analysis; (2) editable, savable review card from the result; (3) browse saved cards and update review status, with clear error handling.
- Architecture (explicit user requirement): clean separation between frontend and API layer; AI service isolated in its own dedicated file.
- Implemented stack: React (Vite) frontend; API layer via Supabase Edge Function; data in Supabase DB with RLS protections; AI provider is Anthropic.

## Brand personality & voice

- Arabic-first UI, right-to-left layout; friendly, clear tone.
- All user-facing error messages are in Arabic (e.g., empty/too-long text, network failure, save/delete failure with retry button, unexpected server responses).

## Visual design & UX direction

- Single-page app with tabs: analyze view and a "بطاقاتي" (my cards) library view.
- Analysis output is structured sections: meaning in context, key vocabulary with translations, linguistic structure, cultural notes, similar examples.
- Card creation: analysis pre-fills a suggested card (front, back, tags) — user edits before saving.
- Cards library: each card expandable to show content + original text; review status (جديدة / قيد التعلم / متقنة); edit or delete (delete has retry on failure).
- Mode indicator above analysis results: amber bar for demo mode, green for real analysis; yellow alert bar explains auto-fallback.
- Analysis form includes a mode switch: "ربط حقيقي" (default) vs "تجريبي".
- Lucide icons (per global instructions); Tailwind styling; `@/` path alias for modules.

## Decisions, constraints & rationale

- AI analysis runs server-side in an isolated service file; frontend talks only through the API layer (Supabase Edge Function).
- **Demo/Mock mode added to the AI service**: generates structured local-template analysis (summary, vocab, structure, examples) plus a ready-to-save review card.
- Auto-fallback: in real mode, missing key, network failure, invalid key, or rate limiting silently degrade to demo mode instead of erroring; user can also switch modes explicitly from the UI.
- Cards from either mode save/update fully to the database — persistence unaffected by AI mode.
- Anthropic key expected as project secret `ANTHROPIC_API_KEY`; setting it later activates real mode with no other changes.

## Open questions & assumptions

- `ANTHROPIC_API_KEY` secret not yet set — app currently runs in demo mode until added.
- Single-user/no-auth assumption in MVP (RLS present; auth flow not yet established).
- Explanation-language options include Arabic, English, French — full supported list may grow.
- Demo mode uses a local template; its content is generic, not user-text-specific.
- Review-status model is a simple three-state progression; spaced repetition not yet considered.