import "server-only";
import { backendEnabled } from "@/lib/backend-mode";
import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient } from "pg";
import type { SQLInputValue } from "node:sqlite";
import { getDb as sqlite } from "./sqlite";
export type { DbRow } from "./sqlite";
export const isMemoryDb = () => false;
const postgres = () =>
  /^postgres(?:ql)?:\/\//.test(process.env.DATABASE_URL || "");
let pool: Pool | undefined;
const context = new AsyncLocalStorage<PoolClient | "sqlite">();
let queue = Promise.resolve();
async function serialized<T>(fn: () => Promise<T>) {
  const prev = queue;
  let release!: () => void;
  queue = new Promise<void>((r) => (release = r));
  await prev;
  try {
    return await fn();
  } finally {
    release();
  }
}
function pgPool() {
  if (
    process.env.VERCEL &&
    new URL(process.env.DATABASE_URL!).searchParams.get("sslmode") !==
      "verify-full"
  )
    throw Error("PostgreSQL must use verified TLS.");
  if (pool) return pool;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
  });
  // A disconnected idle client must not terminate the server.
  pool.on("error", () => console.warn("An idle PostgreSQL connection closed."));
  return pool;
}
function requireStorage() {
  if (!backendEnabled()) throw Error("The corporate backend is unavailable.");
}
async function query(
  sql: string,
  args: SQLInputValue[],
  method: "get" | "all" | "run",
) {
  requireStorage();
  if (!postgres()) {
    const op = async () =>
      sqlite()
        .prepare(sql)
        [method](...args);
    return context.getStore() === "sqlite" ? op() : serialized(op);
  }
  const scoped = context.getStore();
  const client = scoped && scoped !== "sqlite" ? scoped : pgPool();
  let i = 0;
  const res = await client.query(
    sql.replace(/\?/g, () => "$" + ++i),
    args,
  );
  for (const f of res.fields.filter((f) => f.dataTypeID === 20)) {
    for (const row of res.rows) {
      if (row[f.name] != null) {
        const n = Number(row[f.name]);
        if (!Number.isSafeInteger(n)) throw Error("Integer out of range");
        row[f.name] = n;
      }
    }
  }
  if (method === "run") return { changes: res.rowCount || 0 };
  return method === "all" ? res.rows : res.rows[0];
}
export function getDb() {
  return {
    prepare(sql: string) {
      return {
        get: (...args: SQLInputValue[]) =>
          query(sql, args, "get") as Promise<
            Record<string, SQLInputValue> | undefined
          >,
        all: (...args: SQLInputValue[]) =>
          query(sql, args, "all") as Promise<Record<string, SQLInputValue>[]>,
        run: (...args: SQLInputValue[]) =>
          query(sql, args, "run") as Promise<{ changes: number }>,
      };
    },
  };
}
export async function transaction<T>(fn: () => Promise<T>): Promise<T> {
  requireStorage();
  if (!postgres())
    return serialized(() =>
      context.run("sqlite", async () => {
        const db = sqlite();
        db.exec("BEGIN IMMEDIATE");
        try {
          const result = await fn();
          db.exec("COMMIT");
          return result;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      }),
    );
  const client = await pgPool().connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
    const result = await context.run(client, fn);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
