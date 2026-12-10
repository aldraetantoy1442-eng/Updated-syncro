ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz;

ALTER TABLE public.submissions
  ALTER COLUMN submitted_at SET DEFAULT now();

UPDATE public.submissions
SET submitted_at = created_at
WHERE submitted_at IS NULL
  AND created_at IS NOT NULL;

NOTIFY pgrst, 'reload schema';
