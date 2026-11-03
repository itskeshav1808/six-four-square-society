ALTER TABLE public.entry_batches
  ADD COLUMN IF NOT EXISTS gambit_discount numeric(10,2) NOT NULL DEFAULT 0;