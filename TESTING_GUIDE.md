# ARETE Testing Guide (`TESTING_GUIDE.md`)

## Automated Verification
Run the automated checks included in this repository:
```bash
npm run typecheck
npm test
npm run lint
npm run build
```

## Production Manual Verification Checklist

### 1. Authentication
- Sign up with a new Google account on `/auth` and verify automatic creation of `profiles`, `user_preferences`, `user_settings`, and `user_roles` rows.
- Refresh page and confirm session persistence.
- Visit `/dashboard` and `/settings` while logged out and confirm proxy redirect to `/auth`.
- Test **Sign Out (This Device)** and **Sign Out From All Devices** in `/settings`.

### 2. Database & RLS
- Confirm a `member` user cannot call `POST /api/admin/content` or `PATCH /api/admin/users` (receives `403 Forbidden`).
- Confirm a `member` cannot update another user's `profiles` or `lesson_bookmarks` directly via Supabase REST API.

### 3. Learning & Quizzes
- Browse `/library`, filter by domain and difficulty, open `/learn/topic-a-first-principles-thinking`.
- Bookmark lesson, mark complete, submit knowledge-check quiz, and confirm persistence in `/dashboard`.

### 4. Community, Q&A & Real-Time
- Open `/community` in two separate browser windows (two sessions).
- Create a post or reply in Window A and verify it appears live in Window B without manual page reload.
- Submit an answer or reply to another user's post and verify live notification delivery in the header bell icon.

### 5. Responsive & Performance
- Verify layout usability at 320px, 375px, 430px (mobile bottom nav + drawer), 768px (tablet), 1366px, and 1920px viewports.
- Run Lighthouse against production Vercel deployment to measure Core Web Vitals (LCP, INP, CLS).
