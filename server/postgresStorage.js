/**
 * CMS storage in a Postgres database (Neon, connected through Vercel → Storage).
 *
 * Everything lives in one table, cms_files: the saved content, the admin
 * account, applications and CVs, and uploaded photos / brochures. The table is
 * created automatically. Nothing in it is public: visitors only reach uploads
 * through the website (/uploads/…).
 */
import pg from 'pg';
import { ApiError } from './cmsCore.js';

/** Added automatically by Vercel when a Neon database is connected to the project. */
export const databaseUrl = (env) => env.DATABASE_URL || env.POSTGRES_URL || '';

const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS cms_files (
  key text PRIMARY KEY,
  type text NOT NULL,
  data bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
)`;

export function createPostgresStorage(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 });
  // The database closes idle connections; the next query simply opens a new one
  pool.on('error', (err) => console.error('[cms] idle database connection:', err.message));

  let ready = null;
  const ensureTable = () => {
    ready ||= pool.query(CREATE_TABLE).catch((err) => {
      // Two first requests at the same moment can both try to create it
      if (err.code === '23505' || err.code === '42P07') return;
      ready = null;
      throw err;
    });
    return ready;
  };

  const query = async (text, values) => {
    try {
      await ensureTable();
      return await pool.query(text, values);
    } catch (err) {
      console.error('[cms] database:', err.code || '', err.message);
      if (err.code === '28P01') {
        throw new ApiError(503, 'The database password was rejected. In Vercel, check the database connection of this project, then redeploy.');
      }
      throw new ApiError(503, 'The admin database is not responding. Please try again in a moment.');
    }
  };

  const read = async (key) => (await query('SELECT data FROM cms_files WHERE key = $1', [key])).rows[0]?.data ?? null;
  const write = async (key, type, data, create) => {
    const onConflict = create
      ? 'DO NOTHING'
      : 'DO UPDATE SET type = EXCLUDED.type, data = EXCLUDED.data, updated_at = now()';
    const res = await query(`INSERT INTO cms_files (key, type, data) VALUES ($1, $2, $3) ON CONFLICT (key) ${onConflict}`, [key, type, data]);
    if (create && res.rowCount === 0) throw new ApiError(409, 'This was already set up. Please reload the page.');
  };

  return {
    async readJson(key) {
      const data = await read(key);
      return data ? JSON.parse(data.toString('utf8')) : null;
    },
    writeJson: (key, value, { create = false } = {}) => write(key, 'application/json', Buffer.from(JSON.stringify(value)), create),
    putFile: (key, buffer, type) => write(key, type, buffer, false),
    async getFile(key) {
      const data = await read(key);
      return data ? { body: data, size: data.length } : null;
    },
    async remove(key) {
      await query('DELETE FROM cms_files WHERE key = $1', [key]);
    },
    async list(prefix) {
      return (await query('SELECT key FROM cms_files WHERE starts_with(key, $1) ORDER BY key', [prefix])).rows.map((r) => r.key);
    },
  };
}
