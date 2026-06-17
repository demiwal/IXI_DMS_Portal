import { createClient } from "@/lib/supabase/server";
import { createSignedUploadUrl } from "@/lib/storage";
import { safeFileName } from "@/lib/safe-file";
import { fail, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function POST(request: Request) {
  const profile = await requireProfile();
  if (profile.role === "user") return fail("PERMISSION_DENIED", "Only Admin/Superadmin can upload", 403);
  const input = await request.json();
  const supabase = createClient();
  const { data: doc, error: docError } = await supabase.from("documents").insert({
    node_id: input.node_id,
    document_type_id: input.document_type_id,
    document_status_id: input.document_status_id,
    title: input.title,
    document_date: input.document_date,
    description: input.description,
    related_person_company: input.related_person_company,
    state: input.state || null,
    district: input.district || null,
    tehsil: input.tehsil || null,
    village: input.village || null,
    visibility: input.visibility || "private",
    can_download: Boolean(input.can_download),
    can_print: Boolean(input.can_print),
    is_sensitive: Boolean(input.is_sensitive),
    valid_from: input.valid_from,
    valid_upto: input.valid_upto || null,
    tags: input.tags || [],
    reference_no: input.reference_no || null,
    remarks: input.remarks || null,
    uploaded_by: profile.id,
    is_upload_complete: false
  }).select("*").single();
  if (docError) return fail("DOCUMENT_CREATE_FAILED", docError.message, 400);
  const fileId = crypto.randomUUID();
  const fileName = safeFileName(input.file_name || "file");
  const extension = fileName.includes(".") ? fileName.split(".").pop() : null;
  const storagePath = `documents/${doc.id}/${fileId}/${fileName}`;
  const { error: fileError } = await supabase.from("document_files").insert({
    id: fileId,
    document_id: doc.id,
    storage_provider: "hostinger_local",
    storage_object_path: storagePath,
    original_file_name: input.file_name,
    safe_file_name: fileName,
    file_mime_type: input.file_mime_type || "application/octet-stream",
    file_size_bytes: Number(input.file_size_bytes || 1),
    file_extension: extension,
    uploaded_by: profile.id
  });
  if (fileError) return fail("FILE_ROW_FAILED", fileError.message, 400);
  const upload = await createSignedUploadUrl(storagePath);
  return ok({
    documentId: doc.id,
    fileId,
    storagePath,
    uploadPath: upload.path,
    uploadToken: upload.token
  });
}
