# 🎅 Secret Santa

A cozy little Secret Santa app for our family. Everyone gets a personal link to see who they're buying for, share a wish list, and send anonymous questions to their giftee.

**Live site:** https://underthewillow.github.io/secret-santa/

- **Hosting:** GitHub Pages (deployed automatically on every push to `main`)
- **Data:** Supabase (`supabase/migrations/`)
- **Frontend:** Vite + React + TypeScript (`src/`)

See [docs/DESIGN.md](docs/DESIGN.md) for the design and decisions.

## Working on it

```sh
npm install
npm run dev     # http://localhost:5173/secret-santa/
npm test        # unit tests
npm run build   # type-check and build to dist/
```

Database checks live in `supabase/tests/checks.sql` (see the design doc).
