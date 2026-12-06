# ARETE Deployment Guide (`DEPLOYMENT_GUIDE.md`)

## 1. Push Code to GitHub
```bash
git add .
git commit -m "Initial ARETE production build"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 2. Import Project in Vercel
1. Log in to [Vercel](https://vercel.com) and click **Add New → Project**.
2. Import your GitHub repository.
3. Framework Preset: **Next.js** (automatically detected).
4. Root Directory: `./`
5. Build Command: `npm run build` | Install Command: `npm install`.

## 3. Configure Vercel Environment Variables
Under **Project Settings → Environment Variables**, add for Production & Preview:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (Mark as Secret / Server-only)
- `NEXT_PUBLIC_APP_URL` (e.g. `https://arete.yourdomain.com` or `https://your-project.vercel.app`)

## 4. Deploy & Verify
1. Click **Deploy**.
2. Once live, copy the production URL and add `<PROD_URL>/auth/callback` to Supabase → **Authentication → URL Configuration → Redirect URLs** and update **Site URL**.
3. Verify Google OAuth sign-in, lesson progress saving, community posting, realtime sync across two browser tabs, and mobile responsiveness.

## 5. Ongoing Updates & Schema Migrations
- **Code updates:** Push commits to `main`; Vercel automatically triggers a zero-downtime production build and deployment.
- **Database schema updates:** Add new timestamped SQL files under `supabase/migrations/`, test on a staging Supabase project first, and apply to production before deploying code relying on new columns.
