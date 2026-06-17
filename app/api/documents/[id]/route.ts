import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDocumentPermissions } from "@/lib/permissions";
import { createAuditLog } from "@/lib/audit";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canView) return fail("PERMISSION_DENIED", "Document access denied", 403);
  const supabase = createClient();
  const { data, error } = await supabase.from("documents").select("*").eq("id", params.id).single();
  if (error) return fail("NOT_FOUND", error.message, 404);
  return ok({ document: data, permissions: perms });
}

export async function POST(request: Request, ctx: { params: { id: string } }) {
  const form = await request.formData();
  if (form.get("_method") !== "PATCH") return fail("METHOD_NOT_ALLOWED", "Unsupported form action", 405);
  const res = await PATCH(new Request(request.url, { method: "PATCH", body: JSON.stringify(Object.fromEntries(form)), headers: { "content-type": "application/json" } }), ctx);
  if (res.ok) redirect(`/documents/${ctx.params.id}`);
  return res;
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canEdit) return fail("PERMISSION_DENIED", "Edit permission required", 403);
  const input = await request.json();
  const supabase = createClient();
  const { data, error } = await supabase.from("documents").update({
    title: input.title,
    description: input.description,
    visibility: input.visibility
  }).eq("id", params.id).select("*").single();
  if (error) return fail("DOCUMENT_UPDATE_FAILED", error.message, 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "document_updated", document_id: params.id, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  return ok({ document: data });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireProfile();
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canDelete) return fail("PERMISSION_DENIED", "Delete permission required", 403);
  const supabase = createClient();
  const { error } = await supabase.from("documents").update({ is_deleted: true }).eq("id", params.id);
  if (error) return fail("DOCUMENT_DELETE_FAILED", error.message, 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "document_deleted", document_id: params.id, ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  return ok({});
}
