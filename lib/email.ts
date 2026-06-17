import { createAdminClient } from "@/lib/supabase/admin";

export async function queueEmailNotification(input: {
  notification_type: "upload" | "download" | "print" | "share" | "delete" | "admin_request" | "role_change" | "password_reset" | "password_changed" | "login_alert" | "security_alert" | "export" | "settings";
  recipient_email: string;
  subject: string;
  recipient_user_id?: string | null;
  document_id?: string | null;
  document_file_id?: string | null;
  share_id?: string | null;
  audit_log_id?: string | null;
  template_key?: string | null;
  payload?: Record<string, unknown>;
}) {
  const admin = createAdminClient();
  return admin.from("email_notifications").insert({
    notification_type: input.notification_type,
    delivery_status: "pending",
    recipient_email: input.recipient_email,
    recipient_user_id: input.recipient_user_id ?? null,
    document_id: input.document_id ?? null,
    document_file_id: input.document_file_id ?? null,
    share_id: input.share_id ?? null,
    audit_log_id: input.audit_log_id ?? null,
    subject: input.subject,
    template_key: input.template_key ?? null,
    payload: input.payload ?? {}
  });
}

export async function queueAdminNotifications(input: Omit<Parameters<typeof queueEmailNotification>[0], "recipient_email" | "recipient_user_id">) {
  const admin = createAdminClient();
  const { data: recipients } = await admin
    .from("profiles")
    .select("id,email")
    .in("role", ["superadmin", "admin"])
    .eq("status", "active");

  if (!recipients?.length) return;

  await Promise.all(
    recipients
      .filter((recipient) => recipient.email)
      .map((recipient) =>
        queueEmailNotification({
          ...input,
          recipient_email: recipient.email,
          recipient_user_id: recipient.id
        })
      )
  );
}
