export function equal(left, right) {
  if (left === right) return true;
  if (!left || !right || typeof left !== 'object' || typeof right !== 'object') return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length &&
    keys.every(key => Object.hasOwn(right, key) && equal(left[key], right[key]));
}

export class JournalConflict extends Error {}

function mergeValue(base, local, remote, label) {
  if (equal(local, base)) return remote;
  if (equal(remote, base) || equal(local, remote)) return local;
  throw new JournalConflict('Both devices changed ' + label + '.');
}

function mergeRecords(base, local, remote, key, merge) {
  const before = new Map(base.map(row => [row[key], row]));
  const pending = new Map(local.map(row => [row[key], row]));
  const uploaded = new Map(remote.map(row => [row[key], row]));
  return [...new Set([...uploaded.keys(), ...pending.keys()])]
    .map(id => merge(before.get(id), pending.get(id), uploaded.get(id)))
    .filter(Boolean);
}

function mergeBook(base, local, remote) {
  if (!base || !local || !remote) return mergeValue(base, local, remote, 'the same book');
  const {page: previous, ...before} = base;
  const {page: here, ...pending} = local;
  const {page: there, ...uploaded} = remote;
  const book = mergeValue(before, pending, uploaded, 'the same book');
  const page = here === previous ? there : there === previous ? here : Math.max(here, there);
  if (page > book.total) throw new JournalConflict('A book edit conflicts with saved reading progress.');
  return {...book, page};
}

function spending(journal) {
  const seen = new Map();
  return journal.transactions.filter(tx => tx.amount < 0).slice().reverse().map(tx => {
    if (tx.id) return tx;
    const signature = JSON.stringify([tx.date, tx.label, tx.amount]);
    const occurrence = (seen.get(signature) ?? 0) + 1;
    seen.set(signature, occurrence);
    return {...tx, id: 'legacy:' + signature + ':' + occurrence};
  });
}

export function mergeJournals(base, local, remote) {
  if (equal(local, base)) return remote;
  if (equal(remote, base) || equal(local, remote)) return local;
  const entries = mergeRecords(base.entries, local.entries, remote.entries, 'date',
    (_previous, pending, uploaded) => uploaded ?? pending
  ).sort((a, b) => b.date.localeCompare(a.date));
  const debits = mergeRecords(spending(base), spending(local), spending(remote), 'id',
    (previous, pending, uploaded) => mergeValue(previous, pending, uploaded, 'the same coin purchase')
  );
  const credits = entries.filter(entry => entry.coinsEarned > 0).map(entry => ({
    date: entry.date, label: 'Daily claim', amount: entry.coinsEarned
  }));
  const transactions = [...debits, ...credits].sort((a, b) => b.date.localeCompare(a.date));
  const freeze = local.freeze + remote.freeze - base.freeze;
  if (freeze > 2 || freeze < 0 || transactions.reduce((total, tx) => total + tx.amount, 0) < 0) {
    throw new JournalConflict('Combined purchases would exceed the coin balance or freeze limit.');
  }
  return {
    entries, transactions, freeze,
    pin: mergeValue(base.pin, local.pin, remote.pin, 'the pinned reward'),
    goal: mergeValue(base.goal, local.goal, remote.goal, 'the daily goal'),
    books: mergeRecords(base.books, local.books, remote.books, 'id', mergeBook),
    rewards: mergeRecords(base.rewards, local.rewards, remote.rewards, 'id',
      (previous, pending, uploaded) => mergeValue(previous, pending, uploaded, 'the same reward'))
  };
}
