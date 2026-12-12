# Start (Work with us)
- Save Work-with-us briefs through the existing public `intake_requests` insert (structured brief in `cart`, readable summary in `message`) and moodboard images in the signed-in sender's own `featured-submissions` folder, because no new storage or paid service is wanted and anonymous visitors must not upload files.
- Serve Start and Shop from both their own Vite entries (`start.html`, `shop.html`) and the `/start`, `/shop` branches in `homepage-workspace-main.tsx`, so clean and `.html` addresses show the same page whichever file the host serves.
- Define the brief's slide order, per-slide rules and autosave reading in `start-intake.ts` (`SLIDES`, `slideErrors`, `readSaved`), so the component only renders and a resumed draft can never skip an unanswered question.
