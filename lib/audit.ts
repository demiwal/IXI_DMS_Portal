import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/types";

export type AuditAction =
  | "login"
  | "failed_login"
  | "logout"
  | "admin_request_created"
  | "admin_request_approved"
  | "admin_request_rejected"
  | "document_uploaded"
  | "document_updated"
  | "document_deleted"
  | "document_viewed"
  | "document_downloaded"
  | "document_printed"
  | "document_shared"
  | "visibility_changed"
  | "file_replaced"
  | "role_changed"
  | "password_set"
  | "password_changed"
  | "password_reset_requested"
  | "password_reset_completed"
  | "password_login"
  | "otp_login"
  | "account_locked"
  | "settings_updated"
  | "export_requested"
  | "export_downloaded"
  | "export_failed"
  | "security_alert";

export async function createAuditLog(input: {
  actor_user_id?: string | null;
  actor_role?: AppRole | null;
  action: AuditAction;
  document_id?: string | null;
  document_file_id?: string | null;
  share_id?: string | null;
  export_job_id?: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("audit_logs")
    .insert({
      actor_user_id: input.actor_user_id ?? null,
      actor_role: input.actor_role ?? null,
      action: input.action,
      document_id: input.document_id ?? null,
      document_file_id: input.document_file_id ?? null,
      share_id: input.share_id ?? null,
      export_job_id: input.export_job_id ?? null,
      ip_address: input.ip_address ?? null,
      user_agent: input.user_agent ?? null,
      metadata: input.metadata ?? {}
    })
    .select("*")
    .single();
  return data;
}
