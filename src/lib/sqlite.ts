import { createClient, type Client, type InValue, type ResultSet, type Transaction } from '@libsql/client';

/**
 * A small layer over libSQL, the SQLite-compatible client used by Turso.
 *
 * - In production it talks to a Turso database over HTTPS, so the website can
 *   run on Vercel, where the server has no permanent disk.
 * - On a laptop it uses an ordinary SQLite file, so nothing has to be set up
 *   for local development.
 *
 * Rows come back as plain objects, ready to hand to React.
 */

type Param = InValue | boolean | undefined;
type Executor = Client | Transaction;

const clean = (params: Param[]): InValue[] => params.map((value) => (typeof value === 'boolean' ? Number(value) : value === undefined ? null : value));

function rows<T>(result: ResultSet): T[] {
  return result.rows.map((row) => {
    const object: Record<string, unknown> = {};
    result.columns.forEach((column, index) => {
      const value = row[index];
      object[column] = typeof value === 'bigint' ? Number(value) : value;
    });
    return object as T;
  });
}

export class Statement {
  constructor(
    private readonly database: Database,
    private readonly sql: string,
  ) {}

  async get<T = unknown>(...params: Param[]): Promise<T | undefined> {
    return rows<T>(await this.database.execute(this.sql, clean(params)))[0];
  }

  async all<T = unknown>(...params: Param[]): Promise<T[]> {
    return rows<T>(await this.database.execute(this.sql, clean(params)));
  }

  async run(...params: Param[]): Promise<{ changes: number; lastInsertRowid: number }> {
    const result = await this.database.execute(this.sql, clean(params));
    return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid ?? 0) };
  }
}

export class Database {
  /**
   * @param executor the connection, or an open transaction
   * @param ready    finished once migrations and first-run setup are done; every query waits for it
   */
  constructor(
    private readonly executor: Executor,
    private readonly ready: Promise<void> | null = null,
    private readonly inTransaction = false,
  ) {}

  static open(url: string, authToken?: string): Client {
    return createClient({ url, authToken, intMode: 'number' });
  }

  async execute(sql: string, args: InValue[] = []): Promise<ResultSet> {
    if (this.ready) await this.ready;
    return this.executor.execute({ sql, args });
  }

  /** Runs several statements separated by semicolons (no parameters). */
  async exec(sql: string): Promise<void> {
    if (this.ready) await this.ready;
    await this.executor.executeMultiple(sql);
  }

  prepare(sql: string): Statement {
    return new Statement(this, sql);
  }

  /**
   * Runs `work` in one write transaction: everything is saved together, or
   * nothing is. Queries inside must use the `tx` it is given.
   */
  async transaction<T>(work: (tx: Database) => Promise<T>): Promise<T> {
    if (this.inTransaction) return work(this);
    if (this.ready) await this.ready;
    const client = this.executor as Client;
    const tx = await client.transaction('write');
    try {
      const result = await work(new Database(tx, null, true));
      await tx.commit();
      return result;
    } catch (error) {
      await tx.rollback().catch(() => undefined);
      throw error;
    } finally {
      tx.close();
    }
  }
}
