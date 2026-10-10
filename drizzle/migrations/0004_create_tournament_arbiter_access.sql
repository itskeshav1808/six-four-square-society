ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'arbiter';

CREATE TABLE public.tournament_arbiters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tournament_id uuid NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  login_email text NOT NULL,
  visible_fields text[] NOT NULL DEFAULT ARRAY['full_name', 'fide_id', 'rating', 'gender', 'dob', 'city', 'state', 'school']::text[],
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, tournament_id)
);

GRANT SELECT ON public.tournament_arbiters TO authenticated;
GRANT ALL ON public.tournament_arbiters TO service_role;
ALTER TABLE public.tournament_arbiters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage tournament arbiter access" ON public.tournament_arbiters
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Arbiters view their tournament access" ON public.tournament_arbiters
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());