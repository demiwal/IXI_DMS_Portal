import { createClient } from "@/lib/supabase/server";
import { createSignedFileUrl } from "@/lib/storage";
import { getDocumentPermissions } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { queueAdminNotifications } from "@/lib/email";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";
import type { FilePurpose } from "@/lib/types";

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const { purpose } = await request.json() as { purpose: FilePurpose };
  const perms = await getDocumentPermissions(params.id);
  if (purpose === "view" && !perms.canView) return fail("PERMISSION_DENIED", "View not allowed", 403);
  if (purpose === "download" && !perms.canDownload) return fail("DOWNLOAD_NOT_ALLOWED", "Download is not enabled for this document", 403);
  if (purpose === "print" && !perms.canPrint) return fail("PRINT_NOT_ALLOWED", "Print is not enabled for this document", 403);
  const supabase = createClient();
  const { data: file } = await supabase.from("document_files").select("*").eq("document_id", params.id).eq("is_current", true).eq("is_deleted", false).single();
  if (!file) return fail("NOT_FOUND", "No file attached", 404);
  const signedUrl = await createSignedFileUrl(file.storage_object_path, 120);
  const action = purpose === "download" ? "document_downloaded" : purpose === "print" ? "document_printed" : "document_viewed";
  const audit = await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action, document_id: params.id, document_file_id: file.id, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  const { data: doc } = await supabase.from("documents").select("is_sensitive,title").eq("id", params.id).single();
  if ((purpose === "download" || purpose === "print") && doc?.is_sensitive) {
    await queueAdminNotifications({
      notification_type: purpose,
      document_id: params.id,
      document_file_id: file.id,
      audit_log_id: (audit as any)?.id,
      subject: `Sensitive document ${purpose}: ${doc.title}`,
      payload: { actor_user_id: profile.id, actor_email: profile.email }
    });
  }
  return ok({ signedUrl, expiresIn: 120 });
}
