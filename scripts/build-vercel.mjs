import {copyFile, mkdir, writeFile} from 'node:fs/promises';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY || '';

function isPublicKey(key) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString()).role === 'anon';
  } catch {
    return false;
  }
}

if (url || publishableKey) {
  const endpoint = URL.parse(url);
  if (!endpoint || endpoint.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.pathname !== '/' || endpoint.search || endpoint.hash || !isPublicKey(publishableKey)) {
    throw new Error('Set the Supabase project HTTPS URL and a public publishable or anon key.');
  }
}

await mkdir('dist/vendor', {recursive: true});
const files = [
  'reading-diary.html',
  'account-sync.mjs',
  'journal-sync.mjs',
  'vendor/dexie.min.js',
  'vendor/dexie.LICENSE',
  'vendor/supabase.js',
  'vendor/supabase.LICENSE'
];

await Promise.all(files.map(file => copyFile(file, 'dist/' + file)));
await writeFile('dist/sync-config.js',
  'window.readingDiarySync = ' + JSON.stringify({url, publishableKey}) + ';\n');
