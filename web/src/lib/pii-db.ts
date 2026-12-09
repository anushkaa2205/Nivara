/**
 * Separate connection for the PII vault `nhaa_pii` (NFR-PRI-03, DATABASE.md §8.2).
 * Only `subject_identities` lives here, with its own credentials
 * (`MONGODB_PII_URI`). Nothing else may use this connection.
 */
import mongoose, { type Connection } from "mongoose";
import { DatabaseUnavailable } from "@/lib/db-unavailable";
import { env } from "@/lib/env";

/** The default name; the connection uses env().MONGODB_PII_DB. */
export const PII_DB_NAME = "nhaa_pii";

const g = globalThis as unknown as { _piiConn?: Connection };

/** Returns the (lazily created) PII connection. Models can be registered before it opens. */
export function piiConnection(): Connection {
  g._piiConn ??= mongoose.createConnection(env().MONGODB_PII_URI, {
    dbName: env().MONGODB_PII_DB,
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5_000,
    autoIndex: env().NODE_ENV !== "production",
  });
  return g._piiConn;
}

/**
 * Resolves once the PII connection is open. If the first connect fails (a network drop, an IP not on the Atlas
 * access list), the failed connection is dropped so the next request tries again; before 9 Dec 2026 it stayed
 * cached and every request failed until the server was restarted. The models look the connection up on each call,
 * so they move to the new one by themselves.
 */
export async function piiDb(): Promise<Connection> {
  const conn = piiConnection();
  try {
    return await conn.asPromise();
  } catch (err) {
    if (g._piiConn === conn) {
      g._piiConn = undefined;
      void conn.close().catch(() => undefined);
    }
    throw new DatabaseUnavailable("pii", err);
  }
}
