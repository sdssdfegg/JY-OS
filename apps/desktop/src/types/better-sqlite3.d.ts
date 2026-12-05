/**
 * Local ambient declaration for better-sqlite3 13.2.0.
 * Task book allows ONLY better-sqlite3 and zod as new dependencies; adding
 * @types/better-sqlite3 would be a third dependency, so we declare locally.
 */
declare module 'better-sqlite3' {
  export interface RunResult { changes: number; lastInsertRowid: number | bigint }
  export interface Statement {
    run(...params: unknown[]): RunResult;
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Array<Record<string, unknown>>;
  }
  export interface Transaction { (): unknown }
  export interface Database {
    pragma(source: string, options?: { simple?: boolean }): Array<Record<string, unknown>>;
    exec(sql: string): Database;
    prepare(sql: string): Statement;
    transaction(fn: (...args: unknown[]) => unknown): Transaction;
    backup(destination: string, options?: unknown): Promise<void>;
    close(): void;
  }
  const Database: { new (filename: string, options?: { readonly?: boolean; fileMustExist?: boolean }): Database };
  export default Database;
}
