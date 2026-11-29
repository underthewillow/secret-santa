# Secret Santa — Design

A small web app for our family's Secret Santa (about 10 people across a few households).

## Decisions so far

| Area | Decision |
|---|---|
| Access | Shared web app, opened on each person's own phone or computer |
| Sign-in | Each person gets a **personal secret link** (no passwords). The link shows only their own match. |
| Hosting | **GitHub Pages** (static site, free because the repo is public) |
| Data | **Supabase** (Postgres) on the free tier |
| Style | Cozy and festive: warm reds and greens, light snow, easy to read on a phone |
| Name | Secret Santa |
| Budget | $50 per gift (organizer can change it) |
| Exchange date | Christmas Eve or Christmas Day. The organizer picks the date in settings (default Dec 24). |
| Frontend | Vite + React + TypeScript, deployed to GitHub Pages by a GitHub Actions workflow |
| Backend | Supabase Postgres, with tables, security rules and functions kept as SQL migrations in `supabase/migrations/` |
| Tests | Vitest for frontend logic, plus SQL checks that the draw follows every exclusion |

## Features

### For everyone
- **See my match.** Open your personal link to see who you're buying for.
- **Wish list.** Add gift ideas. Your Secret Santa can see them.
- **Anonymous questions.** Ask your giftee a question ("what size are you?") without revealing who you are. They can answer it.
- **Budget and reveal date.** Show the spending limit and a countdown to the exchange.
- **Done shopping.** Check a box when your gift is bought. You can uncheck it if plans change.

### For the organizer
- **Exclusion rules.** Stop certain pairs from drawing each other (spouses, same household).
- **Remember past years.** Avoid repeating last year's pairs.
- **Redo the draw.** Reshuffle if someone joins late or drops out.
- **Status board.** For each person, see whether they've opened their link, filled in a wish list and finished shopping. No matches are shown.
- **The organizer plays too.** The organizer screens never show matches.

## How it works

GitHub Pages only serves static files, so all secrets and rules live in Supabase:

- Tables are locked with Row Level Security. The public (anon) key can't read them directly.
- The site calls **Postgres functions (RPCs)** that take a person's secret token and return only that person's data: their match, their giftee's wish list and their messages.
- **The draw runs inside the database**, so the organizer's browser never receives the pairs.
- Tokens are long random strings sent in the URL fragment (`#t=...`), which browsers don't send to servers or store in server logs.
- The organizer has a separate admin token for organizer actions.

- **The draw is one big gift circle** (A → B → C → … → A), so two people never simply swap gifts. It follows households and exclusions and avoids last year's pairs. If avoiding last year is impossible, it allows repeats and says so.
- **First-time setup:** the first person to complete setup on the live site becomes the organizer. Set it up soon after the site goes live.

> Caveats (honor system): the organizer *could* see matches by looking in the Supabase dashboard, or by opening someone else's personal link, since the organizer is the one who sends the links. The app never shows matches on organizer screens, so the rule is simply: don't peek.

### iPhone Home Screen
- Each person should open **their own link** in Safari, then Share → **Add to Home Screen**. The saved icon reopens that link.
- Home Screen apps keep their own storage, separate from Safari, so the link itself is what identifies the person.
- The manifest deliberately has **no `start_url`**: a fixed start page would drop the `#t=` link and open a blank home page.
- If an icon ever opens without a link, the home page has a "Have your link?" box to paste it back in (a whole message works too).
- Icons come from `assets/app-icon.svg`; run `npm run icons` after changing it.

### Database
- Supabase project: **Secret Santa** (`knbqulvmeczhzpsrptzv`, us-east-2)
- Schema and API: [`supabase/migrations/`](../supabase/migrations/)
- Self-checks: [`supabase/tests/checks.sql`](../supabase/tests/checks.sql). Run it in the Supabase SQL editor; it rolls itself back and should print `ALL CHECKS PASSED`. Only run it before real people are added: it creates an organizer inside its transaction, which fails once a real organizer exists.

## Entered in the app, not in the repo
- Participant list, households and exclusions. This data lives only in Supabase and is **never committed to the repo**.

## Build order
1. ✅ Supabase project, tables, security rules and functions (draw, wish lists, messages, status)
2. ✅ Site skeleton with festive theme, deployed to GitHub Pages
3. ✅ Participant view: match, giftee's wish list, own wish list, done-shopping checkbox, countdown
4. ✅ Anonymous questions
5. ✅ Organizer view: participants, households and exclusions, draw/redraw, status board, past years
