import { createClient } from "@/lib/supabase/server";
import { fileExists } from "@/lib/storage";
import { createAuditLog } from "@/lib/audit";
import { queueAdminNotifications } from "@/lib/email";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function POST(request: Request) {
  const profile = await requireProfile();
  const { documentId, fileId, storagePath } = await request.json();
  const exists = await fileExists(storagePath);
  if (!exists) return fail("UPLOAD_FAILED", "Uploaded file was not found in private storage", 400);
  const supabase = createClient();
  const { data: fileRow } = await supabase
    .from("document_files")
    .select("id")
    .eq("id", fileId)
    .eq("document_id", documentId)
    .eq("storage_object_path", storagePath)
    .maybeSingle();
  if (!fileRow) return fail("FILE_ROW_NOT_FOUND", "Upload record does not match this document", 404);
  let update = supabase.from("documents").update({ is_upload_complete: true }).eq("id", documentId);
  if (profile.role !== "superadmin") update = update.eq("uploaded_by", profile.id);
  const { data: updatedDoc, error } = await update.select("id").maybeSingle();
  if (error) return fail("UPLOAD_COMPLETE_FAILED", error.message, 400);
  if (!updatedDoc) return fail("PERMISSION_DENIED", "You cannot complete this upload", 403);
  await supabase.from("document_files").update({ is_current: true }).eq("id", fileId);
  const audit = await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "document_uploaded", document_id: documentId, document_file_id: fileId, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  await queueAdminNotifications({
    notification_type: "upload",
    document_id: documentId,
    document_file_id: fileId,
    audit_log_id: (audit as any)?.id,
    subject: "Document uploaded",
    payload: { uploaded_by: profile.id, uploaded_by_email: profile.email }
  });
  return ok({ documentId });
}
