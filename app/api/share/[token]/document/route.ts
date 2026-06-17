import { createAdminClient } from "@/lib/supabase/admin";
import { hashShareToken } from "@/lib/share-token";
import { fail, ok } from "@/lib/http";
import { createSignedFileUrl } from "@/lib/storage";
import { createAuditLog } from "@/lib/audit";
import { queueAdminNotifications } from "@/lib/email";
import type { FilePurpose } from "@/lib/types";

export async function GET(_: Request, { params }: { params: { token: string } }) {
  const admin = createAdminClient();
  const { data } = await admin.from("document_shares").select("*, documents(*)").eq("share_token_hash", hashShareToken(params.token)).maybeSingle();
  if (!data || data.revoked_at) return fail("PERMISSION_DENIED", "This link is not active", 403);
  return ok({ document: data.documents, permissions: { canView: data.can_view, canDownload: data.can_download, canPrint: data.can_print } });
}

export async function POST(request: Request, { params }: { params: { token: string } }) {
  const { purpose } = await request.json() as { purpose: FilePurpose };
  const admin = createAdminClient();
  const { data: share } = await admin
    .from("document_shares")
    .select("*, documents(id,title,is_sensitive,is_upload_complete)")
    .eq("share_token_hash", hashShareToken(params.token))
    .maybeSingle();

  if (!share || share.revoked_at) return fail("SHARE_REVOKED", "This share link is not active", 404);
  if (share.expires_at && new Date(share.expires_at) < new Date()) return fail("SHARE_EXPIRED", "This share link has expired", 410);
  if (!share.can_view || !share.documents?.is_upload_complete) return fail("PERMISSION_DENIED", "View not allowed", 403);
  if (purpose === "download" && !share.can_download) return fail("DOWNLOAD_NOT_ALLOWED", "Download is not allowed for this link", 403);
  if (purpose === "print" && !share.can_print) return fail("PRINT_NOT_ALLOWED", "Print is not allowed for this link", 403);

  const { data: file } = await admin
    .from("document_files")
    .select("*")
    .eq("document_id", share.document_id)
    .eq("is_current", true)
    .eq("is_deleted", false)
    .maybeSingle();
  if (!file) return fail("NOT_FOUND", "No file attached", 404);

  const signedUrl = await createSignedFileUrl(file.storage_object_path, 120);
  const action = purpose === "download" ? "document_downloaded" : purpose === "print" ? "document_printed" : "document_viewed";
  const audit = await createAuditLog({
    action,
    document_id: share.document_id,
    document_file_id: file.id,
    share_id: share.id,
    metadata: {
      share_method: share.share_method,
      shared_with_email: share.shared_with_email,
      shared_with_mobile: share.shared_with_mobile
    }
  });

  const update: Record<string, unknown> = { last_accessed_at: new Date().toISOString() };
  if (purpose === "view") {
    update.opened_count = Number(share.opened_count || 0) + 1;
    update.last_opened_at = new Date().toISOString();
  }
  if (purpose === "download") update.downloaded_count = Number(share.downloaded_count || 0) + 1;
  if (purpose === "print") update.printed_count = Number(share.printed_count || 0) + 1;
  await admin.from("document_shares").update(update).eq("id", share.id);

  if ((purpose === "download" || purpose === "print") && share.documents?.is_sensitive) {
    await queueAdminNotifications({
      notification_type: purpose,
      document_id: share.document_id,
      document_file_id: file.id,
      share_id: share.id,
      audit_log_id: (audit as any)?.id,
      subject: `Sensitive shared document ${purpose}: ${share.documents.title}`,
      payload: { shared_with_email: share.shared_with_email, shared_with_mobile: share.shared_with_mobile }
    });
  }

  return ok({ signedUrl, expiresIn: 120 });
}
