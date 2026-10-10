-- Scope the duplicate-phone check to a single tournament so returning
-- players can register for new events with the same mobile number.
-- _tournament_id NULL keeps the old global behaviour for existing callers.
CREATE OR REPLACE FUNCTION public.phone_already_registered(_phone text, _tournament_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.registrations r
    JOIN public.player_private pp ON pp.player_id = r.player_id
    WHERE regexp_replace(coalesce(pp.phone,''), '\D', '', 'g') ILIKE '%' || regexp_replace(_phone, '\D', '', 'g')
      AND regexp_replace(_phone, '\D', '', 'g') <> ''
      AND r.status <> 'cancelled'
      AND coalesce(r.is_draft, false) = false
      AND (_tournament_id IS NULL OR r.tournament_id = _tournament_id)
  );
$$;

GRANT EXECUTE ON FUNCTION public.phone_already_registered(text, uuid) TO anon, authenticated;