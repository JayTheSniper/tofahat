import { Pool, type PoolClient, type QueryResultRow } from 'pg';
let pool: Pool | undefined;
export function commerceDb() {
 const url = process.env.DATABASE_URL;
 if (!url) throw new Error('Commerce database is not configured');
 if (!pool) pool = new Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 5000 });
 return pool;
}
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
 const client = await commerceDb().connect();
 try {
  await client.query('begin');
  const result = await work(client);
  await client.query('commit');
  return result;
 } catch (error) {
  await client.query('rollback');
  throw error;
 } finally { client.release(); }
}
export async function rows<T extends QueryResultRow>(sql: string, values: unknown[] = []): Promise<T[]> {
 return (await commerceDb().query<T>(sql, values)).rows;
}
