# GymSess — Project Context

Read this before doing anything else in this repo. It captures decisions and gotchas that aren't obvious from the code alone.

## What this is

A personal gym-tracking web app. The core insight driving the design: the app's one real job is to **prove you're getting stronger with a number, not a feeling** — day-to-day lifting gains are invisible, so the app's job is turning months of effort into a line that goes up. Everything else (logging, splits, streaks) is plumbing that feeds that one chart honestly.

## Architecture

- **`index.html`** — the entire app. Single file, no build step. Loads React, Tailwind, and Supabase from CDN, with the actual app code already pre-compiled to plain JavaScript (no JSX, no Babel) and pasted directly into a `<script>` tag at the bottom.
- **`supabase/log-workout.ts`** — a Supabase Edge Function. Lets an Apple Shortcut (Watch or phone) log a session via a personal access token, without needing a real login session.
- **No build tooling, no npm, no bundler.** This is intentional — it needs to run by just opening the HTML file or hosting it as a static site.

## Why it's built this way (don't "fix" these without knowing why)

- **Supabase's JS library must load via `<script type="module">` with a real `import`**, not a plain `<script src>` — it's published as an ES module. Loading it the normal way causes a cryptic `Cannot use import statement outside a module` error. Already fixed; don't revert it.
- **No Babel, anywhere.** An earlier version transpiled JSX live in the browser via Babel Standalone. It was removed entirely after causing hard-to-diagnose failures — the deployed file now ships pre-compiled plain JS. If you ever regenerate `index.html` from a JSX source, re-run it through esbuild (`--jsx=transform --jsx-factory=React.createElement`) and do **not** reintroduce Babel.
- **Dual backend mode**: the app tries real Supabase first, but if Supabase can't load (e.g. previewing inside Claude.ai's sandbox, which blocks third-party network calls), it silently falls back to an in-browser-only mode with a visible "Preview" badge. This is intentional, not a bug — it's what let this get built/tested before touching a real deploy.
- **Supabase project defaults that bit us during setup**: new projects require email confirmation by default (breaks immediate login after signup), default to a `localhost:3000` Site URL (breaks the confirmation link), and the built-in email sender is capped at ~2 emails/hour. We turned off "Confirm email" entirely (Authentication → Sign In / Providers → Email) since this is a personal app — worth knowing if you ever re-enable it.
- **"Completed" checkbox was deliberately removed.** An earlier version had a separate "mark as completed" toggle distinct from just entering a weight. It felt redundant and was removed — logging a number *is* the action, full stop.
- **Dark theme + green accent** is the current intentional direction (not the original orange/light version from earlier iterations).

## Data model (lives entirely in Supabase, table `gym_data`)

One row per user (`user_id`, `data jsonb`). The `data` blob contains `profile`, `exercises` (global catalog with categories), `dayTypes` (named splits, each pointing at a list of exercise IDs), `sessions` (date + dayTypeId + list of logged entries), and `settings`. Row Level Security restricts each user to their own row.

## What's already working end-to-end (tested, not just written)

Signup/login (real Supabase Auth), logging a session, Progress charts, History, renaming/adding/removing both splits and exercises, and the Watch Shortcut → Edge Function → Supabase → web app pipeline (confirmed with a real logged session round-trip).

## Not yet done / known next steps

- **A real watchOS app** is the long-term goal — the current Shortcut-based approach works but is fiddly to set up per-person (Apple's Shortcuts JSON-body editor has real bugs we hit during setup) and isn't something that scales to "many users." A native app needs Xcode/Swift on a Mac, which hasn't been started.
- No automated deploy yet — currently manual upload to Netlify. Connecting this GitHub repo directly to Netlify (Import from Git instead of Drop) would fix that.
