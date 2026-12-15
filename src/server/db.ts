import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getEnv } from "@/server/env";

const SCHEMA_VERSION = 1;
let dbInstance: Database.Database | null = null;

function resolveSchemaPath(): string {
  const candidates = [
    path.join(process.cwd(), "src", "server", "schema.sql"),
    path.join(process.cwd(), "dist", "schema.sql"),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error("schema.sql not found");
}

function migrate(db: Database.Database): void {
  const version = db.pragma("user_version", { simple: true }) as number;
  if (version === SCHEMA_VERSION) {
    return;
  }

  db.exec("DROP TABLE IF EXISTS done;");
  db.exec("DROP TABLE IF EXISTS player;");
  db.exec("DROP TABLE IF EXISTS game;");

  const schemaSql = fs.readFileSync(resolveSchemaPath(), "utf8");
  db.exec(schemaSql);
  db.pragma(`user_version = ${SCHEMA_VERSION}`);
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const env = getEnv();
  dbInstance = new Database(env.DATABASE_PATH);
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("synchronous = NORMAL");
  dbInstance.pragma("foreign_keys = ON");
  dbInstance.pragma("busy_timeout = 5000");
  migrate(dbInstance);

  return dbInstance;
}
