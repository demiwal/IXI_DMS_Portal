import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { getDocumentPermissions } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { queueAdminNotifications, queueEmailNotification } from "@/lib/email";
import { createRawShareToken, hashShareToken } from "@/lib/share-token";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canShare) return fail("PERMISSION_DENIED", "Share permission required", 403);
  const input = await request.json();
  const rawToken = createRawShareToken();
  const supabase = createClient();
  const { data, error } = await supabase.from("document_shares").insert({
    document_id: params.id,
    shared_by: profile.id,
    shared_with_user_id: input.shared_with_user_id || null,
    shared_with_name: input.shared_with_name || null,
    shared_with_email: input.shared_with_email || null,
    shared_with_mobile: input.shared_with_mobile || null,
    share_method: input.share_method || "copy_link",
    shared_location: input.shared_location || null,
    share_token_hash: hashShareToken(rawToken),
    token_hint: rawToken.slice(0, 6),
    can_view: true,
    can_download: Boolean(input.can_download),
    can_print: Boolean(input.can_print),
    can_edit: Boolean(input.can_edit),
    can_delete: Boolean(input.can_delete),
    can_share: Boolean(input.can_share),
    purpose: input.purpose || null,
    requirement_notes: input.requirement_notes || null,
    expires_at: input.expires_at || null
  }).select("*").single();
  if (error) return fail("SHARE_CREATE_FAILED", error.message, 400);
  const audit = await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "document_shared", document_id: params.id, share_id: data.id, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  if (input.shared_with_email) {
    await queueEmailNotification({ notification_type: "share", recipient_email: input.shared_with_email, document_id: params.id, share_id: data.id, audit_log_id: (audit as any)?.id, subject: "A document was shared with you" });
  }
  await queueAdminNotifications({
    notification_type: "share",
    document_id: params.id,
    share_id: data.id,
    audit_log_id: (audit as any)?.id,
    subject: "Document shared",
    payload: {
      shared_by: profile.id,
      shared_by_email: profile.email,
      share_method: input.share_method || "copy_link",
      shared_with_email: input.shared_with_email || null,
      shared_with_mobile: input.shared_with_mobile || null,
      purpose: input.purpose || null
    }
  });
  return ok({ shareId: data.id, shareUrl: `${siteUrl}/share/${rawToken}`, expiresAt: data.expires_at });
}
