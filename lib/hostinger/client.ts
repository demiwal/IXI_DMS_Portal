import crypto from "crypto";
import { exec, fromDbRow, one, sql, toDbValue } from "@/lib/hostinger/db";
import { getSessionProfile, sendOtp, signOut, verifyOtp, verifyPasswordLogin } from "@/lib/hostinger/auth";

type Condition = { column: string; op: "=" | "in" | "like"; value: any };

function columnsFromPayload(payload: Record<string, any>) {
  const entries = Object.entries(payload).filter(([, value]) => value !== undefined);
  return {
    keys: entries.map(([key]) => key),
    values: entries.map(([, value]) => toDbValue(value))
  };
}

function normalizeTable(table: string) {
  return table;
}

async function enrichRows(table: string, rows: any[], selectSpec?: string) {
  const normalized = rows.map(fromDbRow);
  if (!normalized.length) return normalized;

  if (table === "audit_logs_display") {
    return normalized.map((row: any) => ({ ...row, timestamp_ist: row.timestamp_ist || row.created_at }));
  }

  if (table === "documents" && selectSpec?.includes("document_")) {
    for (const row of normalized as any[]) {
      if (row.node_id) row.document_nodes = await one("select name from document_nodes where id = ?", [row.node_id]);
      if (row.document_type_id) row.document_types = await one("select name from document_types where id = ?", [row.document_type_id]);
      if (row.document_status_id) row.document_statuses = await one("select name from document_statuses where id = ?", [row.document_status_id]);
    }
  }

  if (table === "document_shares" && selectSpec?.includes("documents")) {
    for (const row of normalized as any[]) {
      row.documents = await one("select * from documents where id = ?", [row.document_id]);
    }
  }

  if (table === "admin_requests" && selectSpec?.includes("profiles")) {
    for (const row of normalized as any[]) {
      row.profiles = await one("select full_name,email,mobile,role from profiles where id = ?", [row.user_id]);
    }
  }

  return normalized;
}

export class HostingerQuery {
  private action: "select" | "insert" | "update" | "delete" = "select";
  private selectSpec = "*";
  private countMode = false;
  private headMode = false;
  private payload: any;
  private conditions: Condition[] = [];
  private orderBy: { column: string; ascending: boolean } | null = null;
  private rowLimit: number | null = null;
  private singleMode: "single" | "maybeSingle" | null = null;

  constructor(private table: string) {}

  select(spec = "*", options?: { count?: string; head?: boolean }) {
    if (!this.payload && this.action !== "delete") this.action = "select";
    this.selectSpec = spec;
    this.countMode = Boolean(options?.count);
    this.headMode = Boolean(options?.head);
    return this;
  }

  insert(payload: any) {
    this.action = "insert";
    this.payload = Array.isArray(payload) ? payload[0] : payload;
    return this;
  }

