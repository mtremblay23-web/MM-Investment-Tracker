# Money Mark tracker — simple setup

Plain language. No coding background needed.

---

## Put your site online (the really simple version)

**What you’re doing:** Netlify is a free service that gives your app a normal web link (like `https://yoursite.netlify.app`).

**Do I need GitHub? No.** GitHub is only for **Way 1** (automatic deploys when you push code). You can skip GitHub entirely and use **Way 2** (commands on your computer) or **Way 3** (drag-and-drop).

**You only need ONE of the ways below.**

### Way 1 — Netlify + GitHub (optional — skip if you don’t use GitHub)

Do these in order. Check them off like a list.

1. **Make a GitHub account** if you don’t have one: [github.com](https://github.com)

2. **Put this project on GitHub**  
   - Easiest: install [GitHub Desktop](https://desktop.github.com/), sign in, **File → Add local repository**, choose this folder, then **Publish repository**.

3. **Make a Netlify account**  
   - Go to [netlify.com](https://www.netlify.com/) and sign up (you can use “Sign up with GitHub”).

4. **Connect Netlify to your GitHub repo**  
   - In Netlify, click something like **Add new site** → **Import an existing project**.  
   - Pick **GitHub**.  
   - Allow Netlify to see your repos if it asks.  
   - Click **your repository** for this tracker.

5. **Don’t panic about settings**  
   - Netlify should already know to run `npm run build` and use the `dist` folder (this project includes a small config file that tells it that).  
   - Click **Deploy** (or **Save** / **Finish** — whatever completes the setup).

6. **Wait a minute**  
   - Netlify builds the site. When it’s green / “Published,” you get a **live link**. Open it — that’s your app on the internet.

7. **Optional — stock prices on the live site**  
   - In Netlify: open your site → **Site configuration** (or **Site settings**) → **Environment variables**.  
   - Add a variable named exactly: `VITE_FINNHUB_API_KEY`  
   - Value = your key from [finnhub.io/register](https://finnhub.io/register)  
   - Save, then trigger a **new deploy** (there’s usually a “Trigger deploy” button) so the change applies.

**After this:** when you change the project on GitHub, Netlify can rebuild the site by itself. You’re done with the hard part.

---

### Way 2 — From your own computer (copy-paste commands)

Use this if you **don’t** want to use GitHub right now.

1. **Install Node.js**  
   - [nodejs.org](https://nodejs.org/) — download the **LTS** version, install it, next-next-finish.

2. **Open a terminal in this folder**  
   - Windows: Shift+right-click the folder → “Open in Terminal” or “Open PowerShell window here.”

3. **Log into Netlify once**  
   - Paste this and press Enter:
   ```bash
   npx netlify login
   ```
   - A browser window opens. Click to approve. You only do this **once**.

4. **Connect this folder to a Netlify site once**  
   - Paste this and press Enter:
   ```bash
   npx netlify init
   ```
   - Follow the questions on the screen (create a **new** site or pick an **existing** one). You only do this **once**.

5. **Build and upload every time you want to update the live site**  
   - Paste this and press Enter:
   ```bash
   npm run deploy:netlify
   ```
   - That builds the app and sends it to Netlify. When it finishes, it prints your **live link**.

If Windows says `node` is not recognized, open **“Node.js command prompt”** from the Start menu and run the commands there instead.

---

### Way 3 — No GitHub, no extra keys in chat (drag & drop)

Good if you’re happy updating the site by hand each time.

1. On your PC, in this project folder, run:
   ```bash
   npm install
   npm run build
   ```
   That creates a **`dist`** folder (that’s the finished website).

2. Go to [app.netlify.com](https://app.netlify.com/) and log in.

3. **Add new site** → look for something like **Deploy manually** or **Browse to upload** (Netlify’s exact wording changes sometimes). Upload the **`dist`** folder (or a **zip** of everything inside `dist`).

4. Netlify gives you a **live link**.

**Security note:** Don’t paste secret **tokens** or **API keys** into Cursor chat or email. Put Finnhub / Netlify tokens only in **Netlify’s Environment variables** screen, or in a **`.env`** file on **your** computer (never commit `.env` to a public repo).

---

## What those words meant (if you’re curious)

| Word | In plain English |
|------|------------------|
| **Deploy** | “Put the finished website on the internet so people can open it.” |
| **Build** | Netlify (or your PC) runs a command that creates a **`dist`** folder — that *is* the finished website. |
| **GitHub** | A website that stores your project files online so Netlify can grab them. |
| **Environment variable** | A secret setting stored on Netlify (like your stock API key), not inside your code. |

---

## Extra: automatic deploy when you push to GitHub (optional)

Only if you want GitHub’s “Actions” robot to deploy for you. **You do not need this** if Way 1 already works.

1. In Netlify: **User settings** → **Applications** → **Personal access tokens** → create one → copy it. That’s your **`NETLIFY_AUTH_TOKEN`**.
2. In Netlify: your site → **Site configuration** → **Site details** → copy **Site ID**. That’s **`NETLIFY_SITE_ID`**.
3. In GitHub: your repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Add:
   - `NETLIFY_AUTH_TOKEN`
   - `NETLIFY_SITE_ID`
   - `VITE_FINNHUB_API_KEY` (your Finnhub key, if you want quotes on the live site)

Push to the **`main`** branch. Check the **Actions** tab on GitHub to see if it succeeded.

---

## Try the app on your computer only (no Netlify)

1. Install [Node.js](https://nodejs.org/) (LTS).
2. In a terminal **in this folder**:
   ```bash
   npm install
   npm run dev
   ```
3. Open the address it prints (often `http://localhost:5173`).

For live stock prices on your PC: copy `.env.example` to `.env` and put your Finnhub key after `VITE_FINNHUB_API_KEY=`.

---

## CSV import

Your broker-style file is supported: **Name** (ticker), **Quantity**, **Price** (last), **Avg Cost**, **Mkt Value**, **Book Cost**; the **Buy | Sell** description column and totals like Gain/Loss or % of portfolio are ignored. Other exports still work with names like **Symbol**, **Shares**, **Market Value**.

---

## Privacy

Your portfolio data stays in **your browser** on your device. Stock prices only go to Finnhub if you add a Finnhub key.
