# Turning on QimahLabs accounts (Supabase)

Until these steps are done the site runs in **demo mode**: anyone can open `/app` and work is saved in their browser.

1. **Create a project** at https://supabase.com (free tier is fine). Choose a region close to your users.
2. **Create the models table.** In the project: *SQL Editor → New query*, paste the contents of `supabase/schema.sql`, and click *Run*.
   It creates a private `models` table with row-level security, so each user can only read and change their own models.
3. **Set the website address.** *Authentication → URL Configuration*:
   - Site URL: `https://finmodel-mvp.vercel.app` (or your own domain, e.g. `https://qimahlabs.com`)
   - Redirect URLs: add `https://finmodel-mvp.vercel.app/auth/callback` (and the same for any custom domain, plus `http://localhost:3000/auth/callback` for local development).
4. **Copy the keys.** *Project Settings → API*: copy the **Project URL** and the **anon / publishable** key.
5. **Add them to Vercel.** *Vercel → finmodel-mvp → Settings → Environment Variables*, for Production (and Preview if you like):
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = the anon / publishable key
6. **Redeploy** (*Deployments → ⋯ → Redeploy*). Environment variables only reach new deployments.

After that: `/signup` creates accounts (Supabase sends a confirmation email), `/login` signs in, `/app` requires a signed-in user, and every model is saved to the user's account automatically.

Optional:
- *Authentication → Emails*: customise the confirmation and reset emails with the QimahLabs name.
- *Authentication → Sign In / Providers → Email*: turn off "Confirm email" if you want people to get in without confirming.
