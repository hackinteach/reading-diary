import {createHash} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';

const migrationDir = new URL('../supabase/migrations/', import.meta.url);

export async function applyMigrations(client, directory = migrationDir) {
  const files = (await readdir(directory)).filter(file => /^\d+_.+\.sql$/.test(file)).sort();
  if (!files.length) throw new Error('No SQL migrations found.');

  const applied = [];
  await client.query('begin');
  try {
    await client.query("select pg_advisory_xact_lock(hashtext('reading-diary-migrations'))");
    await client.query(`
      create schema if not exists reading_diary_migrations;
      revoke all on schema reading_diary_migrations from public, anon, authenticated;
      create table if not exists reading_diary_migrations.applied (
        name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      );
    `);
    const {rows} = await client.query('select name, checksum from reading_diary_migrations.applied');
    const history = new Map(rows.map(({name, checksum}) => [name, checksum]));
    for (const name of files) {
      const sql = await readFile(new URL(name, directory), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (history.has(name)) {
        if (history.get(name) !== checksum) throw new Error('Applied migration has changed: ' + name);
        continue;
      }
      await client.query(sql);
      await client.query('insert into reading_diary_migrations.applied (name, checksum) values ($1, $2)', [name, checksum]);
      applied.push(name);
    }
    await client.query('commit');
    return applied;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}

async function main() {
  const vercel = process.argv.includes('--vercel');
  if (vercel && process.env.VERCEL_ENV !== 'production') return;
  const connection = process.env.MIGRATION_DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING;
  if (!connection) {
    const message = 'Set MIGRATION_DATABASE_URL or POSTGRES_URL_NON_POOLING to enable database migrations.';
    if (vercel) {
      console.log(message);
      return;
    }
    throw new Error(message);
  }

  const url = URL.parse(connection);
  if (!url || !['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname || !url.username) {
    throw new Error('The migration database URL must be a PostgreSQL connection string.');
  }
  // Never use a connection-string setting that weakens TLS verification.
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
  const ca = process.env.MIGRATION_DATABASE_CA;
  const client = new pg.Client({
    connectionString: url.href,
    ssl: {rejectUnauthorized: true, ...(ca ? {ca} : {})},
    connectionTimeoutMillis: 15000
  });
  try {
    await client.connect();
    const applied = await applyMigrations(client);
    console.log(applied.length ? 'Applied migrations: ' + applied.join(', ') : 'Database migrations are up to date.');
  } catch (error) {
    // Some driver errors contain connection details. Log the error code only.
    const code = /^[A-Z0-9_]+$/.test(error.code ?? '') ? ' (' + error.code + ')' : '';
    throw new Error(error.message.startsWith('Applied migration has changed:')
      ? error.message : 'Database migration failed' + code + '. Check the database connection and migration permissions.');
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
