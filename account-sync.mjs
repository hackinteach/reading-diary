import {equal, JournalConflict, mergeJournals} from './journal-sync.mjs';

export function createAccountSync({db, initialState, onAccount, onStatus, onRefresh}) {
  const {url, publishableKey} = window.readingDiarySync ?? {};
  if (!url || !publishableKey) return null;

  const client = window.supabase.createClient(url, publishableKey);
  let session;
  let authKnown=false;
  let active;
  let queued = false;
  let remoteConflict;

  function report(message, conflict = null) {
    remoteConflict = conflict;
    onStatus(message, Boolean(conflict));
  }

  async function syncOnce(userId) {
    const id = 'account:' + userId;
    for (let attempt = 0; attempt < 4 && session?.user.id === userId; attempt++) {
      const record = await db.journal.get(id);
      const local = record?.data ?? initialState;
      const {data: server, error} = await client.from('reading_journals')
        .select('revision,journal').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      if (session?.user.id !== userId) return;
      const remote = server?.journal ?? initialState;
      let merged;
      try {
        merged = mergeJournals(record?.base ?? initialState, local, remote);
      } catch (conflict) {
        if (!(conflict instanceof JournalConflict)) throw conflict;
        report(conflict.message + ' Both copies are preserved.', {id, remote});
        return;
      }
      if (!equal(remote, merged)) {
        const {data: revision, error: saveError} = await client.rpc('save_reading_journal', {
          account_id: userId, expected_revision: server?.revision ?? 0, next_journal: merged
        });
        if (saveError) throw saveError;
        if (revision === null) continue;
      }
      const duplicate = local.entries.some(entry => merged.entries.some(saved =>
        saved.date === entry.date && saved.text !== entry.text));
      const applied = await db.transaction('rw', db.journal, async () => {
        const latest = await db.journal.get(id);
        if (!equal(latest, record)) return false;
        if (duplicate) await db.journal.put({id: 'backup:' + userId + ':' + crypto.randomUUID(), data: local});
        await db.journal.put({...latest, id, data: merged, base: merged});
        return true;
      });
      if (!applied) continue;
      if (session?.user.id !== userId) return;
      if (!equal(local, merged)) await onRefresh(id);
      report(duplicate
        ? 'Synced. A reading day was already saved on another device. This device’s copy was backed up.'
        : 'Synced');
      return;
    }
    if (session?.user.id === userId) report('Sync is busy. Try again shortly.');
  }

  function sync() {
    if (!session) return Promise.resolve();
    if (active) {
      queued = true;
      return active;
    }
    const userId = session.user.id;
    report('Syncing…');
    active = syncOnce(userId).catch(error => {
      console.error(error);
      if (session?.user.id === userId) report('Sync unavailable. Your changes are saved on this device.');
    }).finally(() => {
      active = null;
      if (queued) {
        queued = false;
        void sync();
      }
    });
    return active;
  }

  client.auth.onAuthStateChange((_event, next) => {
    const previous = session?.user.id;
    session = next;
    if (authKnown && previous === next?.user.id) return;
    authKnown = true;
    const id = next ? 'account:' + next.user.id : null;
    setTimeout(async () => {
      if (session?.user.id !== next?.user.id) return;
      report(next ? 'Waiting to sync…' : '');
      await onAccount(id, next?.user.email);
      if (next) void sync();
    }, 0);
  });
  window.addEventListener('online', () => { void sync(); });
  setInterval(() => {
    if (!document.hidden && !remoteConflict) void sync();
  }, 30000);

  return {
    sync,
    signIn: (email, password) => client.auth.signInWithPassword({email, password}),
    signInWithGoogle: () => client.auth.signInWithOAuth({
      provider: 'google',
      options: {redirectTo: new URL(location.pathname, location.origin).href}
    }),
    async googleEnabled() {
      const response = await fetch(new URL('/auth/v1/settings', url), {
        headers: {apikey: publishableKey}
      });
      if (!response.ok) return false;
      const settings = await response.json();
      return settings.external?.google === true;
    },
    signUp: (email, password) => client.auth.signUp({email, password, options: {emailRedirectTo: location.href.split('#')[0]}}),
    signOut: () => client.auth.signOut({scope:'local'}),
    async importLocal() {
      const userId = session?.user.id;
      if (!userId) return;
      const id = 'account:' + userId;
      await db.transaction('rw', db.journal, async () => {
        const [guest, account] = await db.journal.bulkGet(['local', id]);
        if (!guest) throw Error('There is no local diary to import.');
        if (account?.importedGuest) throw Error('This account already imported the local diary.');
        const data = mergeJournals(initialState, guest.data, account?.data ?? initialState);
        await db.journal.put({...account, id, data, importedGuest: true});
      });
      await onRefresh(id);
      await sync();
    },
    async downloadBackup() {
      const userId = session?.user.id;
      if (!userId) return;
      const rows = await db.journal.where('id').startsWith('backup:' + userId + ':').toArray();
      const current = await db.journal.get('account:' + userId);
      const backup = {current: current?.data, backups: rows.map(row => row.data)};
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'reading-diary-backup.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    async useServerCopy() {
      const conflict = remoteConflict;
      const userId = session?.user.id;
      if (!userId || conflict?.id !== 'account:' + userId) return;
      await db.transaction('rw', db.journal, async () => {
        const record = await db.journal.get(conflict.id);
        if (record) await db.journal.put({id: 'backup:' + userId + ':' + crypto.randomUUID(), data: record.data});
        await db.journal.put({...record, id:conflict.id, data:conflict.remote, base:conflict.remote});
      });
      await onRefresh(conflict.id);
      await sync();
    }
  };
}
