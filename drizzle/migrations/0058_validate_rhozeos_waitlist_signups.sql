ALTER POLICY rhozeos_waitlist_insert ON public.rhozeos_waitlist
  TO anon, authenticated
  WITH CHECK (
    char_length(btrim(name)) BETWEEN 1 AND 80
    AND email = lower(email)
    AND char_length(email) <= 254
    AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    AND role IN ('artist', 'brand', 'backer')
    AND (link IS NULL OR char_length(link) <= 300)
    AND (source IS NULL OR char_length(source) <= 40)
    AND created_at BETWEEN now() - interval '5 minutes' AND now() + interval '1 minute'
  );