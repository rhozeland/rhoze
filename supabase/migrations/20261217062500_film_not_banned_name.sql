-- Public project stories used a banned name for two films. The page now says film.
UPDATE public.portfolio_details
SET story = '"Just Call Me" is Ess B''s official film, released on YouTube on April 17, 2026. It is a romantic R&B and Afrobeats single, also out on Spotify and Apple Music.',
    rhozeland_contribution = 'Rhozeland shot and edited the film, working directly with Ess B.'
WHERE slug = 'just-call-me-ess-b';

UPDATE public.portfolio_details
SET story = '"Sefra" is the official film by Cozal, released on YouTube on June 9, 2026. The song is about leaving home behind and never going back. Music production by Corrado Salonia, with songwriting by Corrado Salonia and Charlotte Teunissen, background vocals by TraceyKayy, and Latayja Lewis as the video model.'
WHERE slug = 'sefra-cozal';

UPDATE public.news_ticker_items
SET headline = 'Cozal — "Sefra" film out now'
WHERE href = 'https://www.youtube.com/watch?v=WLpDRh8JsxY';

UPDATE public.news_ticker_items
SET headline = 'Cozal — "Holy Water" film out now'
WHERE href = 'https://www.youtube.com/watch?v=VPLyATcs7fE';

UPDATE public.service_packages
SET name = 'Film edit', description = 'Film edit deliverable'
WHERE slug = 'mv-edit';

UPDATE public.live_dashboard_content
SET payload = replace(payload::text, '"tag":"Music' || ' Video"', '"tag":"Music"')::jsonb,
    updated_at = now()
WHERE payload::text LIKE '%"tag":"Music' || ' Video"%';
