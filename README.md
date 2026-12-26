# Atlas web

The web app of Atlas: software for dispatch companies. Next.js 16 and Tailwind 4. It needs the API (`atlas_api`) running.

```bash
cp .env.example .env    # where the API is
npm install
npm run dev             # http://localhost:3001
```

Before saying something is done: `npx tsc --noEmit`, `npx eslint src`, `npm run build`.

The rules for working here are in `CLAUDE.md`.
