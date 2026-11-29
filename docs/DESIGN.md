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

## Features

### For everyone
- **See my match.** Open your personal link to see who you're buying for.
- **Wish list.** Add gift ideas. Your Secret Santa can see them.
- **Anonymous questions.** Ask your giftee a question ("what size are you?") without revealing who you are. They can answer it.
- **Budget and reveal date.** Show the spending limit and a countdown to the exchange.

### For the organizer
- **Exclusion rules.** Stop certain pairs from drawing each other (spouses, same household).
- **Remember past years.** Avoid repeating last year's pairs.
- **Redo the draw.** Reshuffle if someone joins late or drops out.
- **Check-in status.** See who has opened their link and filled in a wish list, without seeing any matches.
- **The organizer plays too.** The organizer screens never show matches.

## How it works

GitHub Pages only serves static files, so all secrets and rules live in Supabase:

- Tables are locked with Row Level Security. The public (anon) key can't read them directly.
- The site calls **Postgres functions (RPCs)** that take a person's secret token and return only that person's data: their match, their giftee's wish list and their messages.
- **The draw runs inside the database**, so the organizer's browser never receives the pairs.
- Tokens are long random strings sent in the URL fragment (`#t=...`), which browsers don't send to servers or store in server logs.
- The organizer has a separate admin token for organizer actions.

> Caveat: as the owner of the Supabase project, the organizer *could* look up matches in the Supabase dashboard. The app never shows them, so the rule is simply: don't peek.

## Still to decide
- App name / title
- Budget amount and exchange/reveal date
- Participant list, households and exclusions (entered in the app, **never committed to the repo**)
- Frontend stack (leaning Vite + React + TypeScript, deployed to Pages by GitHub Actions)
