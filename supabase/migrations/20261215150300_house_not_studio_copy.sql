-- Rhozeland has no physical studio. Live-screen lines that called it one now say house.
UPDATE public.live_dashboard_content
SET payload = replace(
      replace(
        replace(payload::text, '"category":"Studio"', '"category":"House"'),
        '"title":"Studio Stream"', '"title":"House Stream"'
      ),
      'Studio sessions booking through collab@rhozeland.com',
      'Project inquiries through collab@rhozeland.com'
    )::jsonb,
    updated_at = now()
WHERE payload::text LIKE '%Studio%';
