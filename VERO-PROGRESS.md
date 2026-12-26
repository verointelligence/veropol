# VERO — Progress Reference

Repo: `veropol` (Next.js 16, App Router) · Live: https://veropol.onrender.com
Last updated: 2026-12-21

## Stack & services (all free tier)
- Hosting: Render (free web service)
- Database: MongoDB Atlas (free cluster)
- LLM (overview generation + translation): Groq, `LLM_MODEL=openai/gpt-oss-120b`, `TRANSLATE_MODEL=openai/gpt-oss-20b`
- Outbound email: Gmail API (OAuth refresh token), `MAIL_FROM` on gmail.com
- Image resizing: `sharp` (self-hosted, no external service)

## Completed this round

### Infra / deploy
- Removed `old-site/` from the repo and `.gitignore`; fixed Render deploy so `git push` reliably reaches production.
- Rewrote `README.md` (English, proprietary license notice).
- Added `/api/version` + a `verify` mode in the setup script to confirm a deploy matches the local commit.
- Self-healing fix for a stale unique index (`th_1`) on `sessions` that was blocking every sign-in with a `MongoServerError`.
- Self-healing fix for stale unique indexes on `users` (e.g. leftover `googleId_1`) during account creation.

### Content pipeline
- All news titles/descriptions are translated to English before display (Live, Explore, home) via Groq, cached in Mongo (`Translation` model, 60-day TTL).
- Report overview generation (`lib/overview/generate.js`, `lib/reports.js`) made reliable: proper retry/backoff (capped, respects `Retry-After`), larger token budget, failures no longer get stuck for an hour.
- Background sweeper (`lib/sweeper.js`, wired via `instrumentation.js`) runs every few minutes: ingests all current theater/developing items and queues overview generation for any report missing one, oldest backlog first.
- Report images: `/api/img` and `/lib/img.js` rewritten — SSRF-guarded fetch, private-IP blocking, resized/re-encoded to WebP via `sharp`, in-memory LRU cache, request de-duplication. Fixes slow/broken images on `/live` and report pages.
- Report cover images are fetched once and persisted to the `Report.image` field instead of being re-fetched every load.

### Auth / accounts
- Unified sign-in/sign-up card: one component, animated **Sign up / Sign in** tab switch, removed the "Supported: Gmail, Outlook..." line.
- Email OTP flow fully wired to Gmail API (no Resend/Brevo dependency required).
- Signing up with an email that already has an account now redirects (animated) to the Sign in tab with a clear message, instead of failing silently.
- Legacy accounts from the old site (mismatched/missing fields such as username, displayName, badges) are auto-adopted on first login lookup.
- Reserved usernames (`vero`, `verointels`, etc.) can only be claimed by emails listed in `ADMIN_EMAILS`; claiming one grants `verified` + `editor` badges and re-links any orphaned articles to that account.
- Username input (sign-up and account settings) blocks special characters client-side; server-side validation already enforced this.
- Profile photo upload/remove (`/api/me/avatar`, `/avatar/[username]`): capped upload size, validated image, resized to 256×256 WebP. Falls back to a letter avatar when no photo is set. Wired into the account page and public `/u/[username]` page.
- `/u/[username]` now renders a styled **"No person found"** 404 instead of the generic not-found page.
- Smart loading overlay (`VeroLoader`, `useSmartLoader`) — only appears after ~0.35s, stays visible at least ~0.6s, shows a "still working" note past ~2s. Used on auth, feedback, and route transitions. Fixed a layout bug where it pushed the footer up.
- Added `/feedback`: topic-based feedback form (no account required), rate-limited, honeypot + timing bot checks, stored in Mongo and emailed to `ADMIN_EMAILS`.

### UI / content
- Two-theme backdrop redesigned: grid pattern removed from page backgrounds; stronger, layered orange in light theme; deeper glow + slow-drifting orbs in dark theme; respects `prefers-reduced-motion`.
- Navbar: added a Home icon box to the left of "Live" (same hover/active treatment as other links; label-only on mobile).
- Home/Explore search placeholder now mentions "topic" as well as region/leader/crisis.
- Home hero's "Vetted sources" floating chip no longer overlaps the last headline.
- `/live`: removed the Taiwan Strait theater (low/no coverage); theaters with no current lead story are hidden automatically; added **Global Topics** (Diplomacy, Economy, Energy, Security, Humanitarian, Cyber & Tech) and **Regional Desks** (Middle East, Europe, Asia-Pacific, Africa, Americas) sections, each card linking into Explore filtered by that topic/region, only shown when it has live coverage.
- `next.config.mjs`: `sharp` added to `serverExternalPackages`.

### SEO / discoverability (guidance given, mostly manual follow-up)
- Added alternate names (`Vero Intels`, `Veropol`, etc.) and Instagram `sameAs` to the site's structured data (JSON-LD).
- Advised on Search Console verification, sitemap submission, URL inspection/indexing requests, backlinks from Instagram/Discord/GitHub/Proton, Bing Webmaster Tools + IndexNow.

## Known issues / open items

- **Follow/unfollow, private accounts (with follow requests), notifications system** — requested earlier, **not yet implemented**.
- **Profile customization, bio editing UI, badges beyond the official account** — not yet built out.
- Avatar photo is not yet shown on article cards or in the navbar account icon (only on the account page and public profile).
- `/reports` style archive/index page for SEO (so crawlers can discover every report) — not yet built.
- No custom domain yet; site is still on `onrender.com`, which weakens brand search results.
- Google OAuth consent screen must be confirmed **"In production"** (Google Auth Platform → Audience) — if still in Testing, `GMAIL_REFRESH_TOKEN` expires after 7 days and mail silently breaks (`[mail] gmail token 400 invalid_grant` in Render logs).
- No uptime pinger configured yet (e.g. UptimeRobot hitting `/api/version` every few minutes) — without it, the free Render instance sleeps and the background sweeper pauses between visits.
- None of this round's backend changes (legacy account adoption, avatar upload, sweeper, image proxy) have been confirmed against the real production database — verify after deploy: old-account login, a fresh photo upload, and the official-account claim.
- Responsive/mobile QA was intentionally limited to only the new elements added this round (home icon, avatar controls) per instruction not to re-check already-working areas.

## Immediate next action (pending when this file was written)
Local branch and `origin/main` had diverged (2 commits ahead on GitHub not present locally). Resolve with:
```
cd ~/Projects/veropol
git log HEAD..origin/main --oneline
git pull --rebase
git push
```
`git push -f` must be avoided here — it would delete the remote-only commits.
