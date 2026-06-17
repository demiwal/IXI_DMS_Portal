import { createAdminClient } from "@/lib/supabase/admin";
import { createAuditLog } from "@/lib/audit";
import { fail, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function POST(_: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const admin = createAdminClient();
  const { data: job } = await admin.from("export_jobs").select("*").eq("id", params.id).single();
  if (!job || (profile.role !== "superadmin" && job.requested_by !== profile.id)) return fail("PERMISSION_DENIED", "Export access denied", 403);
  if (job.status !== "completed" || !job.storage_object_path) return fail("EXPORT_NOT_READY", "Export is not completed yet", 400);
  const { data, error } = await admin.storage.from("document-exports").createSignedUrl(job.storage_object_path, 120);
  if (error || !data?.signedUrl) return fail("SIGNED_URL_FAILED", error?.message || "Unable to create signed URL", 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "export_downloaded", export_job_id: params.id });
  return ok({ signedUrl: data.signedUrl, expiresIn: 120 });
}
