// A tiny D1 look-alike over node:sqlite for unit tests: an in-memory database with every migration applied.
// Never touches a live database. Used by scripts/test_session.mjs and scripts/test_ids.mjs.
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

/**
 * @returns {{ sqlite: DatabaseSync, env: { DB: object } }}  The database and an Env that holds it as `DB`.
 */
export function makeDb() {
  const sqlite = new DatabaseSync(':memory:');
  for (const f of readdirSync(new URL('../migrations/', import.meta.url)).filter((n) => n.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'));
  }
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    run: async () => { sqlite.prepare(sql).run(...args); return {}; },
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    _run: () => sqlite.prepare(sql).run(...args),
  });
  return { sqlite, env: { DB: { prepare: (sql) => stmt(sql), batch: async (list) => { for (const s of list) s._run(); return []; } } } };
}
