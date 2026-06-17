import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { fail, ok } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export async function GET() {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { data, error } = await supabase.from("export_jobs").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return fail("EXPORT_LIST_FAILED", error.message, 400);
  return ok({ jobs: data || [] });
}

export async function POST(request: Request) {
  const profile = await requireRole(["admin", "superadmin"]);
  const input = await request.json();
  const supabase = createClient();
  const { data, error } = await supabase.from("export_jobs").insert({
    requested_by: profile.id,
    title: input.title || "Document Export",
    export_format: input.export_format || "zip",
    requested_scope: input.requested_scope || { scope: "all_accessible" },
    include_files: Boolean(input.include_files),
    include_metadata_index: input.include_metadata_index !== false,
    include_audit_summary: Boolean(input.include_audit_summary),
    status: "queued"
  }).select("*").single();
  if (error) return fail("EXPORT_CREATE_FAILED", error.message, 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "export_requested", export_job_id: data.id });
  return ok({ job: data });
}
