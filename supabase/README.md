# Reading Diary sync

The app works locally with an empty `sync-config.js`. To turn on account sync:

1. Create a Supabase project and apply the migration in `supabase/migrations` using its SQL Editor or the Supabase CLI. It creates one versioned journal per account with row-level security and a revision-checked save function.
2. Enable email and password authentication. Set the Auth Site URL and allowed redirect URLs to your deployed app URL and any development URL you use.
3. Set `url` and `publishableKey` in `sync-config.js` to the project URL and public publishable key. Serve the app over HTTPS or localhost. The configuration ships to the browser, so it must contain only public values.
4. Open Profile and create or sign in to an account. Use **Import local diary** to copy an existing guest diary into that account once. Sign in to the same account on your other device to download the diary.

Changes save to IndexedDB first. Account sync runs after saves, on reconnect, when the window regains focus, and periodically while it is visible. Guest and account journals use separate local records. An offline duplicate for a reading day keeps the server's saved reflection and coin credit and backs up the pending local copy. If overlapping settings, purchases, or edits cannot merge safely, Profile lets you download both the current local data and any local backups. **Use synced copy** backs up the device copy before loading the server's version.

The SQL migration checks account ownership, the expected revision, unique reading dates, matching daily coin credits, and a nonnegative balance. It supports separate personal diaries under the same Supabase project. Supabase JS 2.95.3 is bundled for static hosting.

For a live smoke test, sign in to the same account in two browser profiles. Take one offline, save a reflection for the same day on both, bring it back online, and verify both profiles show one reflection and at most one daily credit. Then sign in with a different account and verify it starts with its own diary.
