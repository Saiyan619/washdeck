import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { env } from '../env.js';
import * as schema from './schema.js';

export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});

// Without a listener, an error on an idle connection would crash the process.
pool.on('error', (err) => console.error('Idle database connection error:', err));

export const db = drizzle(pool, { schema });
