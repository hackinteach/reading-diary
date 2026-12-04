# Reading Diary sync

The app works locally with an empty `sync-config.js`. Production uses the [Supabase integration in Vercel Marketplace](https://vercel.com/marketplace/supabase).

1. Open **Storage** in the Vercel project, choose **Supabase**, and connect a database to the project. Enable environment variable injection for Production.
2. Open the linked Supabase project's SQL Editor and apply the migration in `supabase/migrations`. It creates one versioned journal per account with row-level security and a revision-checked save function.
3. Enable email and password authentication in Supabase. Set the Auth Site URL to the public Vercel URL and add the app's URLs to the allowed redirect list.
4. Redeploy on Vercel. The build reads the integration's Supabase URL and public publishable or anon key and writes the browser configuration. Keep service-role keys and database credentials out of client configuration.
5. Open Profile and create or sign in to an account. Use **Import local diary** to copy a guest diary into that account once. Sign in to the same account on your other device to download the diary.

The build recognizes `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_URL` and the corresponding `SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_ANON_KEY` variants with or without the `NEXT_PUBLIC_` prefix. With no public configuration, the build keeps sync disabled. For local development with a Supabase project, set the public values in a local copy of `sync-config.js` and serve the checkout over localhost.

Changes save to IndexedDB first. Account sync runs after saves, on reconnect, when the window regains focus, and periodically while it is visible. Guest and account journals use separate local records. An offline duplicate for a reading day keeps the server's saved reflection and coin credit and backs up the pending local copy. If overlapping settings, purchases, or edits cannot merge safely, Profile lets you download both the current local data and any local backups. **Use synced copy** backs up the device copy before loading the server's version.

The SQL migration checks account ownership, the expected revision, unique reading dates, matching daily coin credits, and a nonnegative balance. It supports separate personal diaries under the same Supabase project. Supabase JS 2.95.3 is bundled for static hosting.

For a live smoke test, sign in to the same account in two browser profiles. Take one offline, save a reflection for the same day on both, bring it back online, and verify both profiles show one reflection and at most one daily credit. Then sign in with a different account and verify it starts with its own diary.
