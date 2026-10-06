ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS pairing_provider text,
  ADD COLUMN IF NOT EXISTS pairing_url text;

COMMENT ON COLUMN public.tournaments.pairing_provider IS 'Optional external official pairing source name, such as Chess-Results or ChessManager.';
COMMENT ON COLUMN public.tournaments.pairing_url IS 'Optional public URL for official pairings on an external tournament platform.';