  update(payload: any) {
    this.action = "update";
    this.payload = payload;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  eq(column: string, value: any) {
    this.conditions.push({ column, op: "=", value });
    return this;
  }

  is(column: string, value: any) {
    this.conditions.push({ column, op: "=", value });
    return this;
  }

  in(column: string, value: any[]) {
    this.conditions.push({ column, op: "in", value });
    return this;
  }

  textSearch(_: string, value: string, _options?: Record<string, unknown>) {
    this.conditions.push({ column: "search", op: "like", value });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderBy = { column, ascending: options?.ascending !== false };
    return this;
  }

  limit(value: number) {
    this.rowLimit = value;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private whereSql() {
    const parts: string[] = [];
    const params: any[] = [];
    for (const condition of this.conditions) {
      if (condition.op === "in") {
        const placeholders = condition.value.map(() => "?").join(",");
        parts.push(`\`${condition.column}\` in (${placeholders})`);
        params.push(...condition.value);
      } else if (condition.op === "like") {
        parts.push("(title like ? or description like ? or related_person_company like ? or state like ? or district like ? or tehsil like ? or village like ? or reference_no like ? or tags like ?)");
        const like = `%${condition.value}%`;
        params.push(like, like, like, like, like, like, like, like, like);
      } else {
        if (condition.value === null) {
          parts.push(`\`${condition.column}\` is null`);
        } else {
          parts.push(`\`${condition.column}\` = ?`);
          params.push(toDbValue(condition.value));
        }
      }
    }
    return { clause: parts.length ? ` where ${parts.join(" and ")}` : "", params };
  }

  async execute() {
    try {
      const table = normalizeTable(this.table);
      if (this.action === "insert") {
        const row = { id: this.payload.id || crypto.randomUUID(), ...this.payload };
        const { keys, values } = columnsFromPayload(row);
        await exec(`insert into \`${table}\` (${keys.map((k) => `\`${k}\``).join(",")}) values (${keys.map(() => "?").join(",")})`, values);
        const data = await one(`select * from \`${table}\` where id = ?`, [row.id]);
        return { data: this.singleMode ? fromDbRow(data) : [fromDbRow(data)], error: null };
      }

      let { clause, params } = this.whereSql();
      if (this.action === "select" && table === "documents") {
        const profile = await getSessionProfile();
        if (!profile) {
          clause = clause ? `${clause} and 1 = 0` : " where 1 = 0";
        } else {
          clause = clause ? `${clause} and can_view_document(?, id) = 1` : " where can_view_document(?, id) = 1";
          params = [...params, profile.id];
        }
      }
      if (this.action === "update") {
        const { keys, values } = columnsFromPayload({ ...this.payload, updated_at: new Date() });
        await exec(`update \`${table}\` set ${keys.map((k) => `\`${k}\` = ?`).join(", ")}${clause}`, [...values, ...params]);
        const data = await one(`select * from \`${table}\`${clause} limit 1`, params);
        return { data: this.singleMode ? fromDbRow(data) : data ? [fromDbRow(data)] : [], error: null };
      }

      if (this.action === "delete") {
        await exec(`delete from \`${table}\`${clause}`, params);
        return { data: null, error: null };
      }

      if (this.countMode) {
        const result = await one<{ total: number }>(`select count(*) as total from \`${table}\`${clause}`, params);
        return { data: this.headMode ? null : [], count: Number(result?.total || 0), error: null };
      }

      const order = this.orderBy ? ` order by \`${this.orderBy.column}\` ${this.orderBy.ascending ? "asc" : "desc"}` : "";
      const limit = this.rowLimit ? ` limit ${Number(this.rowLimit)}` : "";
      const rows = await sql(`select * from \`${table}\`${clause}${order}${limit}`, params);
      const data = await enrichRows(this.table, rows, this.selectSpec);
      const finalData = this.singleMode ? (data[0] ?? null) : data;
      return { data: finalData, error: null };
    } catch (error) {
      return { data: null, error: { message: error instanceof Error ? error.message : "Database request failed" } };
    }
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ) {
    return this.execute().then(onfulfilled, onrejected);
  }
}

export class HostingerClient {
  auth = {
    getUser: async () => {
      try {
        const profile = await getSessionProfile();
        return { data: { user: profile ? { id: profile.id, email: profile.email } : null }, error: null };
      } catch (error) {
        return { data: { user: null }, error: { message: error instanceof Error ? error.message : "Session lookup failed" } };
      }
    },
    signInWithOtp: async ({ email }: { email: string; options?: { shouldCreateUser?: boolean } }) => {
      try {
        await sendOtp(email);
        return { data: {}, error: null };
      } catch (error) {
        return { data: null, error: { message: error instanceof Error ? error.message : "Unable to send OTP" } };
      }
    },
    verifyOtp: async ({ email, token }: { email: string; token: string; type?: string }) => {
      try {
        const profile = await verifyOtp(email, token);
        return { data: { user: { id: profile.id, email: profile.email } }, error: null };
      } catch (error) {
        return { data: { user: null }, error: { message: error instanceof Error ? error.message : "Invalid OTP" } };
      }
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      try {
        const profile = await verifyPasswordLogin(email, password);
        return { data: { user: { id: profile.id, email: profile.email } }, error: null };
      } catch (error) {
        return { data: { user: null }, error: { message: error instanceof Error ? error.message : "Invalid login" } };
      }
    },
    signOut: async () => {
      await signOut();
      return { error: null };
    }
  };

  from(table: string) {
    return new HostingerQuery(table);
  }

  storage = {
    from: () => ({
      createSignedUrl: async (path: string, expiresIn = 120) => {
        const { createSignedFileUrl } = await import("@/lib/storage");
        return { data: { signedUrl: await createSignedFileUrl(path, expiresIn) }, error: null };
      }
    })
  };

  async rpc(name: string, args: Record<string, any>) {
    return { data: await this.runRpc(name, args), error: null };
  }

  private async runRpc(name: string, args: Record<string, any>) {
    const docId = args.p_document_id;
    const userId = args.p_user_id || args.user_id || (await getSessionProfile())?.id;
    if (!userId) return false;
    const allowedFunctions = new Set([
      "can_view_document",
      "can_download_document",
      "can_print_document",
      "can_edit_document",
      "can_delete_document",
      "can_share_document"
    ]);
    if (allowedFunctions.has(name)) {
      const row = await one<{ allowed: number }>(`select ${name}(?, ?) as allowed`, [userId, docId]);
      return Boolean(row?.allowed);
    }
    if (name === "can_password_login") {
      const row = await one<{ allowed: number }>("select can_password_login(?) as allowed", [userId]);
      return Boolean(row?.allowed);
    }
    return false;
  }
}
