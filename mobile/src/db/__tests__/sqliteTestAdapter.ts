import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { SQLiteBindValue, SQLiteExecutor, SQLiteRunResult } from '../types';

function toNodeParams(params: SQLiteBindValue[]): SQLInputValue[] {
  return params.map((param) => {
    if (typeof param === 'boolean') {
      return param ? 1 : 0;
    }
    return param;
  });
}

export class NodeSqliteTestAdapter implements SQLiteExecutor {
  public readonly raw: DatabaseSync;

  constructor(location = ':memory:') {
    this.raw = new DatabaseSync(location);
  }

  async execAsync(source: string): Promise<void> {
    this.raw.exec(source);
  }

  async runAsync(source: string, ...params: SQLiteBindValue[]): Promise<SQLiteRunResult> {
    const stmt = this.raw.prepare(source);
    const result = stmt.run(...toNodeParams(params));
    return {
      changes: Number(result.changes),
      lastInsertRowId: Number(result.lastInsertRowid),
    };
  }

  async getFirstAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T | null> {
    const stmt = this.raw.prepare(source);
    const row = stmt.get(...toNodeParams(params));
    return (row as T | undefined) ?? null;
  }

  async getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]> {
    const stmt = this.raw.prepare(source);
    return stmt.all(...toNodeParams(params)) as T[];
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.raw.exec('BEGIN');
    try {
      await task();
      this.raw.exec('COMMIT');
    } catch (error) {
      try {
        this.raw.exec('ROLLBACK');
      } catch {
        // Ignore if SQLite already auto-rolled back the transaction.
      }
      throw error;
    }
  }

  close(): void {
    this.raw.close();
  }
}

export function createTestDatabase(location = ':memory:'): NodeSqliteTestAdapter {
  return new NodeSqliteTestAdapter(location);
}
