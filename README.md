# airlock: Prototype

Clickable prototype of **airlock**, the closed B2B ordering platform for Acme Foods:
Customer App (Design A · Classic is the approved direction), Admin console, and public
website concepts.

Front-end only. There is no backend, database or real authentication; all state is
in-memory and resets on reload. The product itself is described in the wiki (`../wiki/`).

## Run

```bash
npm install
npm run dev        # http://localhost:3000
```

Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS v4, framer-motion. Next.js 16
has breaking changes, so read `AGENTS.md` before changing framework-level code.

## Routes

| Route | Screen |
| ----- | ------ |
| `/` | Overview |
| `/mobile/app` | Customer App, Design A · Classic (approved) |
| `/mobile/app-2`, `/mobile/app-3` | Customer App, Designs B and C (reference) |
| `/admin/console` | Admin console |
| `/website/home`, `/home-2`, `/home-3` | Website concepts A, B, C |

Demo sign-ins are pre-filled and not validated. In the Customer App, pick **Copper Pot Kitchen**
or **Saltwater Fish Bar** on the login screen.

## Build & deploy (static export)

```bash
npm run build                                  # → out/
cd out && zip -qr -X ../airlock-amplify.zip . -x '*.DS_Store'
```

Upload `airlock-amplify.zip` to AWS Amplify (Deploy without Git) or any static host.

## Data

- `data/CUSTOMER SAMPLE.xlsx`: Acme's per-client product and price sheet.
- `node scripts/import-client-data.mjs` regenerates `src/lib/client-data.ts` from it
  (requires `python3`). Don't edit `client-data.ts` by hand.
- `public/media/`: product photography and brand logos.

## Prototype limitations (good to know)

- The Customer App and Admin console **don't share data**: an order placed in the app does
  not appear in the console, and console edits don't reach the app.
- Sign-in screens don't check credentials.
- The Acme Assistant is a fixed script, not AI (`src/lib/agent-classic-flow.ts`).
- Order references are random, client-side `AC-######`.
- Order status labels differ between the console and the app; the wiki uses Placed /
  Acknowledged / Dispatched / Delivered.

## Other folders

- `mockups/`: the original static HTML mockups (admin + mobile).
- `.cursor/skills/acme-premium-design/`: design rules for AI-assisted UI work.
