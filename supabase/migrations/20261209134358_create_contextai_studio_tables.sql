/*
# ContextAI Studio MVP tables

1. Plain-English summary
- Adds the tables needed for the ContextAI Studio app: one table to keep every
  text analysis result (with a draft of the generated flashcard), and one table
  to keep the saved flashcards a learner can review and update.

2. New Tables
- `analysis_results`
  - `id` (uuid, primary key)
  - `input_text` (text, not null): the sentence or paragraph the user submitted
  - `target_language` (text, not null): language the user wants the explanation in
  - `analysis` (jsonb, not null): the structured contextual analysis returned by the AI service
  - `created_at` (timestamp)
- `flashcards`
  - `id` (uuid, primary key)
  - `analysis_id` (uuid, nullable, references analysis_results on delete set null)
  - `front` (text, not null): the card front (term, phrase, or question)
  - `back` (text, not null): the card back (explanation)
  - `context_text` (text, nullable): the original sentence for context
  - `tags` (text array): optional topic tags
  - `status` (text, not null, default 'new'): review state, one of 'new' | 'learning' | 'mastered'
  - `created_at`, `updated_at` (timestamps)
3. Security
- RLS enabled on both tables.
- Grants to `anon` + `authenticated` (single-tenant MVP, no sign-in screen; data is intentionally shared).
- 4 separate policies per table (select/insert/update/delete), all `TO anon, authenticated`.
4. Notes
- A CHECK constraint restricts `flashcards.status` to the three valid review states.
- `updated_at` is kept fresh by a small trigger.
*/

CREATE TABLE IF NOT EXISTS analysis_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  input_text text NOT NULL,
  target_language text NOT NULL,
  analysis jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flashcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id uuid REFERENCES analysis_results(id) ON DELETE SET NULL,
  front text NOT NULL,
  back text NOT NULL,
  context_text text,
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'learning', 'mastered')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS flashcards_created_at_idx ON flashcards (created_at DESC);
CREATE INDEX IF NOT EXISTS analysis_results_created_at_idx ON analysis_results (created_at DESC);

ALTER TABLE analysis_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE flashcards ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON analysis_results TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON flashcards TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_analysis_results" ON analysis_results;
CREATE POLICY "anon_select_analysis_results" ON analysis_results
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_analysis_results" ON analysis_results;
CREATE POLICY "anon_insert_analysis_results" ON analysis_results
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_analysis_results" ON analysis_results;
CREATE POLICY "anon_update_analysis_results" ON analysis_results
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_analysis_results" ON analysis_results;
CREATE POLICY "anon_delete_analysis_results" ON analysis_results
FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_flashcards" ON flashcards;
CREATE POLICY "anon_select_flashcards" ON flashcards
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_flashcards" ON flashcards
;
CREATE POLICY "anon_insert_flashcards" ON flashcards
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_flashcards" ON flashcards;
CREATE POLICY "anon_update_flashcards" ON flashcards
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_delete_flashcards" ON flashcards;
CREATE POLICY "anon_delete_flashcards" ON flashcards
FOR DELETE TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION set_flashcards_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS flashcards_set_updated_at ON flashcards;
CREATE TRIGGER flashcards_set_updated_at
BEFORE UPDATE ON flashcards
FOR EACH ROW
EXECUTE FUNCTION set_flashcards_updated_at();