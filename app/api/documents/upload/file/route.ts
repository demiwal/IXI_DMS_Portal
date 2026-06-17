import { fail, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";
import { savePrivateFile } from "@/lib/storage";
import { exec, one } from "@/lib/hostinger/db";

export async function POST(request: Request) {
  const profile = await requireProfile();
  if (profile.role === "user") return fail("PERMISSION_DENIED", "Only Admin/Superadmin can upload", 403);
  const form = await request.formData();
  const file = form.get("file");
  const storagePath = String(form.get("storagePath") || "");
  if (!(file instanceof File) || !file.size) return fail("VALIDATION_ERROR", "File is required");
  if (!storagePath.startsWith("documents/")) return fail("VALIDATION_ERROR", "Invalid storage path");
  const fileRow = await one<{ id: string; uploaded_by: string; document_uploaded_by: string }>(
    `select f.id, f.uploaded_by, d.uploaded_by as document_uploaded_by
     from document_files f
     join documents d on d.id = f.document_id
     where f.storage_object_path = ? and d.is_upload_complete = 0 and d.is_deleted = 0
     limit 1`,
    [storagePath]
  );
  if (!fileRow) return fail("FILE_ROW_NOT_FOUND", "Upload record was not initialized", 404);
  if (profile.role !== "superadmin" && fileRow.uploaded_by !== profile.id && fileRow.document_uploaded_by !== profile.id) {
    return fail("PERMISSION_DENIED", "You cannot upload this file", 403);
  }
  const saved = await savePrivateFile(storagePath, file);
  await exec(
    "update document_files set file_size_bytes = ?, file_checksum_sha256 = ?, updated_at = utc_timestamp() where id = ?",
    [saved.size, saved.checksumSha256, fileRow.id]
  );
  return ok({ storagePath, size: saved.size, checksumSha256: saved.checksumSha256 });
}
