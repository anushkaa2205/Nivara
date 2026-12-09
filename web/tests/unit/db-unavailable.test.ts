/**
 * Database connection failures (9 Dec 2026): the error a page sees is a plain one React can send to the browser
 * (no `cause`, no connection string), and a failed PII connection is dropped so the next request tries again.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const conns: { asPromise: () => Promise<unknown>; close: () => Promise<void>; ok: boolean }[] = [];
let failNext = 0;

vi.mock("@/lib/env", () => ({
  env: () => ({ MONGODB_PII_URI: "mongodb+srv://user:secret@example.invalid/x", MONGODB_PII_DB: "nhaa_pii_test", NODE_ENV: "test" }),
}));
vi.mock("mongoose", async (orig) => {
  const real = (await orig()) as typeof import("mongoose");
  const createConnection = () => {
    const ok = failNext-- <= 0;
    const err = Object.assign(new Error("Could not connect to any servers"), { name: "MongooseServerSelectionError", cause: new (class Topology {})() });
    const conn = { ok, asPromise: () => (ok ? Promise.resolve(conn) : Promise.reject(err)), close: vi.fn(async () => undefined) };
    conns.push(conn);
    return conn;
  };
  return { ...real, default: { ...real.default, createConnection }, createConnection };
});

import { DatabaseUnavailable } from "@/lib/db-unavailable";
import { piiConnection, piiDb } from "@/lib/pii-db";

beforeEach(() => {
  conns.length = 0;
  (globalThis as { _piiConn?: unknown })._piiConn = undefined;
});

describe("DatabaseUnavailable", () => {
  it("keeps only the original error's name: no cause, no message text, no connection string", () => {
    const original = Object.assign(new Error("mongodb+srv://user:secret@host failed"), { name: "MongooseServerSelectionError", cause: {} });
    const e = new DatabaseUnavailable("assessment", original);
    expect(e.name).toBe("DatabaseUnavailable");
    expect(e.code).toBe("DATABASE_UNAVAILABLE");
    expect("cause" in e).toBe(false);
    expect(e.message).toContain("MongooseServerSelectionError");
    expect(e.message).not.toContain("secret");
  });
});

describe("piiDb", () => {
  it("throws DatabaseUnavailable and drops the failed connection, so the next call connects again", async () => {
    failNext = 1;
    await expect(piiDb()).rejects.toBeInstanceOf(DatabaseUnavailable);
    expect(conns).toHaveLength(1);
    expect(conns[0]!.close).toHaveBeenCalled();

    const conn = await piiDb();
    expect(conns).toHaveLength(2);
    expect(conn).toBe(conns[1]);
    expect(piiConnection()).toBe(conns[1]); // the models now find the working connection
  });

  it("keeps a working connection", async () => {
    failNext = 0;
    await piiDb();
    await piiDb();
    expect(conns).toHaveLength(1);
  });
});
