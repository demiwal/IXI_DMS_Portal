import { createAuditLog } from "@/lib/audit";
import { requireProfile } from "@/lib/auth";
import { getDocumentPermissions } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { fail, getIp, ok } from "@/lib/http";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canShare && profile.role !== "superadmin") return fail("PERMISSION_DENIED", "Share permission required", 403);
  const supabase = createClient();
  const { data, error } = await supabase
    .from("document_admin_permissions")
    .select("*")
    .eq("document_id", params.id)
    .order("created_at", { ascending: false });
  if (error) return fail("ADMIN_PERMISSION_LIST_FAILED", error.message, 400);
  return ok({ permissions: data || [] });
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canShare && profile.role !== "superadmin") return fail("PERMISSION_DENIED", "Share permission required", 403);
  const input = await request.json();
  if (!input.admin_user_id) return fail("VALIDATION_ERROR", "admin_user_id is required", 400);
  const supabase = createClient();
  const { data, error } = await supabase.from("document_admin_permissions").insert({
    document_id: params.id,
    admin_user_id: input.admin_user_id,
    can_view: input.can_view !== false,
    can_download: Boolean(input.can_download),
    can_print: Boolean(input.can_print),
    can_edit: Boolean(input.can_edit),
    can_delete: Boolean(input.can_delete),
    can_share: Boolean(input.can_share),
    granted_by: profile.id,
    expires_at: input.expires_at || null
  }).select("*").single();
  if (error) return fail("ADMIN_PERMISSION_CREATE_FAILED", error.message, 400);
  await createAuditLog({
    actor_user_id: profile.id,
    actor_role: profile.role,
    action: "document_shared",
    document_id: params.id,
    ip_address: getIp(request),
    user_agent: request.headers.get("user-agent"),
    metadata: { permission_id: data.id, admin_user_id: input.admin_user_id, permission_type: "document_admin_permissions" }
  });
  return ok({ permission: data });
}
