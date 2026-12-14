import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';

/**
 * A thin layer over Node's built-in SQLite driver (node:sqlite), so the app
 * needs no native package to compile on install, on Windows, macOS or Linux.
 * Rows come back as plain objects, ready to hand to React.
 */

type Param = SQLInputValue | boolean;

const plain = <T>(row: unknown): T => (row && typeof row === 'object' ? ({ ...(row as object) } as T) : (row as T));
const clean = (params: Param[]) => params.map((value) => (typeof value === 'boolean' ? Number(value) : value)) as SQLInputValue[];

export class Statement {
  constructor(private readonly statement: StatementSync) {}

  get<T = unknown>(...params: Param[]): T | undefined {
    const row = this.statement.get(...clean(params));
    return row === undefined ? undefined : plain<T>(row);
  }

  all<T = unknown>(...params: Param[]): T[] {
    return this.statement.all(...clean(params)).map((row) => plain<T>(row));
  }

  run(...params: Param[]): { changes: number; lastInsertRowid: number } {
    const result = this.statement.run(...clean(params));
    return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
  }
}

export class Database {
  private readonly raw: DatabaseSync;
  private readonly cache = new Map<string, Statement>();
  private depth = 0;

  constructor(path: string) {
    this.raw = new DatabaseSync(path);
  }

  exec(sql: string) {
    this.raw.exec(sql);
  }

  prepare(sql: string): Statement {
    let statement = this.cache.get(sql);
    if (!statement) {
      statement = new Statement(this.raw.prepare(sql));
      this.cache.set(sql, statement);
    }
    return statement;
  }

  /** PRAGMA helper: returns the first column of the first row. */
  pragma(text: string): unknown {
    const row = this.raw.prepare(`PRAGMA ${text}`).get() as Record<string, unknown> | undefined;
    return row ? Object.values(row)[0] : undefined;
  }

  /** Wraps `work` in a transaction; nested calls become savepoints. Call the result to run it. */
  transaction<T>(work: () => T): () => T {
    return () => {
      const savepoint = `sp${this.depth}`;
      this.raw.exec(this.depth === 0 ? 'BEGIN IMMEDIATE' : `SAVEPOINT ${savepoint}`);
      this.depth++;
      try {
        const result = work();
        this.depth--;
        this.raw.exec(this.depth === 0 ? 'COMMIT' : `RELEASE ${savepoint}`);
        return result;
      } catch (error) {
        this.depth--;
        this.raw.exec(this.depth === 0 ? 'ROLLBACK' : `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}`);
        throw error;
      }
    };
  }
}
