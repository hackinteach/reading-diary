# Reading Diary sync

Reading Diary requires a Supabase account. Production uses the [Supabase integration in Vercel Marketplace](https://vercel.com/marketplace/supabase).

1. Open **Storage** in the Vercel project, choose **Supabase**, and connect a database to the project. Enable environment variable injection for Production.
2. Ensure Vercel Production has the integration's `POSTGRES_URL_NON_POOLING`. If the integration does not provide it, add a private `MIGRATION_DATABASE_URL` with the Supabase direct or session pooler connection string. Use a database role that can apply the migrations.
3. Enable email and password authentication in Supabase. Set the Auth Site URL to the public Vercel URL and add the app's URLs to the allowed redirect list.
4. Redeploy on Vercel. The production build applies pending migrations in `supabase/migrations` before it releases the app. The build reads the integration's Supabase URL and public publishable or anon key and writes the browser configuration. Keep service-role keys and database credentials out of client configuration.
5. On the sign-in screen, create an account and confirm the email if prompted, then sign in. Use **Profile → Device sync → Import local diary** to copy a diary saved by an earlier version into that account once. Sign in to the same account on your other device to download the diary.

The build recognizes `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` and the corresponding `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_ANON_KEY` variants with or without the `NEXT_PUBLIC_` prefix. With no public configuration, the app reports that sign-in is unavailable and keeps the journal locked. To test sign-in on a Vercel Preview deployment, connect a Supabase project for Preview and allow that deployment URL in its Auth redirect settings. For local development with a Supabase project, set the public values in a local copy of `sync-config.js` and serve the checkout over localhost.

## Enable Google sign-in

1. In Google Cloud, create a **Web application** OAuth client and configure its consent screen and audience. Under **Authorized redirect URIs**, add the callback URL shown in Supabase’s Google provider settings, such as `https://<project-ref>.supabase.co/auth/v1/callback`.
2. In Supabase **Authentication → Sign In / Providers → Google**, enable Google and enter the client ID and client secret. Keep the client secret in Supabase.
3. In Supabase **Authentication → URL Configuration**, allow the Reading Diary URL for each environment you want to use. The app returns the user to the page’s origin and path after Google sign-in.

**Continue with Google** appears automatically when the connected project enables the provider. For a Google OAuth app in testing mode, the person signing in must be in its test-user list. See the [Supabase Google setup guide](https://supabase.com/docs/guides/auth/social-login/auth-google).

## Run migrations manually

Run `npm ci` and then `npm run db:migrate` with `MIGRATION_DATABASE_URL` or `POSTGRES_URL_NON_POOLING` available privately in the process environment. Keep database credentials out of public variables and the repository. For a database endpoint with a private CA, set `MIGRATION_DATABASE_CA` to the trusted PEM certificate. The runner verifies TLS for every connection.

Preview builds never run migrations. A production build without a migration database URL skips this step and reports it in the log. Once the URL is set, a migration failure fails the production build. The runner applies migrations in a transaction and tracks their checksums in a private schema. It safely records the initial journal migration if that SQL was previously run in the Supabase SQL Editor. Add new migration files for later database changes.

Changes save to IndexedDB first. Account sync runs after saves, on reconnect, when the window regains focus, and periodically while it is visible. Older guest journals and signed-in account journals use separate local records. An offline duplicate for a reading day keeps the server's saved reflection and coin credit and backs up the pending local copy. If overlapping settings, purchases, or edits cannot merge safely, Profile lets you download both the current local data and any local backups. **Use synced copy** backs up the device copy before loading the server's version.

The SQL migration checks account ownership, the expected revision, unique reading dates, matching daily coin credits, and a nonnegative balance. It supports separate personal diaries under the same Supabase project. Supabase JS 2.95.3 is bundled for static hosting.

For a live smoke test, sign in to the same account in two browser profiles. Take one offline, save a reflection for the same day on both, bring it back online, and verify both profiles show one reflection and at most one daily credit. Then sign in with a different account and verify it starts with its own diary.
