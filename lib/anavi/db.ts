import postgres, { type Sql, type TransactionSql } from "postgres";
import { supabaseCA } from "./supabase-ca";

export const edition = "2026-2027";
export const databaseEnabled = Boolean(process.env.DATABASE_URL);
export type Database = Sql | TransactionSql;

let client: Sql | undefined;

export function connect(url: string) {
  return postgres(url, {
    ssl: { ca: supabaseCA },
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta configurar DATABASE_URL.");
  return client ??= connect(url);
}
