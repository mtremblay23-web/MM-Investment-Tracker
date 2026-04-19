# Money Mark Investment Tracker v4.0

A browser-based portfolio tracker built around the Mark Gomes investment methodology. Upload your broker CSV, set Risk/Reward channels, and let the rules engine tell you when to buy, sell, trim, or hedge.

## What it does

- **CSV portfolio sync** — upload your broker export to load all positions (no manual trade entry)
- **Live stock prices** — fetches from Finnhub, Yahoo Finance, or uses your CSV as fallback
- **Risk/Reward channels** — configurable Green (cheap) to Red (expensive) price channels with daily CAGR growth and a 1–10 score for each stock
- **Automated rules engine** — generates prioritized alerts for position sizing, profit-taking, hedging, and macro defense based on Mark Gomes' methodology
- **Macro dashboard** — set your market alert level (Green/Yellow/Orange/Red) and track the CNN Fear & Greed Index
- **Portfolio allocation** — pie chart with breakdown of longs, hedges (RWM/SH), money market (USFR/BOXX), and cash
- **Multi-currency** — handles USD and CAD positions with automatic exchange rate conversion
- **Watchlist** — monitor stocks you don't own and get alerted when they enter the buy zone
- **Position sizing calculator** — tells you max position size based on company stage and R/R score
- **Push notifications** — alerts sent to your phone via Pushover
- **Cloud sync** — optional Supabase integration for cross-device access with password login
- **Offline support** — service worker caches the app for use without internet

## Tech stack

| Layer | Technology |
|-------|-----------|
| UI | React 18, TypeScript |
| Build | Vite 6 |
| Styling | Tailwind CSS 3 |
| Charts | Recharts |
| Auth & DB | Supabase (optional) |
| Hosting | Netlify (static site + serverless functions) |
| Tests | Vitest |

## Quick start

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS version)

### Run locally

```bash
git clone https://github.com/YOUR_USERNAME/money-mark-investment-tracker.git
cd money-mark-investment-tracker
npm install
cp .env.example .env
# Edit .env and add your Finnhub API key
npm run dev
```

Open `http://localhost:5173` in your browser.

### Get a Finnhub API key (free)

1. Go to [finnhub.io/register](https://finnhub.io/register) and create an account
2. Copy your API key from the dashboard
3. Paste it into your `.env` file after `VITE_FINNHUB_API_KEY=`

## Deploy to Netlify

See [SETUP.md](./SETUP.md) for step-by-step instructions with three options:
1. **GitHub + Netlify** — auto-deploys when you push code
2. **CLI deploy** — `npm run deploy:netlify` from your terminal
3. **Drag & drop** — build locally and upload the `dist` folder to Netlify

After deploying, add `VITE_FINNHUB_API_KEY` as an environment variable in Netlify's site settings for live stock prices.

## Cloud sync with Supabase (optional)

This gives you password-protected login and syncs your data across all your devices.

### 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Create a new project (pick any name and a strong database password)
3. Wait for it to finish setting up (~1 minute)

### 2. Create the database table

1. In your Supabase dashboard, go to **SQL Editor**
2. Click **New query**
3. Paste the contents of [`supabase-setup.sql`](./supabase-setup.sql) and click **Run**

### 3. Configure authentication

1. In Supabase, go to **Authentication** > **URL Configuration**
2. Set **Site URL** to your Netlify URL (e.g., `https://your-site.netlify.app`)
3. Add the same URL to **Redirect URLs**

### 4. Add environment variables

Add these to your `.env` file (for local dev) and to Netlify's environment variables (for production):

- `VITE_SUPABASE_URL` — found in Supabase under **Settings** > **API** > **Project URL**
- `VITE_SUPABASE_ANON_KEY` — found in the same place under **anon / public** key

### 5. Create your account

Open the app and sign up with an email and password. You'll use these credentials to log in from any device.

## Push notifications (optional)

Get alerts on your phone using [Pushover](https://pushover.net/) ($5 one-time for the iOS/Android app, 30-day free trial).

1. Create a Pushover account at [pushover.net](https://pushover.net/)
2. Note your **User Key** from the dashboard
3. Create an application at [pushover.net/apps/build](https://pushover.net/apps/build) and copy the **API Token**
4. In the tracker, expand **Push notifications (Pushover)** and enter both keys
5. Toggle notifications on and hit **Send test notification** to verify

## CSV format

The app supports two CSV formats:

**Single-column (broker export)** — repeating 10-cell pattern per stock, no header row:
Symbol, Name, Quantity, Price, Avg Cost, Market Value, Book Cost, Gain/Loss $, Gain/Loss %, % of Portfolio

**Standard multi-column** — header row with columns like Symbol, Shares, Avg Cost, Price, Market Value, etc. Most broker exports work out of the box.

## Rules engine summary

The alerts engine implements Mark Gomes' investment methodology:

**Position sizing**
- Gold Mine / Official Pick: max position = R/R score % (up to 10%)
- Unofficial Pick / Wait Time: hard cap at 4%

**Market alert levels**
- Yellow: sell all Unofficial Picks, fund hedges
- Orange: sell all but exceptional Gold Mines (score 9+), hedge dollar-for-dollar
- Red: liquidate ALL longs, go 100% short/hedge

**R/R channel rules**
- 3-Point Rule: trim 20-25% after a 3-point R/R drop, 45-50% after 6 points
- Red Line: sell 100% when R/R hits 1
- Graduated accumulation: add on 3+ and 6+ point rises toward Green
- Max buy zone at R/R 9.5+

**Profit-taking**
- House Money: sell 50% at a 100% gain to recover capital
- Parabolic spike: trim at 65%+ gain

**Hedge management**
- Monthly momentum alert at 10%+ rise during Yellow Alert
- Sell hedges during Green Alert

**Fear & Greed**
- Aggressive buy signal below 10
- Take profits above 75

## Project structure

```
src/
  alertsEngine.ts       — all alert/rule logic
  rrCalculator.ts       — R/R channel math (CAGR, log interpolation)
  csvParser.ts          — CSV import (single-column + multi-column)
  types.ts              — TypeScript interfaces
  storage.ts            — local storage persistence + migrations
  App.tsx               — main app component
  components/           — UI components
  hooks/                — custom React hooks (auth, live prices)
  api/                  — API client functions (Finnhub, Yahoo, Fear & Greed)
  lib/                  — Supabase client, cloud sync
netlify/functions/      — serverless proxies (Yahoo Finance, Fear & Greed)
public/sw.js            — service worker for offline support
```

## Running tests

```bash
npx vitest run
```

## License

MIT — use it however you like.
