# Google OAuth Configuration (`GOOGLE_OAUTH_SETUP.md`)

## Step 1: Google Cloud Console
1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project (e.g., `ARETE Platform`).
2. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External**, fill in App Name (`ARETE`), User Support Email, and Developer Contact Email.
   - Add scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - Name: `ARETE Supabase OAuth`
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `https://your-production-domain.vercel.app` (and your custom domain)
   - **Authorized redirect URIs:**
     - `https://<YOUR_SUPABASE_PROJECT_REF>.supabase.co/auth/v1/callback`
4. Copy the generated **Client ID** and **Client Secret**.

## Step 2: Supabase Dashboard
1. Open Supabase Dashboard → **Authentication → Providers → Google**.
2. Toggle **Enable Sign in with Google** ON.
3. Paste your Google **Client ID** and **Client Secret**, then click **Save**.
4. Open **Authentication → URL Configuration**:
   - **Site URL:** `https://your-production-domain.vercel.app` (or `http://localhost:3000` during local dev)
   - **Redirect URLs:** Add both:
     - `http://localhost:3000/auth/callback`
     - `https://your-production-domain.vercel.app/auth/callback`
     - `https://your-custom-domain.com/auth/callback`
