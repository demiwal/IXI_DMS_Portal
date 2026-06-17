import mysql from "mysql2/promise";
import { requiredEnv } from "@/lib/env";

let pool: mysql.Pool | null = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      uri: requiredEnv("DATABASE_URL"),
      connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
      dateStrings: true,
      supportBigNumbers: true
    });
  }
  return pool;
}

export async function sql<T = any>(query: string, params: any[] = []) {
  const [rows] = await getPool().execute(query, params);
  return rows as T[];
}

export async function one<T = any>(query: string, params: any[] = []) {
  const rows = await sql<T>(query, params);
  return rows[0] ?? null;
}

export async function exec(query: string, params: any[] = []) {
  const [result] = await getPool().execute(query, params);
  return result as mysql.ResultSetHeader;
}

export function toDbValue(value: any) {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 19).replace("T", " ");
  if (Array.isArray(value) || (value && typeof value === "object")) return JSON.stringify(value);
  if (typeof value === "boolean") return value ? 1 : 0;
  return value;
}

export function fromDbRow(row: any) {
  if (!row) return row;
  const jsonFields = new Set(["tags", "metadata", "payload", "value", "requested_scope"]);
  const boolFields = new Set([
    "is_active", "profile_completed", "can_download", "can_print", "is_sensitive",
    "is_deleted", "is_upload_complete", "is_current", "can_view", "can_edit",
    "can_delete", "can_share", "include_files", "include_metadata_index", "include_audit_summary",
    "is_public", "has_password", "must_change_password"
  ]);
  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(row)) {
    if (jsonFields.has(key) && typeof value === "string") {
      try {
        out[key] = JSON.parse(value);
      } catch {
        out[key] = value;
      }
    } else if (boolFields.has(key)) {
      out[key] = Boolean(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}
