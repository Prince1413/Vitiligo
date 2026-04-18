-- ============================================================
-- VitaCare AI — Supabase PostgreSQL Schema
-- Run this once in Supabase Dashboard → SQL Editor
-- ============================================================

-- ── 1. Users profile table (extends auth.users) ───────────
CREATE TABLE IF NOT EXISTS public.users (
  id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email             TEXT NOT NULL,
  has_seen_tutorial BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS set_users_updated_at ON public.users;
CREATE TRIGGER set_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- RLS Policies – patients can only touch their own row
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_insert_own" ON public.users
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id);


-- ── 2. Patient history table ───────────────────────────────
CREATE TABLE IF NOT EXISTS public.patient_history (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vasi_score   NUMERIC(5, 2),
  region       TEXT,
  n8n_response JSONB NOT NULL DEFAULT '{}',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast user history lookups
CREATE INDEX IF NOT EXISTS patient_history_user_id_idx
  ON public.patient_history (user_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.patient_history ENABLE ROW LEVEL SECURITY;

-- RLS Policies – patients can only access their own records
CREATE POLICY "history_select_own" ON public.patient_history
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "history_insert_own" ON public.patient_history
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "history_update_own" ON public.patient_history
  FOR UPDATE USING (auth.uid() = user_id);

-- ── 3. Auto-create user profile after Google OAuth ────────
-- Runs as a DB trigger on every new auth.users row
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ── Done ───────────────────────────────────────────────────
-- Verification queries (run after migration):
-- SELECT * FROM public.users;
-- SELECT * FROM public.patient_history;

-- ============================================================
-- STORAGE SETUP — Run after creating the 'scans' bucket
-- ============================================================
-- Steps:
-- 1. Go to Supabase Dashboard → Storage → New Bucket
-- 2. Name: 'scans'  |  Public: OFF (private)
-- 3. Then run these RLS policies:

-- Allow authenticated users to upload to their own subfolder
CREATE POLICY IF NOT EXISTS "Users upload own scan images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'scans'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow authenticated users to read their own images
CREATE POLICY IF NOT EXISTS "Users read own scan images"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'scans'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow authenticated users to delete their own images
CREATE POLICY IF NOT EXISTS "Users delete own scan images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'scans'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ── Add image_path column to patient_history (if migrating) ──
-- Run this only if you already created the table without this column:
ALTER TABLE public.patient_history
  ADD COLUMN IF NOT EXISTS image_path TEXT;
